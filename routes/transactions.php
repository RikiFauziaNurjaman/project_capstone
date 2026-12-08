<?php

use App\Http\Controllers\Transactions\GoodsIssueController;
use App\Http\Controllers\Transactions\GoodsReceiptController;
use App\Http\Controllers\Transactions\StockMovementController;
use App\Http\Controllers\Transactions\StockOpnameController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])
    ->prefix('transactions')
    ->name('transactions.')
    ->group(function () {
        Route::middleware('role_or_permission:developer|admin|transactions.manage')->group(function () {
            Route::get('receipts/create', [GoodsReceiptController::class, 'create'])->name('receipts.create');
            Route::post('receipts', [GoodsReceiptController::class, 'store'])->name('receipts.store');

            Route::get('issues/create', [GoodsIssueController::class, 'create'])->name('issues.create');
            Route::post('issues', [GoodsIssueController::class, 'store'])->name('issues.store');

            Route::post('opnames', [StockOpnameController::class, 'store'])->name('opnames.store');
            Route::put('opnames/{opname}', [StockOpnameController::class, 'update'])->name('opnames.update');
            Route::post('opnames/{opname}/finalize', [StockOpnameController::class, 'finalize'])->name('opnames.finalize');
            Route::post('opnames/{opname}/cancel', [StockOpnameController::class, 'cancel'])->name('opnames.cancel');
            Route::delete('opnames/{opname}', [StockOpnameController::class, 'destroy'])->name('opnames.destroy');
        });

        Route::middleware('role_or_permission:developer|admin|transactions.view|transactions.manage')->group(function () {
            Route::get('receipts', [GoodsReceiptController::class, 'index'])->name('receipts.index');
            Route::get('receipts/{receipt}', [GoodsReceiptController::class, 'show'])->name('receipts.show');

            Route::get('issues', [GoodsIssueController::class, 'index'])->name('issues.index');
            Route::get('issues/{issue}', [GoodsIssueController::class, 'show'])->name('issues.show');

            Route::get('movements', [StockMovementController::class, 'index'])->name('movements.index');

            Route::get('opnames', [StockOpnameController::class, 'index'])->name('opnames.index');
            Route::get('opnames/{opname}', [StockOpnameController::class, 'show'])->name('opnames.show');
        });
    });
