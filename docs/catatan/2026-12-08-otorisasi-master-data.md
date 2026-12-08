# Otorisasi Route Master Data

- **Tanggal:** 2026-12-08
- **Penulis:** AI assistant (atas permintaan Riki)
- **Jenis:** keamanan

## Latar Belakang
Route master data (`master.items`, `master.categories`, `master.units`, `master.suppliers`) hanya memakai middleware `auth` dan `verified`. Akibatnya **semua user yang login** (termasuk role `pimpinan` atau user tanpa role) bisa menambah, mengubah, dan menghapus master data. Permission `master.*.view` / `master.*.manage` sudah ada di seeder tetapi belum dipakai.

## Perubahan
- `routes/master.php`: tiap resource kini dicek dengan Spatie `role_or_permission`:
  - `index` → `admin | master.{resource}.view | master.{resource}.manage`
  - `store`, `update`, `destroy` → `admin | master.{resource}.manage`
- `tests/Feature/MasterDataTest.php`: test lama memakai user role `gudang` (sebelumnya user tanpa role) dan ditambah test otorisasi.
- `docs/README.md`: aturan dan template penulisan catatan proyek.
- `docs/hak-akses.md`: daftar role, permission, dan pemetaan route.
- `AGENTS.md`: aturan wajib membuat catatan di `docs/catatan/` dan contoh nama permission disesuaikan (`master.items.view`).

## Dampak
- User tanpa izin sekarang mendapat **403** saat membuka/mengubah master data.
- Pastikan role & permission sudah ter-seed: `php artisan db:seed --class=RolePermissionSeeder`.
- User lama yang belum punya role Spatie perlu diberi role lewat menu Pengguna & akses.

## Pengujian
- Verifikasi route & middleware: `php artisan route:list --path=master -v` (16 route terdaftar dengan middleware `role_or_permission`).
- Formatting & static analysis: `vendor/bin/pint --dirty` (lolos) dan `vendor/bin/phpstan analyse` (`routes/master.php` 0 error; ada 23 error lama di file lain di luar perubahan ini).
- Skenario Pest di `tests/Feature/MasterDataTest.php` (perlu ekstensi `pdo_sqlite` aktif di PHP lokal / CI untuk dijalankan):
  - user tanpa izin → 403 (`index` & `store`, 4 resource)
  - `pimpinan` bisa melihat, tidak bisa tambah/ubah/hapus
  - `admin` dan `gudang` bisa mengakses dan mengelola

## Tindak Lanjut
- Frontend masih menampilkan menu master data dan tombol Tambah/Edit/Hapus untuk semua user. Sebaiknya disembunyikan berdasarkan `auth.permissions` (backend sudah aman, ini hanya untuk UX).
