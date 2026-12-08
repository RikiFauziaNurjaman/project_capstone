<?php

namespace App\Http\Controllers\Transactions;

use App\Enums\GoodsIssuePurpose;
use App\Enums\StockMovementType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Transactions\StoreGoodsIssueRequest;
use App\Models\GoodsIssue;
use App\Models\Item;
use App\Models\StockMovement;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class GoodsIssueController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $purpose = trim((string) $request->string('purpose'));
        $dateFrom = trim((string) $request->string('date_from'));
        $dateTo = trim((string) $request->string('date_to'));
        $sortBy = in_array($request->string('sort_by')->toString(), ['number', 'issued_date', 'created_at'], true)
            ? $request->string('sort_by')->toString()
            : 'issued_date';
        $sortDirection = $request->string('sort_direction')->toString() === 'asc' ? 'asc' : 'desc';
        $perPage = in_array($request->integer('per_page', 10), [10, 25, 50, 100], true)
            ? $request->integer('per_page', 10)
            : 10;

        $validPurposes = array_map(static fn (GoodsIssuePurpose $case): string => $case->value, GoodsIssuePurpose::cases());

        $issues = GoodsIssue::query()
            ->with('user:id,name')
            ->withCount('items')
            ->withSum('items as total_qty', 'qty')
            ->search($search)
            ->when(
                in_array($purpose, $validPurposes, true),
                fn ($query) => $query->where('purpose', $purpose),
            )
            ->when($dateFrom !== '', fn ($query) => $query->whereDate('issued_date', '>=', $dateFrom))
            ->when($dateTo !== '', fn ($query) => $query->whereDate('issued_date', '<=', $dateTo))
            ->orderBy($sortBy, $sortDirection)
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $monthStart = now()->startOfMonth()->toDateString();
        $statsRow = DB::table('goods_issues')
            ->selectRaw('COUNT(*) as total_count')
            ->selectRaw('SUM(CASE WHEN issued_date >= ? THEN 1 ELSE 0 END) as month_count', [$monthStart])
            ->selectRaw('SUM(CASE WHEN purpose = ? THEN 1 ELSE 0 END) as production_count', [GoodsIssuePurpose::Production->value])
            ->first();

        $monthQtyRow = DB::table('goods_issue_items')
            ->join('goods_issues', 'goods_issues.id', '=', 'goods_issue_items.goods_issue_id')
            ->whereDate('goods_issues.issued_date', '>=', $monthStart)
            ->selectRaw('COALESCE(SUM(goods_issue_items.qty), 0) as month_qty')
            ->first();

        return Inertia::render('transactions/issues/index', [
            'issues' => $issues,
            'stats' => [
                'total_count' => $statsRow !== null ? (int) $statsRow->total_count : 0,
                'month_count' => $statsRow !== null ? (int) $statsRow->month_count : 0,
                'production_count' => $statsRow !== null ? (int) $statsRow->production_count : 0,
                'month_qty' => $monthQtyRow !== null ? (float) $monthQtyRow->month_qty : 0.0,
            ],
            'purposes' => array_map(
                static fn (GoodsIssuePurpose $case): array => [
                    'value' => $case->value,
                    'label' => $case->label(),
                ],
                GoodsIssuePurpose::cases(),
            ),
            'filters' => [
                'search' => $search,
                'purpose' => $purpose,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'sort_by' => $sortBy,
                'sort_direction' => $sortDirection,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function create(): Response
    {
        $activeItems = Item::query()
            ->active()
            ->with([
                'unit:id,code,name',
                'conversions' => fn ($query) => $query->with('unit:id,code,name')->orderBy('id'),
            ])
            ->orderBy('name')
            ->get(['id', 'sku', 'name', 'unit_id', 'stock_qty', 'avg_cost']);

        return Inertia::render('transactions/issues/create', [
            'purposes' => array_map(
                static fn (GoodsIssuePurpose $case): array => [
                    'value' => $case->value,
                    'label' => $case->label(),
                ],
                GoodsIssuePurpose::cases(),
            ),
            'items' => $activeItems,
        ]);
    }

    public function show(GoodsIssue $issue): Response
    {
        $issue->load([
            'user:id,name',
            'items' => fn ($query) => $query->with(['item:id,sku,name,unit_id', 'item.unit:id,code,name'])->orderBy('id'),
            'returns' => fn ($query) => $query
                ->with('user:id,name')
                ->withCount('items')
                ->withSum('items as total_qty', 'qty')
                ->orderByDesc('return_date')
                ->orderByDesc('id'),
        ]);

        $movementCosts = StockMovement::query()
            ->where('reference_type', GoodsIssue::class)
            ->where('reference_id', $issue->id)
            ->pluck('unit_cost', 'item_id');

        $totalValue = $issue->items->sum(function ($line) use ($movementCosts): float {
            $unitCost = (float) ($movementCosts->get($line->item_id) ?? 0);

            return (float) $line->qty * $unitCost;
        });

        return Inertia::render('transactions/issues/show', [
            'issue' => $issue,
            'movementCosts' => $movementCosts->map(static fn ($cost): float => (float) $cost),
            'totalValue' => round($totalValue, 2),
        ]);
    }

    public function store(StoreGoodsIssueRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $userId = $request->user()?->id;

        /** @var GoodsIssue $issue */
        $issue = DB::transaction(function () use ($validated, $userId): GoodsIssue {
            $issuedDate = Carbon::parse((string) $validated['issued_date']);
            $number = $this->generateDocumentNumber($issuedDate);

            /** @var list<array{item_id: int|string, unit_id?: int|string|null, qty: float|int|string}> $lines */
            $lines = $validated['items'];
            $itemIds = array_values(array_unique(array_map(
                static fn (array $line): int => (int) $line['item_id'],
                $lines,
            )));
            sort($itemIds);

            $lockedItems = Item::query()
                ->with(['unit:id,code', 'conversions'])
                ->whereIn('id', $itemIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            /** @var list<array{item: Item, base_qty: float}> $preparedLines */
            $preparedLines = [];
            $stockErrors = [];

            foreach ($lines as $index => $line) {
                $item = $lockedItems->get((int) $line['item_id']);

                if ($item === null) {
                    $stockErrors["items.{$index}.item_id"] = 'Barang tidak ditemukan.';

                    continue;
                }

                $factor = $this->resolveConversionFactor(
                    $item,
                    isset($line['unit_id']) ? (int) $line['unit_id'] : null,
                    $index,
                );

                $baseQty = round(((float) $line['qty']) * $factor, 3);
                $availableQty = (float) $item->stock_qty;

                if ($baseQty > $availableQty) {
                    $unitCode = $item->unit !== null ? $item->unit->code : '';
                    $formattedAvailable = number_format($availableQty, 3, ',', '.');
                    $formattedAvailable = rtrim(rtrim($formattedAvailable, '0'), ',');

                    $stockErrors["items.{$index}.qty"] = "Stok {$item->name} tidak mencukupi (tersedia {$formattedAvailable} {$unitCode}).";

                    continue;
                }

                $preparedLines[] = [
                    'item' => $item,
                    'base_qty' => $baseQty,
                ];
            }

            if ($stockErrors !== []) {
                throw ValidationException::withMessages($stockErrors);
            }

            $issue = GoodsIssue::query()->create([
                'number' => $number,
                'issued_date' => $issuedDate->toDateString(),
                'purpose' => $validated['purpose'],
                'job_reference' => $validated['job_reference'] ?? null,
                'created_by' => $userId,
            ]);

            $movedAt = $issuedDate->isToday()
                ? now()
                : $issuedDate->setTimeFrom(now());

            foreach ($preparedLines as $prepared) {
                $item = $prepared['item'];
                $baseQty = $prepared['base_qty'];
                $newQty = round(((float) $item->stock_qty) - $baseQty, 3);
                $unitCost = (float) $item->avg_cost;

                $issue->items()->create([
                    'item_id' => $item->id,
                    'qty' => $baseQty,
                ]);

                $item->update([
                    'stock_qty' => $newQty,
                ]);

                StockMovement::query()->create([
                    'item_id' => $item->id,
                    'type' => StockMovementType::Out,
                    'qty' => -$baseQty,
                    'qty_after' => $newQty,
                    'unit_cost' => $unitCost,
                    'reference_type' => GoodsIssue::class,
                    'reference_id' => $issue->id,
                    'moved_at' => $movedAt,
                ]);
            }

            return $issue;
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pengeluaran barang {$issue->number} berhasil dicatat.",
        ]);

        return to_route('transactions.issues.show', $issue);
    }

    private function generateDocumentNumber(Carbon $date): string
    {
        $prefix = 'GI-'.$date->format('Ym').'-';

        $latestNumber = GoodsIssue::query()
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

    private function resolveConversionFactor(Item $item, ?int $unitId, int $index): float
    {
        if ($unitId === null || $unitId === (int) $item->unit_id) {
            return 1.0;
        }

        $conversion = $item->conversions->firstWhere('unit_id', $unitId);
        if ($conversion === null) {
            throw ValidationException::withMessages([
                "items.{$index}.unit_id" => 'Satuan tidak terdaftar pada barang ini.',
            ]);
        }

        return (float) $conversion->factor;
    }
}
