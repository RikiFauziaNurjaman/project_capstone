<?php

use App\Http\Controllers\DashboardController;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return Auth::check()
        ? to_route('dashboard')
        : to_route('login');
})->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)
        ->middleware('role_or_permission:developer|admin|dashboard.view')
        ->name('dashboard');
});

require __DIR__.'/master.php';
require __DIR__.'/transactions.php';
require __DIR__.'/users.php';
require __DIR__.'/settings.php';
