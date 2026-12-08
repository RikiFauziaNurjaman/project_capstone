<?php

use App\Enums\GoodsIssuePurpose;
use App\Enums\GoodsReturnCondition;
use App\Enums\GoodsReturnStatus;
use App\Enums\StockMovementType;
use App\Models\GoodsIssue;
use App\Models\GoodsReturn;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
});

function createReturnUserWithRole(string $role): User
{
    $user = User::factory()->create(['role' => $role]);
    $user->syncRoles([$role]);

    return $user;
}

function createSampleGoodsIssue(User $creator, Item $item, float $qty = 10): GoodsIssue
{
    $issue = GoodsIssue::query()->create([
        'number' => 'GI-'.now()->format('Ym').'-'.str_pad((string) random_int(1, 9999), 4, '0', STR_PAD_LEFT),
        'issued_date' => now()->toDateString(),
        'purpose' => GoodsIssuePurpose::Production,
        'job_reference' => 'SPK-TEST-001',
        'created_by' => $creator->id,
    ]);

    $issue->items()->create([
        'item_id' => $item->id,
        'qty' => $qty,
    ]);

    return $issue;
}

test('staff can submit a pending goods return without changing stock immediately', function () {
    $staff = createReturnUserWithRole('staff');
    $item = Item::factory()->create(['stock_qty' => 20, 'avg_cost' => 50000]);
    $issue = createSampleGoodsIssue($staff, $item, 10);

    $this->actingAs($staff)
        ->post(route('transactions.returns.store'), [
            'goods_issue_id' => $issue->id,
            'return_date' => now()->toDateString(),
            'returned_by' => 'Budi Santoso',
            'notes' => 'Sisa proyek lapangan',
            'items' => [
                [
                    'item_id' => $item->id,
                    'unit_id' => $item->unit_id,
                    'qty' => 3,
                    'condition' => GoodsReturnCondition::Good->value,
                    'notes' => 'Utuh',
                ],
                [
                    'item_id' => $item->id,
                    'unit_id' => $item->unit_id,
                    'qty' => 2,
                    'condition' => GoodsReturnCondition::Damaged->value,
                    'notes' => 'Sobek/rusak',
                ],
            ],
        ])
        ->assertRedirect();

    $goodsReturn = GoodsReturn::query()->with('items')->first();

    expect($goodsReturn)->not->toBeNull()
        ->and($goodsReturn->status)->toBe(GoodsReturnStatus::Pending)
        ->and($goodsReturn->items)->toHaveCount(2);

    // Stock must remain unchanged before admin approval
    expect((float) $item->fresh()->stock_qty)->toBe(20.0)
        ->and(StockMovement::query()->where('reference_type', GoodsReturn::class)->count())->toBe(0);
});

test('staff cannot approve or reject goods returns and pimpinan cannot submit', function () {
    $staff = createReturnUserWithRole('staff');
    $pimpinan = createReturnUserWithRole('pimpinan');
    $item = Item::factory()->create(['stock_qty' => 15]);
    $issue = createSampleGoodsIssue($staff, $item, 5);

    $goodsReturn = GoodsReturn::query()->create([
        'number' => 'RTN-202612-0001',
        'goods_issue_id' => $issue->id,
        'return_date' => now()->toDateString(),
        'returned_by' => 'Tukang A',
        'status' => GoodsReturnStatus::Pending,
        'created_by' => $staff->id,
    ]);

    $this->actingAs($staff)
        ->post(route('transactions.returns.approve', $goodsReturn))
        ->assertForbidden();

    $this->actingAs($staff)
        ->post(route('transactions.returns.reject', $goodsReturn), [
            'rejection_reason' => 'Tidak sesuai fisik',
        ])
        ->assertForbidden();

    $this->actingAs($pimpinan)
        ->get(route('transactions.returns.index'))
        ->assertOk();

    $this->actingAs($pimpinan)
        ->post(route('transactions.returns.store'), [])
        ->assertForbidden();
});

test('admin approval adds good items to stock and leaves damaged items out of stock', function () {
    $staff = createReturnUserWithRole('staff');
    $admin = createReturnUserWithRole('admin');
    $item = Item::factory()->create(['stock_qty' => 10, 'avg_cost' => 25000]);
    $issue = createSampleGoodsIssue($staff, $item, 8);

    $goodsReturn = GoodsReturn::query()->create([
        'number' => 'RTN-202612-0002',
        'goods_issue_id' => $issue->id,
        'return_date' => now()->toDateString(),
        'returned_by' => 'Tukang B',
        'status' => GoodsReturnStatus::Pending,
        'created_by' => $staff->id,
    ]);

    $goodsReturn->items()->createMany([
        [
            'item_id' => $item->id,
            'qty' => 3,
            'condition' => GoodsReturnCondition::Good,
        ],
        [
            'item_id' => $item->id,
            'qty' => 2,
            'condition' => GoodsReturnCondition::Damaged,
        ],
    ]);

    $this->actingAs($admin)
        ->post(route('transactions.returns.approve', $goodsReturn))
        ->assertRedirect();

    $goodsReturn->refresh();
    $item->refresh();

    expect($goodsReturn->status)->toBe(GoodsReturnStatus::Approved)
        ->and($goodsReturn->approved_by)->toBe($admin->id)
        ->and((float) $item->stock_qty)->toBe(13.0);

    $movement = StockMovement::query()
        ->where('reference_type', GoodsReturn::class)
        ->where('reference_id', $goodsReturn->id)
        ->first();

    expect($movement)->not->toBeNull()
        ->and($movement->type)->toBe(StockMovementType::Return)
        ->and((float) $movement->qty)->toBe(3.0)
        ->and((float) $movement->qty_after)->toBe(13.0);
});

test('admin rejection requires reason and releases returnable quota', function () {
    $staff = createReturnUserWithRole('staff');
    $admin = createReturnUserWithRole('admin');
    $item = Item::factory()->create(['stock_qty' => 10]);
    $issue = createSampleGoodsIssue($staff, $item, 5);

    $goodsReturn = GoodsReturn::query()->create([
        'number' => 'RTN-202612-0003',
        'goods_issue_id' => $issue->id,
        'return_date' => now()->toDateString(),
        'returned_by' => 'Tukang C',
        'status' => GoodsReturnStatus::Pending,
        'created_by' => $staff->id,
    ]);

    $goodsReturn->items()->create([
        'item_id' => $item->id,
        'qty' => 5,
        'condition' => GoodsReturnCondition::Good,
    ]);

    $this->actingAs($admin)
        ->post(route('transactions.returns.reject', $goodsReturn), [
            'rejection_reason' => '',
        ])
        ->assertSessionHasErrors('rejection_reason');

    $this->actingAs($admin)
        ->post(route('transactions.returns.reject', $goodsReturn), [
            'rejection_reason' => 'Jumlah fisik barang tidak sesuai nota',
        ])
        ->assertRedirect();

    expect($goodsReturn->fresh()->status)->toBe(GoodsReturnStatus::Rejected)
        ->and((float) $item->fresh()->stock_qty)->toBe(10.0);

    // Since rejected, staff can re-submit full qty of 5 for the same issue
    $this->actingAs($staff)
        ->post(route('transactions.returns.store'), [
            'goods_issue_id' => $issue->id,
            'return_date' => now()->toDateString(),
            'returned_by' => 'Tukang C',
            'items' => [
                [
                    'item_id' => $item->id,
                    'unit_id' => $item->unit_id,
                    'qty' => 5,
                    'condition' => GoodsReturnCondition::Good->value,
                ],
            ],
        ])
        ->assertRedirect();

    expect(GoodsReturn::query()->count())->toBe(2);
});

test('goods return rejects quantities exceeding remaining issued qty or items not in issue', function () {
    $staff = createReturnUserWithRole('staff');
    $issuedItem = Item::factory()->create(['stock_qty' => 10]);
    $otherItem = Item::factory()->create(['stock_qty' => 10]);
    $issue = createSampleGoodsIssue($staff, $issuedItem, 4);

    // Exceeding issued qty (3 good + 2 damaged = 5 > 4)
    $this->actingAs($staff)
        ->post(route('transactions.returns.store'), [
            'goods_issue_id' => $issue->id,
            'return_date' => now()->toDateString(),
            'returned_by' => 'Tukang D',
            'items' => [
                [
                    'item_id' => $issuedItem->id,
                    'unit_id' => $issuedItem->unit_id,
                    'qty' => 3,
                    'condition' => GoodsReturnCondition::Good->value,
                ],
                [
                    'item_id' => $issuedItem->id,
                    'unit_id' => $issuedItem->unit_id,
                    'qty' => 2,
                    'condition' => GoodsReturnCondition::Damaged->value,
                ],
            ],
        ])
        ->assertSessionHasErrors('items.1.qty');

    // Item not part of the goods issue
    $this->actingAs($staff)
        ->post(route('transactions.returns.store'), [
            'goods_issue_id' => $issue->id,
            'return_date' => now()->toDateString(),
            'returned_by' => 'Tukang D',
            'items' => [
                [
                    'item_id' => $otherItem->id,
                    'unit_id' => $otherItem->unit_id,
                    'qty' => 1,
                    'condition' => GoodsReturnCondition::Good->value,
                ],
            ],
        ])
        ->assertSessionHasErrors('items.0.item_id');
});
