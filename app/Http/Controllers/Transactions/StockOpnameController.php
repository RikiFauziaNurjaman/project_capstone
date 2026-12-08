<?php

namespace App\Http\Controllers\Transactions;

use App\Enums\StockMovementType;
use App\Enums\StockOpnameStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Transactions\StoreStockOpnameRequest;
use App\Http\Requests\Transactions\UpdateStockOpnameRequest;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\StockOpname;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class StockOpnameController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $status = trim((string) $request->string('status'));
        $sortBy = in_array($request->string('sort_by')->toString(), ['number', 'opname_date', 'created_at'], true)
            ? $request->string('sort_by')->toString()
            : 'opname_date';
        $sortDirection = $request->string('sort_direction')->toString() === 'asc' ? 'asc' : 'desc';
        $perPage = in_array($request->integer('per_page', 10), [10, 25, 50, 100], true)
            ? $request->integer('per_page', 10)
            : 10;

        $validStatuses = array_map(static fn (StockOpnameStatus $case): string => $case->value, StockOpnameStatus::cases());

        $opnames = StockOpname::query()
            ->with('user:id,name')
            ->withCount('items')
            ->select('stock_opnames.*')
            ->selectSub(
                DB::table('stock_opname_items')
                    ->selectRaw('COUNT(*)')
                    ->whereColumn('stock_opname_items.stock_opname_id', 'stock_opnames.id')
                    ->where('stock_opname_items.diff_qty', '!=', 0),
                'discrepancy_count',
            )
            ->search($search)
            ->when(
                in_array($status, $validStatuses, true),
                fn ($query) => $query->where('status', $status),
            )
            ->orderBy($sortBy, $sortDirection)
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $statsRow = DB::table('stock_opnames')
            ->selectRaw('COUNT(*) as total_count')
            ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as draft_count', [StockOpnameStatus::Draft->value])
            ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as completed_count', [StockOpnameStatus::Completed->value])
            ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as cancelled_count', [StockOpnameStatus::Cancelled->value])
            ->first();

        $activeItems = Item::query()
            ->active()
            ->with('unit:id,code,name')
            ->orderBy('sku')
            ->get(['id', 'sku', 'name', 'unit_id', 'stock_qty', 'avg_cost']);

        return Inertia::render('transactions/opnames/index', [
            'opnames' => $opnames,
            'stats' => [
                'total_count' => $statsRow !== null ? (int) $statsRow->total_count : 0,
                'draft_count' => $statsRow !== null ? (int) $statsRow->draft_count : 0,
                'completed_count' => $statsRow !== null ? (int) $statsRow->completed_count : 0,
                'cancelled_count' => $statsRow !== null ? (int) $statsRow->cancelled_count : 0,
            ],
            'statuses' => array_map(
                static fn (StockOpnameStatus $case): array => [
                    'value' => $case->value,
                    'label' => $case->label(),
                ],
                StockOpnameStatus::cases(),
            ),
            'items' => $activeItems,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'sort_by' => $sortBy,
                'sort_direction' => $sortDirection,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function show(StockOpname $opname): Response
    {
        $opname->load([
            'user:id,name',
            'items' => fn ($query) => $query
                ->with(['item:id,sku,name,unit_id,stock_qty,avg_cost', 'item.unit:id,code,name'])
                ->orderBy('id'),
        ]);

        $activeItems = $opname->status === StockOpnameStatus::Draft
            ? Item::query()
                ->active()
                ->with('unit:id,code,name')
                ->orderBy('sku')
                ->get(['id', 'sku', 'name', 'unit_id', 'stock_qty', 'avg_cost'])
            : collect();

        return Inertia::render('transactions/opnames/show', [
            'opname' => $opname,
            'availableItems' => $activeItems,
        ]);
    }

    public function store(StoreStockOpnameRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $userId = $request->user()?->id;

        /** @var StockOpname $opname */
        $opname = DB::transaction(function () use ($validated, $userId): StockOpname {
            $opnameDate = Carbon::parse((string) $validated['opname_date']);
            $number = $this->generateDocumentNumber($opnameDate);

            /** @var list<array{item_id: int|string, counted_qty: float|int|string}> $lines */
            $lines = $validated['items'];
            $itemIds = array_map(static fn (array $line): int => (int) $line['item_id'], $lines);
            $itemsMap = Item::query()
                ->whereIn('id', $itemIds)
                ->get(['id', 'stock_qty'])
                ->keyBy('id');

            $opname = StockOpname::query()->create([
                'number' => $number,
                'opname_date' => $opnameDate->toDateString(),
                'status' => StockOpnameStatus::Draft,
                'created_by' => $userId,
            ]);

            $rows = [];
            foreach ($lines as $line) {
                $item = $itemsMap->get((int) $line['item_id']);
                if ($item === null) {
                    continue;
                }

                $systemQty = (float) $item->stock_qty;
                $countedQty = round((float) $line['counted_qty'], 3);
                $diffQty = round($countedQty - $systemQty, 3);

                $rows[] = [
                    'item_id' => $item->id,
                    'system_qty' => $systemQty,
                    'counted_qty' => $countedQty,
                    'diff_qty' => $diffQty,
                ];
            }

            $opname->items()->createMany($rows);

            return $opname;
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Draf stock opname {$opname->number} berhasil dibuat.",
        ]);

        return to_route('transactions.opnames.show', $opname);
    }

    public function update(UpdateStockOpnameRequest $request, StockOpname $opname): RedirectResponse
    {
        if ($opname->status !== StockOpnameStatus::Draft) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Hanya stock opname berstatus draf yang dapat diubah.',
            ]);

            return back();
        }

        $validated = $request->validated();

        DB::transaction(function () use ($opname, $validated): void {
            /** @var list<array{item_id: int|string, counted_qty: float|int|string}> $lines */
            $lines = $validated['items'];
            $itemIds = array_map(static fn (array $line): int => (int) $line['item_id'], $lines);
            $itemsMap = Item::query()
                ->whereIn('id', $itemIds)
                ->get(['id', 'stock_qty'])
                ->keyBy('id');

            $opname->update([
                'opname_date' => Carbon::parse((string) $validated['opname_date'])->toDateString(),
            ]);

            $opname->items()->delete();

            $rows = [];
            foreach ($lines as $line) {
                $item = $itemsMap->get((int) $line['item_id']);
                if ($item === null) {
                    continue;
                }

                $systemQty = (float) $item->stock_qty;
                $countedQty = round((float) $line['counted_qty'], 3);
                $diffQty = round($countedQty - $systemQty, 3);

                $rows[] = [
                    'item_id' => $item->id,
                    'system_qty' => $systemQty,
                    'counted_qty' => $countedQty,
                    'diff_qty' => $diffQty,
                ];
            }

            $opname->items()->createMany($rows);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Draf stock opname {$opname->number} berhasil diperbarui.",
        ]);

        return back();
    }

    public function finalize(StockOpname $opname): RedirectResponse
    {
        if ($opname->status !== StockOpnameStatus::Draft) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Stock opname ini sudah difinalisasi atau dibatalkan.',
            ]);

            return back();
        }

        DB::transaction(function () use ($opname): void {
            /** @var StockOpname $lockedOpname */
            $lockedOpname = StockOpname::query()
                ->with('items')
                ->whereKey($opname->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedOpname->status !== StockOpnameStatus::Draft) {
                return;
            }

            $itemIds = $lockedOpname->items
                ->pluck('item_id')
                ->map(static fn ($id): int => (int) $id)
                ->sort()
                ->values()
                ->all();

            $lockedItems = Item::query()
                ->whereIn('id', $itemIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $movedAt = $lockedOpname->opname_date->isToday()
                ? now()
                : $lockedOpname->opname_date->setTimeFrom(now());

            foreach ($lockedOpname->items as $opnameItem) {
                $item = $lockedItems->get((int) $opnameItem->item_id);
                if ($item === null) {
                    continue;
                }

                $systemQty = (float) $item->stock_qty;
                $countedQty = (float) $opnameItem->counted_qty;
                $diffQty = round($countedQty - $systemQty, 3);

                $opnameItem->update([
                    'system_qty' => $systemQty,
                    'diff_qty' => $diffQty,
                ]);

                if ($diffQty !== 0.0) {
                    $item->update([
                        'stock_qty' => $countedQty,
                    ]);

                    StockMovement::query()->create([
                        'item_id' => $item->id,
                        'type' => StockMovementType::Adjustment,
                        'qty' => $diffQty,
                        'qty_after' => $countedQty,
                        'unit_cost' => (float) $item->avg_cost,
                        'reference_type' => StockOpname::class,
                        'reference_id' => $lockedOpname->id,
                        'moved_at' => $movedAt,
                    ]);
                }
            }

            $lockedOpname->update([
                'status' => StockOpnameStatus::Completed,
            ]);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Stock opname {$opname->number} berhasil difinalisasi dan stok telah disesuaikan.",
        ]);

        return back();
    }

    public function cancel(StockOpname $opname): RedirectResponse
    {
        if ($opname->status !== StockOpnameStatus::Draft) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Hanya stock opname berstatus draf yang dapat dibatalkan.',
            ]);

            return back();
        }

        $opname->update([
            'status' => StockOpnameStatus::Cancelled,
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Stock opname {$opname->number} dibatalkan.",
        ]);

        return back();
    }

    public function destroy(StockOpname $opname): RedirectResponse
    {
        if ($opname->status === StockOpnameStatus::Completed) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Stock opname yang sudah selesai tidak dapat dihapus.',
            ]);

            return back();
        }

        DB::transaction(function () use ($opname): void {
            $opname->items()->delete();
            $opname->delete();
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Stock opname {$opname->number} berhasil dihapus.",
        ]);

        return to_route('transactions.opnames.index');
    }

    private function generateDocumentNumber(Carbon $date): string
    {
        $prefix = 'SO-'.$date->format('Ym').'-';

        $latestNumber = StockOpname::query()
            ->where('number', 'like', "{$prefix}%")
            ->orderByDesc('number')
            ->lockForUpdate()
            ->value('number');

        $nextSequence = 1;
        if (is_string($latestNumber)) {
            $suffix = substr($latestNumber, strlen($prefix));
            if (ctype_digit($suffix)) {
                $nextSequence = (int) $suffix + 1;
            }
        }

        return $prefix.str_pad((string) $nextSequence, 4, '0', STR_PAD_LEFT);
    }
}
