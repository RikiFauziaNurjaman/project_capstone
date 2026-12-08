# Perbaikan Tampilan, Halaman Input Terpisah, Login Username, & Seeder Akses

- **Tanggal:** 2026-12-08
- **Penulis:** AI assistant
- **Jenis:** perbaikan

## Latar Belakang

1. Scrollbar pada sidebar gelap masih berwarna putih bawaan browser, dan tombol `Hapus` di `DropdownMenu` tidak terlihat karena memakai `text-destructive-foreground` (putih) di atas latar putih.
2. Menu **Inventaris** lebih tepat dinamai **Barang** dan ditempatkan di grup **MASTER DATA**.
3. Form input Barang, Barang Masuk, dan Barang Keluar pada modal rentan tertutup tidak sengaja jika pengguna mengklik area luar modal dan terasa sempit.
4. Diperlukan login berbasis `username` / `name` (bukan email) serta akun seeder lengkap (`developer`, `admin`, `pimpinan`, `staff`) dengan role `developer` yang membuka seluruh fitur & menu.

## Perubahan

- `resources/css/app.css` & `resources/js/components/app-sidebar.tsx`: menambahkan `.sidebar-scroll` agar scrollbar sidebar transparan/gelap, memindahkan menu **Barang** ke grup **MASTER DATA**.
- `resources/js/components/ui/dropdown-menu.tsx`: memperbaiki `data-[variant=destructive]` dari `text-destructive-foreground` menjadi `text-destructive` agar tombol Hapus merah dan terlihat jelas di semua halaman.
- `database/migrations/2026_12_08_100000_add_username_and_expand_role_on_users_table.php`: menambahkan kolom `username` (unik, dengan backfill otomatis untuk data lama) dan memperluas kolom `role` dari enum menjadi `string(30)`.
- `config/fortify.php`, `app/Providers/FortifyServiceProvider.php`, `resources/js/pages/auth/login.tsx`, `tests/Feature/Auth/AuthenticationTest.php`: mengubah login menggunakan `username` atau `name` (case-insensitive).
- `app/Providers/AppServiceProvider.php`, `database/seeders/RolePermissionSeeder.php`, `database/seeders/AccessUserSeeder.php`, `database/seeders/UserSeeder.php`, `resources/js/hooks/use-permission.ts`: menambahkan role `developer` (bypass penuh via `Gate::before` & middleware) dan `staff`, serta seeder akun login `developer`, `admin`, `pimpinan`, dan `staff`.
- `app/Http/Requests/Admin/{StoreUserRequest,UpdateUserRequest}.php`, `app/Http/Controllers/Admin/{UserController,RoleController}.php`, `resources/js/pages/users/index.tsx`: dukungan input & tampilan `username` serta label role `developer`/`staff`.
- `routes/master.php`, `routes/transactions.php`, `app/Http/Controllers/Master/ItemController.php`, `app/Http/Controllers/Transactions/{GoodsReceiptController,GoodsIssueController}.php`: menambahkan route & controller halaman terpisah `create`/`edit`.
- `resources/js/components/common/searchable-select.tsx` & `resources/js/components/common/section-card.tsx`: dukungan `minQueryLength={0}` (suggestion langsung muncul saat klik untuk Kategori & Satuan), mode `compact` untuk form padat, serta penghapusan `overflow-hidden` pada card agar dropdown suggestion tidak terpotong.
- `resources/js/components/master/item-form.tsx`, `resources/js/pages/master/items/{index,create,edit}.tsx`, `resources/js/pages/transactions/receipts/{index,create}.tsx`, `resources/js/pages/transactions/issues/{index,create}.tsx`: halaman input terpisah penuh yang padat untuk Barang, Barang Masuk, dan Barang Keluar.
- `resources/js/pages/transactions/opnames/index.tsx`: memperbesar modal Stock Opname (`sm:max-w-5xl`) dan mencegah penutupan tidak sengaja saat klik luar modal.
- `docs/hak-akses.md`: pembaruan tabel role, akun seeder, dan pemetaan middleware route.

## Dampak

- **Wajib jalankan migrasi dan seed ulang:**
    - `php artisan migrate`
    - `php artisan db:seed --class=RolePermissionSeeder`
    - `php artisan db:seed --class=AccessUserSeeder`
- Pengguna sekarang login menggunakan **Username atau Nama** (contoh: `developer` / `developer123`, `admin` / `admin123`, `pimpinan` / `pimpinan123`, `staff` / `staff123`).

## Pengujian

- `php vendor/bin/pint --dirty --format agent`: lolos.
- `php vendor/bin/phpstan analyse --no-progress`: lolos (**0 error**).
- `npx.cmd vp lint`: lolos (**0 warning, 0 error**).
- `npm.cmd run build` (`vp build`): lolos.
