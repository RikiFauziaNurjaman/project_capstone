<?php

use App\Http\Controllers\Master\CategoryController;
use App\Http\Controllers\Master\ItemController;
use App\Http\Controllers\Master\SupplierController;
use App\Http\Controllers\Master\UnitController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])
    ->prefix('master')
    ->name('master.')
    ->group(function () {
        $resources = [
            'items' => ItemController::class,
            'categories' => CategoryController::class,
            'units' => UnitController::class,
            'suppliers' => SupplierController::class,
        ];

        foreach ($resources as $resource => $controller) {
            Route::resource($resource, $controller)
                ->only(['index'])
                ->middleware("role_or_permission:developer|admin|master.{$resource}.view|master.{$resource}.manage");

            Route::resource($resource, $controller)
                ->only(['store', 'update', 'destroy'])
                ->middleware("role_or_permission:developer|admin|master.{$resource}.manage");
        }

        Route::middleware('role_or_permission:developer|admin|master.items.manage')->group(function () {
            Route::get('items/create', [ItemController::class, 'create'])->name('items.create');
            Route::get('items/{item}/edit', [ItemController::class, 'edit'])->name('items.edit');
            Route::put('items/{item}/conversions', [ItemController::class, 'updateConversions'])->name('items.conversions.update');
        });
    });
