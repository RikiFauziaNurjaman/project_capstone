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
                ->middleware("role_or_permission:admin|master.{$resource}.view|master.{$resource}.manage");

            Route::resource($resource, $controller)
                ->only(['store', 'update', 'destroy'])
                ->middleware("role_or_permission:admin|master.{$resource}.manage");
        }
    });
