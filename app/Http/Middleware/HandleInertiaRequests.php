<?php

namespace App\Http\Middleware;

use App\Enums\GoodsReturnStatus;
use App\Models\GoodsReturn;
use App\Models\Item;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
                'roles' => $user !== null
                    ? $user->getRoleNames()->values()->all()
                    : [],
                'permissions' => $user !== null
                    ? $user->getAllPermissions()->pluck('name')->values()->all()
                    : [],
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'sidebarStats' => fn (): array => [
                'itemsCount' => $user !== null ? Item::query()->count() : 0,
            ],
            'headerNotifications' => fn (): array => $this->buildHeaderNotifications($user),
        ];
    }

    /**
     * @return array{
     *     items: list<array{
     *         id: string,
     *         title: string,
     *         description: string,
     *         time: string|null,
     *         unread: bool,
     *         href: string,
     *         category: string
     *     }>,
     *     unreadCount: int,
     *     pendingReturnsCount: int,
     *     criticalStockCount: int
     * }
     */
    private function buildHeaderNotifications(?User $user): array
    {
        if ($user === null) {
            return [
                'items' => [],
                'unreadCount' => 0,
                'pendingReturnsCount' => 0,
                'criticalStockCount' => 0,
            ];
        }

        $items = [];
        $pendingReturnsCount = 0;
        $criticalStockCount = 0;

        $canApproveReturns = $user->hasAnyRole(['developer', 'admin']) || $user->can('transactions.approve');
        $canViewStock = $user->hasAnyRole(['developer', 'admin'])
            || $user->canAny([
                'master.items.view',
                'master.items.manage',
                'transactions.view',
                'transactions.manage',
            ]);

        if ($canApproveReturns) {
            $pendingReturnsCount = GoodsReturn::query()
                ->where('status', GoodsReturnStatus::Pending)
                ->count();

            if ($pendingReturnsCount > 0) {
                $pendingList = GoodsReturn::query()
                    ->where('status', GoodsReturnStatus::Pending)
                    ->with('goodsIssue:id,number')
                    ->orderByDesc('created_at')
                    ->limit(3)
                    ->get(['id', 'number', 'goods_issue_id', 'returned_by', 'created_at']);

                foreach ($pendingList as $pendingReturn) {
                    $issueNumber = $pendingReturn->goodsIssue !== null
                        ? $pendingReturn->goodsIssue->number
                        : '—';

                    $items[] = [
                        'id' => "return-{$pendingReturn->id}",
                        'title' => "Persetujuan Retur {$pendingReturn->number}",
                        'description' => "{$pendingReturn->returned_by} mengajukan barang kembali ({$issueNumber}).",
                        'time' => $pendingReturn->created_at?->diffForHumans(),
                        'unread' => true,
                        'href' => route('transactions.returns.show', $pendingReturn),
                        'category' => 'approval',
                    ];
                }
            }
        }

        if ($canViewStock) {
            $stockCounts = DB::table('items')
                ->where('is_active', true)
                ->selectRaw('SUM(CASE WHEN stock_qty <= 0 THEN 1 ELSE 0 END) as out_count')
                ->selectRaw('SUM(CASE WHEN stock_qty > 0 AND stock_qty <= min_stock THEN 1 ELSE 0 END) as low_count')
                ->first();

            $outCount = $stockCounts !== null ? (int) $stockCounts->out_count : 0;
            $lowCount = $stockCounts !== null ? (int) $stockCounts->low_count : 0;
            $criticalStockCount = $outCount + $lowCount;

            if ($criticalStockCount > 0) {
                $criticalItems = Item::query()
                    ->active()
                    ->with('unit:id,code')
                    ->where(function (Builder $query): void {
                        $query->where('stock_qty', '<=', 0)
                            ->orWhereColumn('stock_qty', '<=', 'min_stock');
                    })
                    ->orderByRaw('CASE WHEN stock_qty <= 0 THEN 0 ELSE 1 END ASC')
                    ->orderBy('stock_qty', 'asc')
                    ->orderBy('name', 'asc')
                    ->limit(5)
                    ->get(['id', 'sku', 'name', 'stock_qty', 'min_stock', 'unit_id', 'updated_at']);

                $canViewMovements = $user->hasAnyRole(['developer', 'admin'])
                    || $user->canAny(['transactions.view', 'transactions.manage']);

                foreach ($criticalItems as $stockItem) {
                    $stockQty = (float) $stockItem->stock_qty;
                    $minStock = (float) $stockItem->min_stock;
                    $isOut = $stockQty <= 0.0;
                    $unitCode = $stockItem->unit !== null ? $stockItem->unit->code : '';
                    $formattedQty = rtrim(rtrim(number_format($stockQty, 3, ',', '.'), '0'), ',');
                    $formattedMin = rtrim(rtrim(number_format($minStock, 3, ',', '.'), '0'), ',');

                    $items[] = [
                        'id' => "stock-{$stockItem->id}",
                        'title' => $isOut
                            ? "Stok Habis: {$stockItem->name}"
                            : "Stok Menipis: {$stockItem->name}",
                        'description' => $isOut
                            ? "{$stockItem->sku} — Stok 0 {$unitCode} (min. {$formattedMin} {$unitCode})."
                            : "{$stockItem->sku} — Tersisa {$formattedQty} {$unitCode} (min. {$formattedMin} {$unitCode}).",
                        'time' => $stockItem->updated_at?->diffForHumans(),
                        'unread' => true,
                        'href' => $canViewMovements
                            ? route('transactions.movements.index', ['item_id' => $stockItem->id])
                            : route('master.items.index', ['search' => $stockItem->sku]),
                        'category' => $isOut ? 'out_of_stock' : 'low_stock',
                    ];
                }
            }
        }

        return [
            'items' => $items,
            'unreadCount' => $pendingReturnsCount + $criticalStockCount,
            'pendingReturnsCount' => $pendingReturnsCount,
            'criticalStockCount' => $criticalStockCount,
        ];
    }
}
