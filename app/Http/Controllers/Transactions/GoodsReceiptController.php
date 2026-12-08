<?php

namespace App\Http\Controllers\Transactions;

use App\Enums\StockMovementType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Transactions\StoreGoodsReceiptRequest;
use App\Models\GoodsReceipt;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\Supplier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class GoodsReceiptController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $supplierId = trim((string) $request->string('supplier_id'));
        $dateFrom = trim((string) $request->string('date_from'));
        $dateTo = trim((string) $request->string('date_to'));
        $sortBy = in_array($request->string('sort_by')->toString(), ['number', 'received_date', 'created_at'], true)
            ? $request->string('sort_by')->toString()
            : 'received_date';
        $sortDirection = $request->string('sort_direction')->toString() === 'asc' ? 'asc' : 'desc';
        $perPage = in_array($request->integer('per_page', 10), [10, 25, 50, 100], true)
            ? $request->integer('per_page', 10)
            : 10;

        $receipts = GoodsReceipt::query()
            ->with([
                'supplier:id,name',
                'user:id,name',
            ])
            ->withCount('items')
            ->select('goods_receipts.*')
            ->selectSub(
                DB::table('goods_receipt_items')
                    ->selectRaw('COALESCE(SUM(qty * unit_cost), 0)')
                    ->whereColumn('goods_receipt_items.goods_receipt_id', 'goods_receipts.id'),
                'total_value',
            )
            ->search($search)
            ->when(
                $supplierId !== '' && ctype_digit($supplierId),
                fn ($query) => $query->where('supplier_id', (int) $supplierId),
            )
            ->when($dateFrom !== '', fn ($query) => $query->whereDate('received_date', '>=', $dateFrom))
            ->when($dateTo !== '', fn ($query) => $query->whereDate('received_date', '<=', $dateTo))
            ->orderBy($sortBy, $sortDirection)
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $monthStart = now()->startOfMonth()->toDateString();
        $statsRow = DB::table('goods_receipts')
            ->selectRaw('COUNT(*) as total_count')
            ->selectRaw('SUM(CASE WHEN received_date >= ? THEN 1 ELSE 0 END) as month_count', [$monthStart])
            ->first();

        $monthValueRow = DB::table('goods_receipt_items')
            ->join('goods_receipts', 'goods_receipts.id', '=', 'goods_receipt_items.goods_receipt_id')
            ->whereDate('goods_receipts.received_date', '>=', $monthStart)
            ->selectRaw('COALESCE(SUM(goods_receipt_items.qty * goods_receipt_items.unit_cost), 0) as month_value')
            ->selectRaw('COALESCE(SUM(goods_receipt_items.qty), 0) as month_qty')
            ->first();

        return Inertia::render('transactions/receipts/index', [
            'receipts' => $receipts,
            'stats' => [
                'total_count' => $statsRow !== null ? (int) $statsRow->total_count : 0,
                'month_count' => $statsRow !== null ? (int) $statsRow->month_count : 0,
                'month_value' => $monthValueRow !== null ? (float) $monthValueRow->month_value : 0.0,
                'month_qty' => $monthValueRow !== null ? (float) $monthValueRow->month_qty : 0.0,
            ],
            'suppliers' => Supplier::query()->orderBy('name')->get(['id', 'name']),
            'filters' => [
                'search' => $search,
                'supplier_id' => $supplierId,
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

        return Inertia::render('transactions/receipts/create', [
            'suppliers' => Supplier::query()->orderBy('name')->get(['id', 'name']),
            'items' => $activeItems,
        ]);
    }

    public function show(GoodsReceipt $receipt): Response
    {
        $receipt->load([
            'supplier:id,name,phone,address',
            'user:id,name',
            'items' => fn ($query) => $query->with(['item:id,sku,name,unit_id', 'item.unit:id,code,name'])->orderBy('id'),
        ]);

        $totalValue = $receipt->items->sum(
            fn ($line): float => (float) $line->qty * (float) $line->unit_cost,
        );

        return Inertia::render('transactions/receipts/show', [
            'receipt' => $receipt,
            'totalValue' => round($totalValue, 2),
        ]);
    }

    public function store(StoreGoodsReceiptRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $userId = $request->user()?->id;

        /** @var GoodsReceipt $receipt */
        $receipt = DB::transaction(function () use ($validated, $userId): GoodsReceipt {
            $receivedDate = Carbon::parse((string) $validated['received_date']);
            $number = $this->generateDocumentNumber($receivedDate);

            /** @var list<array{item_id: int|string, unit_id?: int|string|null, qty: float|int|string, unit_cost: float|int|string}> $lines */
            $lines = $validated['items'];
            $itemIds = array_values(array_unique(array_map(
                static fn (array $line): int => (int) $line['item_id'],
                $lines,
            )));
            sort($itemIds);

            $lockedItems = Item::query()
                ->with('conversions')
                ->whereIn('id', $itemIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $receipt = GoodsReceipt::query()->create([
                'number' => $number,
                'supplier_id' => (int) $validated['supplier_id'],
                'received_date' => $receivedDate->toDateString(),
                'supplier_doc_no' => $validated['supplier_doc_no'] ?? null,
                'created_by' => $userId,
            ]);

            $movedAt = $receivedDate->isToday()
                ? now()
                : $receivedDate->setTimeFrom(now());

            foreach ($lines as $index => $line) {
                $item = $lockedItems->get((int) $line['item_id']);

                if ($item === null) {
                    throw ValidationException::withMessages([
                        "items.{$index}.item_id" => 'Barang tidak ditemukan.',
                    ]);
                }

                $factor = $this->resolveConversionFactor(
                    $item,
                    isset($line['unit_id']) ? (int) $line['unit_id'] : null,
                    $index,
                );

                $baseQty = round(((float) $line['qty']) * $factor, 3);
                $baseUnitCost = round(((float) $line['unit_cost']) / $factor, 2);

                $currentQty = (float) $item->stock_qty;
                $currentAvgCost = (float) $item->avg_cost;
                $newQty = round($currentQty + $baseQty, 3);
                $newAvgCost = $newQty > 0
                    ? round((($currentQty * $currentAvgCost) + ($baseQty * $baseUnitCost)) / $newQty, 2)
                    : $baseUnitCost;

                $receipt->items()->create([
                    'item_id' => $item->id,
                    'qty' => $baseQty,
                    'unit_cost' => $baseUnitCost,
                ]);

                $item->update([
                    'stock_qty' => $newQty,
                    'avg_cost' => $newAvgCost,
                ]);

                StockMovement::query()->create([
                    'item_id' => $item->id,
                    'type' => StockMovementType::In,
                    'qty' => $baseQty,
                    'qty_after' => $newQty,
                    'unit_cost' => $baseUnitCost,
                    'reference_type' => GoodsReceipt::class,
                    'reference_id' => $receipt->id,
                    'moved_at' => $movedAt,
                ]);
            }

            return $receipt;
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Penerimaan barang {$receipt->number} berhasil dicatat.",
        ]);

        return to_route('transactions.receipts.show', $receipt);
    }

    private function generateDocumentNumber(Carbon $date): string
    {
        $prefix = 'GR-'.$date->format('Ym').'-';

        $latestNumber = GoodsReceipt::query()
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
