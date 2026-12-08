<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class AccessUserSeeder extends Seeder
{
    /**
     * Seed default login accounts for developer, admin, pimpinan, and staff.
     */
    public function run(): void
    {
        $accounts = [
            [
                'username' => 'developer',
                'email' => 'developer@mks.co.id',
                'name' => 'Developer',
                'password' => 'developer123',
                'role' => 'developer',
            ],
            [
                'username' => 'admin',
                'email' => 'admin@mks.co.id',
                'name' => 'Admin Gudang',
                'password' => 'admin123',
                'role' => 'admin',
            ],
            [
                'username' => 'pimpinan',
                'email' => 'pimpinan@mks.co.id',
                'name' => 'Pimpinan Operasional',
                'password' => 'pimpinan123',
                'role' => 'pimpinan',
            ],
            [
                'username' => 'staff',
                'email' => 'staff@mks.co.id',
                'name' => 'Staff Gudang',
                'password' => 'staff123',
                'role' => 'staff',
            ],
        ];

        foreach ($accounts as $account) {
            $user = User::query()
                ->where('username', $account['username'])
                ->orWhere('email', $account['email'])
                ->first() ?? new User;

            $user->forceFill([
                'username' => $account['username'],
                'name' => $account['name'],
                'email' => $account['email'],
                'password' => $account['password'],
                'role' => $account['role'],
                'email_verified_at' => $user->email_verified_at ?? now(),
            ])->save();

            $user->syncRoles([$account['role']]);
        }
    }
}
