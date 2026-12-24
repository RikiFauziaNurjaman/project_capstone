<?php

use App\Enums\GoodsIssuePurpose;
use App\Enums\GoodsReturnCondition;
use App\Enums\GoodsReturnStatus;
use App\Models\GoodsIssue;
use App\Models\GoodsReturn;
use App\Models\Item;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
});

function createDashboardUserWithRole(string $role): User
{
    $user = User::factory()->create(['role' => $role]);
    $user->syncRoles([$role]);

    return $user;
}

test('guests are redirected to the login page', function () {
    $this->get(route('dashboard'))
        ->assertRedirect(route('login'));
});

test('users without dashboard permission are forbidden', function () {
    $user = User::factory()->create();
    $this->actingAs($user);

    $this->get(route('dashboard'))
        ->assertForbidden();
});

test('authorized users receive real inventory KPIs and stock priority list', function () {
    $admin = createDashboardUserWithRole('admin');

    Item::factory()->create([
        'sku' => 'OUT-001',
        'name' => 'Barang Habis',
        'stock_qty' => 0,
        'min_stock' => 10,
        'avg_cost' => 10000,
        'is_active' => true,
    ]);

    Item::factory()->create([
        'sku' => 'LOW-001',
        'name' => 'Barang Menipis',
        'stock_qty' => 5,
        'min_stock' => 10,
        'avg_cost' => 20000,
        'is_active' => true,
    ]);

    Item::factory()->create([
        'sku' => 'OK-001',
        'name' => 'Barang Aman',
        'stock_qty' => 20,
        'min_stock' => 5,
        'avg_cost' => 50000,
        'is_active' => true,
    ]);

    $this->actingAs($admin)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('stats.active_items_count', 3)
            ->where('stats.out_of_stock_count', 1)
            ->where('stats.low_stock_count', 1)
            ->where('stats.critical_stock_count', 2)
            ->where('stats.normal_stock_count', 1)
            ->where('stats.total_inventory_value', 1100000)
            ->has('items.data', 3)
            ->where('items.data.0.sku', 'OUT-001')
            ->where('items.data.1.sku', 'LOW-001')
            ->where('items.data.2.sku', 'OK-001')
            ->where('headerNotifications.criticalStockCount', 2)
            ->where('headerNotifications.unreadCount', 2),
        );
});

test('dashboard stock_status filter returns matching items only', function () {
    $pimpinan = createDashboardUserWithRole('pimpinan');

    Item::factory()->create([
        'sku' => 'OUT-002',
        'stock_qty' => 0,
        'min_stock' => 5,
        'is_active' => true,
    ]);
    Item::factory()->create([
        'sku' => 'OK-002',
        'stock_qty' => 50,
        'min_stock' => 5,
        'is_active' => true,
    ]);

    $this->actingAs($pimpinan)
        ->get(route('dashboard', ['stock_status' => 'out']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('items.data', 1)
            ->where('items.data.0.sku', 'OUT-002'),
        );
});

test('pending goods return notifications only appear for approvers', function () {
    $staff = createDashboardUserWithRole('staff');
    $admin = createDashboardUserWithRole('admin');

    $item = Item::factory()->create([
        'stock_qty' => 50,
        'min_stock' => 5,
        'is_active' => true,
    ]);

    $issue = GoodsIssue::query()->create([
        'number' => 'GI-202612-0099',
        'issued_date' => now()->toDateString(),
        'purpose' => GoodsIssuePurpose::Production,
        'created_by' => $staff->id,
    ]);
    $issue->items()->create(['item_id' => $item->id, 'qty' => 5]);

    $goodsReturn = GoodsReturn::query()->create([
        'number' => 'RTN-202612-0099',
        'goods_issue_id' => $issue->id,
        'return_date' => now()->toDateString(),
        'returned_by' => 'Tukang Test',
        'status' => GoodsReturnStatus::Pending,
        'created_by' => $staff->id,
    ]);
    $goodsReturn->items()->create([
        'item_id' => $item->id,
        'qty' => 2,
        'condition' => GoodsReturnCondition::Good,
    ]);

    $this->actingAs($admin)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('headerNotifications.pendingReturnsCount', 1)
            ->where('headerNotifications.unreadCount', 1)
            ->has('pendingReturns', 1),
        );

    $this->actingAs($staff)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('headerNotifications.pendingReturnsCount', 0)
            ->where('headerNotifications.unreadCount', 0),
        );
});
