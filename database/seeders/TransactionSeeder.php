<?php

namespace Database\Seeders;

use App\Enums\GoodsIssuePurpose;
use App\Enums\GoodsReturnCondition;
use App\Enums\GoodsReturnStatus;
use App\Enums\StockMovementType;
use App\Enums\StockOpnameStatus;
use App\Models\GoodsIssue;
use App\Models\GoodsReceipt;
use App\Models\GoodsReturn;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\StockOpname;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Database\Seeder;

class TransactionSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (GoodsReceipt::query()->exists() || GoodsIssue::query()->exists() || StockOpname::query()->exists()) {
            return;
        }

        $staff = User::query()->where('email', 'gudang@mks.co.id')->first()
            ?? User::query()->first();
        $supplier = Supplier::query()->where('name', 'PT. Sumber Akrilik Nusantara')->first()
            ?? Supplier::query()->first();

        $acrylic = Item::query()->where('sku', 'ACR-001')->first();
        $led = Item::query()->where('sku', 'LED-014')->first();
        $hollow = Item::query()->where('sku', 'ALU-021')->first();

        if ($staff === null || $supplier === null || $acrylic === null || $led === null || $hollow === null) {
            return;
        }

        $prefix = now()->format('Ym');

        // 1. Sample Goods Receipt
        $receipt = GoodsReceipt::query()->create([
            'number' => "GR-{$prefix}-0001",
            'supplier_id' => $supplier->id,
            'received_date' => now()->subDays(5)->toDateString(),
            'supplier_doc_no' => 'SJ-SAN-2026-081',
            'created_by' => $staff->id,
        ]);

        $receipt->items()->createMany([
            [
                'item_id' => $acrylic->id,
                'qty' => 20,
                'unit_cost' => 425000,
            ],
            [
                'item_id' => $led->id,
                'qty' => 100,
                'unit_cost' => 3200,
            ],
        ]);

        StockMovement::query()->create([
            'item_id' => $acrylic->id,
            'type' => StockMovementType::In,
            'qty' => 20,
            'qty_after' => (float) $acrylic->stock_qty,
            'unit_cost' => 425000,
            'reference_type' => GoodsReceipt::class,
            'reference_id' => $receipt->id,
            'moved_at' => now()->subDays(5),
        ]);

        StockMovement::query()->create([
            'item_id' => $led->id,
            'type' => StockMovementType::In,
            'qty' => 100,
            'qty_after' => (float) $led->stock_qty,
            'unit_cost' => 3200,
            'reference_type' => GoodsReceipt::class,
            'reference_id' => $receipt->id,
            'moved_at' => now()->subDays(5),
        ]);

        // 2. Sample Goods Issue
        $issue = GoodsIssue::query()->create([
            'number' => "GI-{$prefix}-0001",
            'issued_date' => now()->subDays(3)->toDateString(),
            'purpose' => GoodsIssuePurpose::Production,
            'job_reference' => 'SPK-NEONBOX-2026-014',
            'created_by' => $staff->id,
        ]);

        $issue->items()->createMany([
            [
                'item_id' => $acrylic->id,
                'qty' => 6,
            ],
            [
                'item_id' => $hollow->id,
                'qty' => 8,
            ],
        ]);

        StockMovement::query()->create([
            'item_id' => $acrylic->id,
            'type' => StockMovementType::Out,
            'qty' => -6,
            'qty_after' => (float) $acrylic->stock_qty,
            'unit_cost' => (float) $acrylic->avg_cost,
            'reference_type' => GoodsIssue::class,
            'reference_id' => $issue->id,
            'moved_at' => now()->subDays(3),
        ]);

        StockMovement::query()->create([
            'item_id' => $hollow->id,
            'type' => StockMovementType::Out,
            'qty' => -8,
            'qty_after' => (float) $hollow->stock_qty,
            'unit_cost' => (float) $hollow->avg_cost,
            'reference_type' => GoodsIssue::class,
            'reference_id' => $issue->id,
            'moved_at' => now()->subDays(3),
        ]);

        // 3. Sample Completed Stock Opname
        $completedOpname = StockOpname::query()->create([
            'number' => "SO-{$prefix}-0001",
            'opname_date' => now()->subDays(1)->toDateString(),
            'status' => StockOpnameStatus::Completed,
            'created_by' => $staff->id,
        ]);

        $completedOpname->items()->createMany([
            [
                'item_id' => $acrylic->id,
                'system_qty' => (float) $acrylic->stock_qty,
                'counted_qty' => (float) $acrylic->stock_qty,
                'diff_qty' => 0,
            ],
            [
                'item_id' => $hollow->id,
                'system_qty' => (float) $hollow->stock_qty + 2,
                'counted_qty' => (float) $hollow->stock_qty,
                'diff_qty' => -2,
            ],
        ]);

        StockMovement::query()->create([
            'item_id' => $hollow->id,
            'type' => StockMovementType::Adjustment,
            'qty' => -2,
            'qty_after' => (float) $hollow->stock_qty,
            'unit_cost' => (float) $hollow->avg_cost,
            'reference_type' => StockOpname::class,
            'reference_id' => $completedOpname->id,
            'moved_at' => now()->subDays(1),
        ]);

        // 4. Sample Pending Goods Return from Goods Issue
        $goodsReturn = GoodsReturn::query()->create([
            'number' => "RTN-{$prefix}-0001",
            'goods_issue_id' => $issue->id,
            'return_date' => now()->toDateString(),
            'returned_by' => 'Budi Santoso (Tukang Produksi)',
            'status' => GoodsReturnStatus::Pending,
            'notes' => 'Sisa material proyek neonbox yang belum terpakai dan potongan rusak.',
            'created_by' => $staff->id,
        ]);

        $goodsReturn->items()->createMany([
            [
                'item_id' => $acrylic->id,
                'qty' => 1,
                'condition' => GoodsReturnCondition::Good,
                'notes' => 'Lembaran utuh masih tersegel',
            ],
            [
                'item_id' => $hollow->id,
                'qty' => 1,
                'condition' => GoodsReturnCondition::Damaged,
                'notes' => 'Ujung bengkok saat pemotongan',
            ],
        ]);
    }
}
