<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('username', 60)->nullable()->after('name');
            $table->string('role', 30)->default('staff')->change();
        });

        $usedUsernames = [];
        $users = DB::table('users')->orderBy('id')->get(['id', 'name', 'email']);

        foreach ($users as $user) {
            $base = Str::of((string) $user->email)
                ->before('@')
                ->lower()
                ->replaceMatches('/[^a-z0-9._-]+/', '')
                ->toString();

            if ($base === '') {
                $base = Str::slug((string) $user->name, '_') ?: 'user';
            }

            $candidate = Str::limit($base, 50, '');
            $suffix = 1;
            while (in_array($candidate, $usedUsernames, true)) {
                $candidate = Str::limit($base, 46, '').'_'.$suffix;
                $suffix++;
            }

            $usedUsernames[] = $candidate;

            DB::table('users')
                ->where('id', $user->id)
                ->update(['username' => $candidate]);
        }

        Schema::table('users', function (Blueprint $table) {
            $table->string('username', 60)->nullable(false)->unique()->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['username']);
            $table->dropColumn('username');
        });
    }
};
