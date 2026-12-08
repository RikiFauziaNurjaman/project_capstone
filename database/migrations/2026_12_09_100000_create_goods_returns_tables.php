<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('goods_returns', function (Blueprint $table) {
            $table->id();

            $table->string('number', 30)->unique();
            $table->foreignId('goods_issue_id')
                ->constrained('goods_issues');
            $table->date('return_date');
            $table->string('returned_by', 100);
            $table->string('status', 20)->default('pending');
            $table->text('notes')->nullable();

            $table->foreignId('created_by')
                ->constrained('users');
            $table->foreignId('approved_by')
                ->nullable()
                ->constrained('users');
            $table->timestamp('approved_at')->nullable();
            $table->string('rejection_reason', 500)->nullable();

            $table->timestamps();

            $table->index(['status', 'return_date']);
            $table->index('goods_issue_id');
        });

        Schema::create('goods_return_items', function (Blueprint $table) {
            $table->id();

            $table->foreignId('goods_return_id')
                ->constrained('goods_returns')
                ->cascadeOnDelete();
            $table->foreignId('item_id')
                ->constrained('items');

            $table->decimal('qty', 15, 3);
            $table->string('condition', 20)->default('good');
            $table->string('notes', 255)->nullable();

            $table->timestamps();

            $table->index(['goods_return_id', 'item_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('goods_return_items');
        Schema::dropIfExists('goods_returns');
    }
};
