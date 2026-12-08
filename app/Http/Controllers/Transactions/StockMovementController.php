<?php

namespace App\Http\Controllers\Transactions;

use App\Enums\StockMovementType;
use App\Http\Controllers\Controller;
use App\Models\GoodsIssue;
use App\Models\GoodsReceipt;
use App\Models\GoodsReturn;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\StockOpname;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class StockMovementController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $itemId = trim((string) $request->string('item_id'));
        $type = trim((string) $request->string('type'));
        $dateFrom = trim((string) $request->string('date_from'));
        $dateTo = trim((string) $request->string('date_to'));
        $perPage = in_array($request->integer('per_page', 25), [10, 25, 50, 100], true)
            ? $request->integer('per_page', 25)
            : 25;

        $validTypes = array_map(static fn (StockMovementType $case): string => $case->value, StockMovementType::cases());

        $movements = StockMovement::query()
            ->with([
                'item:id,sku,name,unit_id',
                'item.unit:id,code,name',
                'reference',
            ])
            ->when(
                $search !== '',
                fn ($query) => $query->whereHas('item', function ($itemQuery) use ($search): void {
                    $itemQuery
                        ->where('sku', 'like', "%{$search}%")
                        ->orWhere('name', 'like', "%{$search}%");
                }),
            )
            ->when(
                $itemId !== '' && ctype_digit($itemId),
                fn ($query) => $query->where('item_id', (int) $itemId),
            )
            ->when(
                in_array($type, $validTypes, true),
                fn ($query) => $query->where('type', $type),
            )
            ->when($dateFrom !== '', fn ($query) => $query->whereDate('moved_at', '>=', $dateFrom))
            ->when($dateTo !== '', fn ($query) => $query->whereDate('moved_at', '<=', $dateTo))
            ->orderByDesc('moved_at')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString()
            ->through(function (StockMovement $movement): array {
                $reference = $movement->reference;
                $referenceNumber = null;
                $referenceKind = null;

                if ($reference instanceof GoodsReceipt) {
                    $referenceNumber = $reference->number;
                    $referenceKind = 'receipt';
                } elseif ($reference instanceof GoodsIssue) {
                    $referenceNumber = $reference->number;
                    $referenceKind = 'issue';
                } elseif ($reference instanceof GoodsReturn) {
                    $referenceNumber = $reference->number;
                    $referenceKind = 'return';
                } elseif ($reference instanceof StockOpname) {
                    $referenceNumber = $reference->number;
                    $referenceKind = 'opname';
                }

                return [
                    'id' => $movement->id,
                    'item_id' => $movement->item_id,
                    'item' => $movement->item,
                    'type' => $movement->type->value,
                    'type_label' => $movement->type->label(),
                    'qty' => (string) $movement->qty,
                    'qty_after' => (string) $movement->qty_after,
                    'unit_cost' => (string) $movement->unit_cost,
                    'reference_id' => $movement->reference_id,
                    'reference_number' => $referenceNumber,
                    'reference_kind' => $referenceKind,
                    'moved_at' => $movement->moved_at->toISOString(),
                ];
            });

        $statsRow = DB::table('stock_movements')
            ->selectRaw('COUNT(*) as total_count')
            ->selectRaw('SUM(CASE WHEN type = ? THEN 1 ELSE 0 END) as in_count', [StockMovementType::In->value])
            ->selectRaw('SUM(CASE WHEN type = ? THEN 1 ELSE 0 END) as out_count', [StockMovementType::Out->value])
            ->selectRaw('SUM(CASE WHEN type = ? THEN 1 ELSE 0 END) as adjustment_count', [StockMovementType::Adjustment->value])
            ->first();

        return Inertia::render('transactions/movements/index', [
            'movements' => $movements,
            'stats' => [
                'total_count' => $statsRow !== null ? (int) $statsRow->total_count : 0,
                'in_count' => $statsRow !== null ? (int) $statsRow->in_count : 0,
                'out_count' => $statsRow !== null ? (int) $statsRow->out_count : 0,
                'adjustment_count' => $statsRow !== null ? (int) $statsRow->adjustment_count : 0,
            ],
            'items' => Item::query()->orderBy('name')->get(['id', 'sku', 'name']),
            'types' => array_map(
                static fn (StockMovementType $case): array => [
                    'value' => $case->value,
                    'label' => $case->label(),
                ],
                StockMovementType::cases(),
            ),
            'filters' => [
                'search' => $search,
                'item_id' => $itemId,
                'type' => $type,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'per_page' => $perPage,
            ],
        ]);
    }
}
