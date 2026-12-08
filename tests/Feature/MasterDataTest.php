<?php

use App\Models\Category;
use App\Models\Item;
use App\Models\Supplier;
use App\Models\Unit;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
});

function createUserWithRole(?string $role): User
{
    $user = User::factory()->create(['role' => $role ?? 'gudang']);

    if ($role !== null) {
        $user->syncRoles([$role]);
    }

    return $user;
}

test('guests are redirected to login for master data routes', function (string $routeName) {
    $this->get(route($routeName))->assertRedirect(route('login'));
})->with([
    'items' => 'master.items.index',
    'categories' => 'master.categories.index',
    'units' => 'master.units.index',
    'suppliers' => 'master.suppliers.index',
]);

test('users without master data permission are forbidden', function (string $resource) {
    $this->actingAs(createUserWithRole(null));

    $this->get(route("master.{$resource}.index"))->assertForbidden();
    $this->post(route("master.{$resource}.store"), [])->assertForbidden();
})->with(['items', 'categories', 'units', 'suppliers']);

test('leaders can view master data but cannot modify it', function () {
    $this->actingAs(createUserWithRole('pimpinan'));

    $unit = Unit::query()->create(['code' => 'PCS', 'name' => 'Pieces']);

    $this->get(route('master.units.index'))->assertOk();

    $this->post(route('master.units.store'), ['code' => 'BOX', 'name' => 'Box'])->assertForbidden();
    $this->put(route('master.units.update', $unit), ['code' => 'PCS', 'name' => 'Buah'])->assertForbidden();
    $this->delete(route('master.units.destroy', $unit))->assertForbidden();

    expect($unit->fresh()->name)->toBe('Pieces');
    expect(Unit::query()->where('code', 'BOX')->exists())->toBeFalse();
});

test('admins can access master data', function () {
    $this->actingAs(createUserWithRole('admin'));

    $this->get(route('master.items.index'))->assertOk();
});

test('warehouse staff can manage units and cannot delete units in use', function () {
    $this->actingAs(createUserWithRole('gudang'));

    $this->post(route('master.units.store'), [
        'code' => 'pcs',
        'name' => 'Pieces',
    ])->assertRedirect(route('master.units.index'));

    $unit = Unit::query()->where('code', 'PCS')->first();
    expect($unit)->not->toBeNull();
    expect($unit->name)->toBe('Pieces');

    $this->post(route('master.units.store'), [
        'code' => 'PCS',
        'name' => 'Duplicate',
    ])->assertSessionHasErrors('code');

    $this->put(route('master.units.update', $unit), [
        'code' => 'buah',
        'name' => 'Buah',
    ])->assertRedirect();

    expect($unit->fresh()->code)->toBe('BUAH');

    $category = Category::query()->create(['name' => 'Material']);
    Item::query()->create([
        'sku' => 'SKU-001',
        'name' => 'Akrilik',
        'category_id' => $category->id,
        'unit_id' => $unit->id,
    ]);

    $this->delete(route('master.units.destroy', $unit))->assertRedirect();
    expect(Unit::query()->whereKey($unit->id)->exists())->toBeTrue();

    $unusedUnit = Unit::query()->create(['code' => 'ROLL', 'name' => 'Roll']);
    $this->delete(route('master.units.destroy', $unusedUnit))->assertRedirect();
    expect(Unit::query()->whereKey($unusedUnit->id)->exists())->toBeFalse();
});

test('warehouse staff can manage categories and circular hierarchy is rejected', function () {
    $this->actingAs(createUserWithRole('gudang'));

    $this->post(route('master.categories.store'), [
        'name' => 'Material Utama',
        'parent_id' => null,
    ])->assertRedirect(route('master.categories.index'));

    $parent = Category::query()->where('name', 'Material Utama')->firstOrFail();

    $this->post(route('master.categories.store'), [
        'name' => 'Akrilik',
        'parent_id' => $parent->id,
    ])->assertRedirect(route('master.categories.index'));

    $child = Category::query()->where('name', 'Akrilik')->firstOrFail();
    expect($child->parent_id)->toBe($parent->id);

    $this->put(route('master.categories.update', $parent), [
        'name' => 'Material Utama',
        'parent_id' => $child->id,
    ])->assertSessionHasErrors('parent_id');

    $this->delete(route('master.categories.destroy', $child))->assertRedirect();
    expect(Category::query()->whereKey($child->id)->exists())->toBeFalse();
});

test('warehouse staff can manage suppliers', function () {
    $this->actingAs(createUserWithRole('gudang'));

    $this->post(route('master.suppliers.store'), [
        'name' => 'PT. Sumber Akrilik',
        'phone' => '081234567890',
        'address' => 'Surabaya',
    ])->assertRedirect(route('master.suppliers.index'));

    $supplier = Supplier::query()->where('name', 'PT. Sumber Akrilik')->firstOrFail();

    $this->put(route('master.suppliers.update', $supplier), [
        'name' => 'PT. Sumber Akrilik Jaya',
        'phone' => '081299998888',
        'address' => 'Sidoarjo',
    ])->assertRedirect();

    expect($supplier->fresh()->name)->toBe('PT. Sumber Akrilik Jaya');

    $this->delete(route('master.suppliers.destroy', $supplier))->assertRedirect();
    expect(Supplier::query()->whereKey($supplier->id)->exists())->toBeFalse();
});

test('warehouse staff can manage items with specs and unit conversions', function () {
    $this->actingAs(createUserWithRole('gudang'));

    $category = Category::query()->create(['name' => 'Kelistrikan']);
    $pcs = Unit::query()->create(['code' => 'PCS', 'name' => 'Pieces']);
    $box = Unit::query()->create(['code' => 'BOX', 'name' => 'Box']);

    $this->post(route('master.items.store'), [
        'sku' => 'led-001',
        'name' => 'LED Module 12V',
        'category_id' => $category->id,
        'unit_id' => $pcs->id,
        'stock_qty' => 250,
        'min_stock' => 50,
        'avg_cost' => 3500,
        'is_active' => true,
        'specs' => [
            ['key' => 'Tegangan', 'value' => '12V'],
            ['key' => 'Warna', 'value' => 'Putih'],
        ],
        'conversions' => [
            ['unit_id' => $box->id, 'factor' => 100],
        ],
    ])->assertRedirect(route('master.items.index'));

    $item = Item::query()->with('conversions')->where('sku', 'LED-001')->firstOrFail();
    expect($item->specs)->toBe(['Tegangan' => '12V', 'Warna' => 'Putih']);
    expect($item->conversions)->toHaveCount(1);
    expect((float) $item->conversions->first()->factor)->toBe(100.0);

    // Reject conversion using the same unit as base unit
    $this->put(route('master.items.update', $item), [
        'sku' => 'LED-001',
        'name' => 'LED Module 12V',
        'category_id' => $category->id,
        'unit_id' => $pcs->id,
        'stock_qty' => 250,
        'min_stock' => 50,
        'avg_cost' => 3500,
        'is_active' => true,
        'conversions' => [
            ['unit_id' => $pcs->id, 'factor' => 10],
        ],
    ])->assertSessionHasErrors('conversions.0.unit_id');

    $this->get(route('master.items.index', ['search' => 'LED-001']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('master/items/index')
            ->has('items.data', 1)
            ->where('stats.total', 1),
        );

    $this->delete(route('master.items.destroy', $item))->assertRedirect();
    expect(Item::query()->whereKey($item->id)->exists())->toBeFalse();
});

test('warehouse staff can manage item unit conversions via dedicated endpoint and editing item preserves them', function () {
    $this->actingAs(createUserWithRole('gudang'));

    $pcs = Unit::factory()->create(['code' => 'PCS', 'name' => 'Pieces']);
    $pack = Unit::factory()->create(['code' => 'PACK', 'name' => 'Pack']);
    $box = Unit::factory()->create(['code' => 'BOX', 'name' => 'Box']);
    $item = Item::factory()->create(['unit_id' => $pcs->id]);

    // Reject conversion equal to base unit
    $this->put(route('master.items.conversions.update', $item), [
        'conversions' => [
            ['unit_id' => $pcs->id, 'factor' => 10],
        ],
    ])->assertSessionHasErrors('conversions.0.unit_id');

    // Save conversions via dedicated endpoint
    $this->put(route('master.items.conversions.update', $item), [
        'conversions' => [
            ['unit_id' => $pack->id, 'factor' => 20],
            ['unit_id' => $box->id, 'factor' => 100],
        ],
    ])->assertRedirect();

    expect($item->fresh()->conversions)->toHaveCount(2);

    // Updating item without conversions field preserves existing conversions
    $this->put(route('master.items.update', $item), [
        'sku' => $item->sku,
        'name' => 'Renamed Item',
        'category_id' => $item->category_id,
        'unit_id' => $item->unit_id,
        'stock_qty' => $item->stock_qty,
        'min_stock' => $item->min_stock,
        'avg_cost' => $item->avg_cost,
        'is_active' => true,
    ])->assertRedirect(route('master.items.index'));

    expect($item->fresh()->name)->toBe('Renamed Item');
    expect($item->fresh()->conversions)->toHaveCount(2);

    // Leaders cannot modify conversions
    $this->actingAs(createUserWithRole('pimpinan'));
    $this->put(route('master.items.conversions.update', $item), [
        'conversions' => [],
    ])->assertForbidden();
});
