<?php

namespace App\Http\Controllers;

use App\Enums\GoodsReturnStatus;
use App\Models\Category;
use App\Models\GoodsIssue;
use App\Models\GoodsReceipt;
use App\Models\GoodsReturn;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\StockOpname;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $categoryId = trim((string) $request->string('category_id'));
        $stockStatus = trim((string) $request->string('stock_status'));
        $validStockStatuses = ['', 'critical', 'out', 'low', 'normal'];
        if (! in_array($stockStatus, $validStockStatuses, true)) {
            $stockStatus = '';
        }

        $sortBy = in_array(
            $request->string('sort_by')->toString(),
            ['priority', 'sku', 'name', 'stock_qty', 'stock_value', 'updated_at'],
            true,
        )
            ? $request->string('sort_by')->toString()
            : 'priority';

        $sortDirection = $request->string('sort_direction')->toString() === 'desc' ? 'desc' : 'asc';
        $perPage = in_array($request->integer('per_page', 10), [10, 25, 50], true)
            ? $request->integer('per_page', 10)
            : 10;

        $itemStatsRow = DB::table('items')
            ->where('is_active', true)
            ->selectRaw('COUNT(*) as active_items_count')
            ->selectRaw('COALESCE(SUM(stock_qty * avg_cost), 0) as total_inventory_value')
            ->selectRaw('SUM(CASE WHEN stock_qty <= 0 THEN 1 ELSE 0 END) as out_of_stock_count')
            ->selectRaw('SUM(CASE WHEN stock_qty > 0 AND stock_qty <= min_stock THEN 1 ELSE 0 END) as low_stock_count')
            ->selectRaw('SUM(CASE WHEN stock_qty > min_stock THEN 1 ELSE 0 END) as normal_stock_count')
            ->first();

        $monthStart = now()->startOfMonth()->toDateString();
        $monthReceiptsCount = GoodsReceipt::query()
            ->whereDate('received_date', '>=', $monthStart)
            ->count();
        $monthIssuesCount = GoodsIssue::query()
            ->whereDate('issued_date', '>=', $monthStart)
            ->count();
        $pendingReturnsCount = GoodsReturn::query()
            ->where('status', GoodsReturnStatus::Pending)
            ->count();

        $itemsQuery = Item::query()
            ->active()
            ->with([
                'category:id,name',
                'unit:id,code,name',
            ])
            ->select('items.*')
            ->selectRaw('(stock_qty * avg_cost) as stock_value')
            ->search($search)
            ->when(
                $categoryId !== '' && ctype_digit($categoryId),
                fn (Builder $query) => $query->where('category_id', (int) $categoryId),
            )
            ->when($stockStatus === 'critical', function (Builder $query): void {
                $query->where(function (Builder $sub): void {
                    $sub->where('stock_qty', '<=', 0)
                        ->orWhereColumn('stock_qty', '<=', 'min_stock');
                });
            })
            ->when($stockStatus === 'out', fn (Builder $query) => $query->outOfStock())
            ->when($stockStatus === 'low', fn (Builder $query) => $query->lowStock())
            ->when($stockStatus === 'normal', function (Builder $query): void {
                $query->where('stock_qty', '>', 0)
                    ->whereColumn('stock_qty', '>', 'min_stock');
            });

        if ($sortBy === 'priority') {
            $itemsQuery
                ->orderByRaw('CASE WHEN stock_qty <= 0 THEN 0 WHEN stock_qty <= min_stock THEN 1 ELSE 2 END ASC')
                ->orderBy('stock_qty', 'asc')
                ->orderBy('name', 'asc');
        } elseif ($sortBy === 'stock_value') {
            $itemsQuery
                ->orderByRaw('(stock_qty * avg_cost) '.$sortDirection)
                ->orderBy('name', 'asc');
        } else {
            $itemsQuery
                ->orderBy($sortBy, $sortDirection)
                ->orderBy('id', 'desc');
        }

        $items = $itemsQuery
            ->paginate($perPage)
            ->withQueryString();

        $user = $request->user();
        $canViewTransactions = $user !== null
            && ($user->hasAnyRole(['developer', 'admin'])
                || $user->canAny(['transactions.view', 'transactions.manage', 'transactions.approve']));

        $recentMovements = [];
        if ($canViewTransactions) {
            $movementRows = StockMovement::query()
                ->with([
                    'item:id,sku,name,unit_id',
                    'item.unit:id,code,name',
                    'reference',
                ])
                ->orderByDesc('moved_at')
                ->orderByDesc('id')
                ->limit(8)
                ->get();

            foreach ($movementRows as $movement) {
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

                $recentMovements[] = [
                    'id' => $movement->id,
                    'item_id' => $movement->item_id,
                    'item' => $movement->item !== null ? [
                        'id' => $movement->item->id,
                        'sku' => $movement->item->sku,
                        'name' => $movement->item->name,
                        'unit_id' => $movement->item->unit_id,
                        'unit' => $movement->item->unit !== null ? [
                            'id' => $movement->item->unit->id,
                            'code' => $movement->item->unit->code,
                            'name' => $movement->item->unit->name,
                        ] : null,
                    ] : null,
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
            }
        }

        $pendingReturns = $canViewTransactions
            ? GoodsReturn::query()
                ->where('status', GoodsReturnStatus::Pending)
                ->with([
                    'goodsIssue:id,number,job_reference',
                    'user:id,name',
                ])
                ->withCount('items')
                ->withSum('items as total_qty', 'qty')
                ->orderByDesc('return_date')
                ->orderByDesc('id')
                ->limit(5)
                ->get()
            : collect();

        $outOfStockCount = $itemStatsRow !== null ? (int) $itemStatsRow->out_of_stock_count : 0;
        $lowStockCount = $itemStatsRow !== null ? (int) $itemStatsRow->low_stock_count : 0;

        return Inertia::render('dashboard', [
            'stats' => [
                'active_items_count' => $itemStatsRow !== null ? (int) $itemStatsRow->active_items_count : 0,
                'total_inventory_value' => $itemStatsRow !== null ? round((float) $itemStatsRow->total_inventory_value, 2) : 0.0,
                'out_of_stock_count' => $outOfStockCount,
                'low_stock_count' => $lowStockCount,
                'critical_stock_count' => $outOfStockCount + $lowStockCount,
                'normal_stock_count' => $itemStatsRow !== null ? (int) $itemStatsRow->normal_stock_count : 0,
                'month_receipts_count' => $monthReceiptsCount,
                'month_issues_count' => $monthIssuesCount,
                'pending_returns_count' => $pendingReturnsCount,
            ],
            'items' => $items,
            'categories' => Category::query()->orderBy('name')->get(['id', 'name']),
            'recentMovements' => $recentMovements,
            'pendingReturns' => $pendingReturns,
            'filters' => [
                'search' => $search,
                'category_id' => $categoryId,
                'stock_status' => $stockStatus,
                'sort_by' => $sortBy,
                'sort_direction' => $sortDirection,
                'per_page' => $perPage,
            ],
        ]);
    }
}
