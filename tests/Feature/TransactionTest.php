<?php

use App\Enums\GoodsIssuePurpose;
use App\Enums\StockMovementType;
use App\Enums\StockOpnameStatus;
use App\Models\GoodsIssue;
use App\Models\GoodsReceipt;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\StockOpname;
use App\Models\Supplier;
use App\Models\Unit;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
});

function createTransactionUserWithRole(string $role): User
{
    $user = User::factory()->create(['role' => $role]);
    $user->syncRoles([$role]);

    return $user;
}

test('guests are redirected to login for transaction routes', function (string $routeName) {
    $this->get(route($routeName))
        ->assertRedirect(route('login'));
})->with([
    'receipts' => 'transactions.receipts.index',
    'issues' => 'transactions.issues.index',
    'movements' => 'transactions.movements.index',
    'opnames' => 'transactions.opnames.index',
]);

test('users without transaction permission are forbidden', function () {
    $user = User::factory()->create();
    $this->actingAs($user);

    $this->get(route('transactions.receipts.index'))->assertForbidden();
    $this->get(route('transactions.issues.index'))->assertForbidden();
    $this->get(route('transactions.movements.index'))->assertForbidden();
    $this->get(route('transactions.opnames.index'))->assertForbidden();
    $this->post(route('transactions.receipts.store'), [])->assertForbidden();
    $this->post(route('transactions.issues.store'), [])->assertForbidden();
    $this->post(route('transactions.opnames.store'), [])->assertForbidden();
});

test('leaders can view transactions but cannot create or finalize them', function () {
    $this->actingAs(createTransactionUserWithRole('pimpinan'));

    $this->get(route('transactions.receipts.index'))->assertOk();
    $this->get(route('transactions.issues.index'))->assertOk();
    $this->get(route('transactions.movements.index'))->assertOk();
    $this->get(route('transactions.opnames.index'))->assertOk();

    $this->post(route('transactions.receipts.store'), [])->assertForbidden();
    $this->post(route('transactions.issues.store'), [])->assertForbidden();
    $this->post(route('transactions.opnames.store'), [])->assertForbidden();
});

test('warehouse staff can record goods receipt with unit conversion and weighted average cost', function () {
    $this->actingAs(createTransactionUserWithRole('gudang'));

    $pcs = Unit::factory()->create(['code' => 'PCS', 'name' => 'Pieces']);
    $box = Unit::factory()->create(['code' => 'BOX', 'name' => 'Box']);
    $supplier = Supplier::factory()->create();
    $item = Item::factory()->create([
        'unit_id' => $pcs->id,
        'stock_qty' => 100,
        'avg_cost' => 3000,
    ]);
    $item->conversions()->create([
        'unit_id' => $box->id,
        'factor' => 100,
    ]);

    // Receive 2 BOX (= 200 PCS) at Rp 360.000/BOX (= Rp 3.600/PCS)
    // Expected avg_cost = (100*3000 + 200*3600) / 300 = 1,020,000 / 300 = 3400
    $response = $this->post(route('transactions.receipts.store'), [
        'supplier_id' => $supplier->id,
        'received_date' => '2026-12-08',
        'supplier_doc_no' => 'SJ-001',
        'items' => [
            [
                'item_id' => $item->id,
                'unit_id' => $box->id,
                'qty' => 2,
                'unit_cost' => 360000,
            ],
        ],
    ]);

    $receipt = GoodsReceipt::query()->firstOrFail();
    $response->assertRedirect(route('transactions.receipts.show', $receipt));

    $item->refresh();
    expect((float) $item->stock_qty)->toBe(300.0);
    expect((float) $item->avg_cost)->toBe(3400.0);

    $movement = StockMovement::query()->where('reference_id', $receipt->id)->firstOrFail();
    expect($movement->type)->toBe(StockMovementType::In);
    expect((float) $movement->qty)->toBe(200.0);
    expect((float) $movement->qty_after)->toBe(300.0);
    expect((float) $movement->unit_cost)->toBe(3600.0);

    // Stock & avg_cost are locked from direct master edit once item has transactions
    $this->put(route('master.items.update', $item), [
        'sku' => $item->sku,
        'name' => 'Updated Name',
        'category_id' => $item->category_id,
        'unit_id' => $item->unit_id,
        'stock_qty' => 9999,
        'min_stock' => 25,
        'avg_cost' => 1,
        'is_active' => true,
        'conversions' => [
            ['unit_id' => $box->id, 'factor' => 100],
        ],
    ])->assertRedirect();

    $item->refresh();
    expect($item->name)->toBe('Updated Name');
    expect((float) $item->stock_qty)->toBe(300.0);
    expect((float) $item->avg_cost)->toBe(3400.0);
});

test('warehouse staff can record goods issue and insufficient stock is rejected', function () {
    $this->actingAs(createTransactionUserWithRole('gudang'));

    $pcs = Unit::factory()->create(['code' => 'PCS', 'name' => 'Pieces']);
    $pack = Unit::factory()->create(['code' => 'PACK', 'name' => 'Pack']);
    $item = Item::factory()->create([
        'unit_id' => $pcs->id,
        'stock_qty' => 30,
        'avg_cost' => 5000,
    ]);
    $item->conversions()->create([
        'unit_id' => $pack->id,
        'factor' => 20,
    ]);

    // 2 PACK = 40 PCS > 30 PCS available -> rejected
    $this->post(route('transactions.issues.store'), [
        'issued_date' => '2026-12-08',
        'purpose' => GoodsIssuePurpose::Production->value,
        'job_reference' => 'SPK-01',
        'items' => [
            [
                'item_id' => $item->id,
                'unit_id' => $pack->id,
                'qty' => 2,
            ],
        ],
    ])->assertSessionHasErrors('items.0.qty');

    expect((float) $item->fresh()->stock_qty)->toBe(30.0);
    expect(GoodsIssue::query()->count())->toBe(0);

    // 1 PACK = 20 PCS <= 30 PCS -> succeeds
    $response = $this->post(route('transactions.issues.store'), [
        'issued_date' => '2026-12-08',
        'purpose' => GoodsIssuePurpose::Production->value,
        'job_reference' => 'SPK-01',
        'items' => [
            [
                'item_id' => $item->id,
                'unit_id' => $pack->id,
                'qty' => 1,
            ],
        ],
    ]);

    $issue = GoodsIssue::query()->firstOrFail();
    $response->assertRedirect(route('transactions.issues.show', $issue));
    expect((float) $item->fresh()->stock_qty)->toBe(10.0);

    $movement = StockMovement::query()->where('reference_id', $issue->id)->firstOrFail();
    expect($movement->type)->toBe(StockMovementType::Out);
    expect((float) $movement->qty)->toBe(-20.0);
    expect((float) $movement->qty_after)->toBe(10.0);
    expect((float) $movement->unit_cost)->toBe(5000.0);
});

test('warehouse staff can create update finalize and cancel stock opname', function () {
    $this->actingAs(createTransactionUserWithRole('gudang'));

    $itemMatch = Item::factory()->create(['stock_qty' => 50, 'avg_cost' => 10000]);
    $itemShort = Item::factory()->create(['stock_qty' => 40, 'avg_cost' => 20000]);

    // 1. Create Draft
    $response = $this->post(route('transactions.opnames.store'), [
        'opname_date' => '2026-12-08',
        'items' => [
            ['item_id' => $itemMatch->id, 'counted_qty' => 50],
            ['item_id' => $itemShort->id, 'counted_qty' => 35],
        ],
    ]);

    $opname = StockOpname::query()->firstOrFail();
    $response->assertRedirect(route('transactions.opnames.show', $opname));
    expect($opname->status)->toBe(StockOpnameStatus::Draft);
    // Stock unchanged while still draft
    expect((float) $itemShort->fresh()->stock_qty)->toBe(40.0);

    // 2. Update Draft
    $this->put(route('transactions.opnames.update', $opname), [
        'opname_date' => '2026-12-08',
        'items' => [
            ['item_id' => $itemMatch->id, 'counted_qty' => 50],
            ['item_id' => $itemShort->id, 'counted_qty' => 37],
        ],
    ])->assertRedirect();

    // 3. Finalize Draft
    $this->post(route('transactions.opnames.finalize', $opname))->assertRedirect();

    $opname->refresh();
    expect($opname->status)->toBe(StockOpnameStatus::Completed);
    expect((float) $itemMatch->fresh()->stock_qty)->toBe(50.0);
    expect((float) $itemShort->fresh()->stock_qty)->toBe(37.0);

    // Only discrepant item gets an adjustment movement
    $adjustments = StockMovement::query()
        ->where('reference_type', StockOpname::class)
        ->where('reference_id', $opname->id)
        ->get();

    expect($adjustments)->toHaveCount(1);
    expect($adjustments->first()->item_id)->toBe($itemShort->id);
    expect((float) $adjustments->first()->qty)->toBe(-3.0);
    expect((float) $adjustments->first()->qty_after)->toBe(37.0);

    // Completed opname cannot be deleted
    $this->delete(route('transactions.opnames.destroy', $opname))->assertRedirect();
    expect(StockOpname::query()->whereKey($opname->id)->exists())->toBeTrue();

    // 4. Draft can be cancelled and deleted
    $this->post(route('transactions.opnames.store'), [
        'opname_date' => '2026-12-08',
        'items' => [
            ['item_id' => $itemMatch->id, 'counted_qty' => 45],
        ],
    ])->assertRedirect();

    $draftOpname = StockOpname::query()->latest('id')->firstOrFail();
    $this->post(route('transactions.opnames.cancel', $draftOpname))->assertRedirect();
    expect($draftOpname->fresh()->status)->toBe(StockOpnameStatus::Cancelled);

    $this->delete(route('transactions.opnames.destroy', $draftOpname))
        ->assertRedirect(route('transactions.opnames.index'));
    expect(StockOpname::query()->whereKey($draftOpname->id)->exists())->toBeFalse();
});

test('stock movements page renders filtered ledger', function () {
    $this->actingAs(createTransactionUserWithRole('gudang'));

    $item = Item::factory()->create(['stock_qty' => 10, 'avg_cost' => 15000]);
    StockMovement::query()->create([
        'item_id' => $item->id,
        'type' => StockMovementType::Initial,
        'qty' => 10,
        'qty_after' => 10,
        'unit_cost' => 15000,
        'moved_at' => now(),
    ]);

    $this->get(route('transactions.movements.index', ['item_id' => $item->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('transactions/movements/index')
            ->has('movements.data', 1)
            ->where('stats.total_count', 1),
        );
});
