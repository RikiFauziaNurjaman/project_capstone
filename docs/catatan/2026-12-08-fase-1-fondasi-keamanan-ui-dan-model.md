# Fase 1: Nonaktifkan Registrasi Publik, Otorisasi UI, & Fondasi Model

- **Tanggal:** 2026-12-08
- **Penulis:** AI assistant
- **Jenis:** keamanan

## Latar Belakang

Sebagai tahap fondasi (Fase 1) sebelum implementasi modul transaksi inventori:

1. Fitur registrasi publik Fortify masih aktif padahal aplikasi ini adalah aplikasi internal perusahaan yang akunnya dikelola Admin.
2. Menu sidebar dan tombol Tambah/Ubah/Hapus pada halaman Master Data masih tampil bagi role _read-only_ (seperti `pimpinan`), meskipun backend sudah menolak dengan `403`.
3. Ketujuh model transaksi belum memiliki return type, PHPDoc generic, cast Enum, maupun scope sehingga menimbulkan 23 error PHPStan (termasuk properti agregat di `ItemController`).
4. Model Master Data belum memiliki Factory untuk mendukung penulisan feature test Pest.

## Perubahan

- `config/fortify.php`, `app/Providers/FortifyServiceProvider.php`, `resources/js/pages/welcome.tsx`, hapus `resources/js/pages/auth/register.tsx`, dan regenerasi Wayfinder: menonaktifkan registrasi publik `/register`.
- `tests/Feature/Auth/RegistrationTest.php`: menambahkan test bahwa endpoint `/register` mengembalikan `404` saat fitur registrasi dinonaktifkan.
- `resources/js/hooks/use-permission.ts`: menambahkan hook `usePermission()` untuk pengecekan izin/role terpusat di frontend.
- `resources/js/components/app-sidebar.tsx` & `resources/js/pages/master/{items,categories,units,suppliers}/index.tsx`: menyembunyikan menu dan tombol tulis (Tambah/Ubah/Hapus) berdasarkan `auth.permissions`.
- `resources/js/pages/users/roles.tsx`: memperbaiki tipe argumen Wayfinder (`editingRole.id` & `roleToDelete.id` bertipe `number`).
- `app/Enums/{StockMovementType,GoodsIssuePurpose,StockOpnameStatus}.php`: menambahkan Enum PHP type-safe untuk modul transaksi.
- `app/Models/{GoodsReceipt,GoodsReceiptItem,GoodsIssue,GoodsIssueItem,StockOpname,StockOpnameItem,StockMovement}.php`: melengkapi return type relasi, PHPDoc generic, cast Enum, dan `#[Scope] search`.
- `database/factories/{Unit,Category,Supplier,Item}Factory.php` & `app/Models/{Unit,Category,Supplier,Item}.php`: menambahkan Factory dan trait `HasFactory`.
- `app/Http/Controllers/Master/ItemController.php`: menggunakan `toBase()` untuk query agregat statistik agar lolos PHPStan level 7.
- `app/Http/Controllers/Admin/UserController.php`: menggabungkan query hitung total & terverifikasi ke satu query agregat serta memanfaatkan `withCount('users')` dari koleksi role untuk jumlah admin.

## Dampak

- Endpoint `GET/POST /register` kini mengembalikan `404 Not Found`; penambahan akun dilakukan oleh Admin melalui menu **Pengguna & akses**.
- Role _read-only_ seperti `pimpinan` kini tidak lagi melihat tombol Tambah/Ubah/Hapus pada halaman Master Data.
- Tidak ada perubahan skema database (tidak perlu `migrate` ulang).

## Pengujian

- `php artisan route:list --path=register`: tidak ada route `/register` terdaftar.
- `php vendor/bin/pint --dirty --format agent`: lolos.
- `php vendor/bin/phpstan analyse --no-progress`: lolos (**0 error**, turun dari 23 error).
- `npm.cmd run types:check` (`tsc --noEmit`): lolos (**0 error**).
- `npm.cmd run check`: seluruh file yang diubah lolos lint & format (5 file markdown/login lama masih belum terformat sebelumnya).
- Pest (`php artisan test --compact`): belum dapat dieksekusi di PHP lokal karena ekstensi `pdo_sqlite` belum aktif (sama seperti catatan sebelumnya).

## Tindak Lanjut

- Melanjutkan ke **Fase 2**: implementasi modul Transaksi Inventori (Barang Masuk, Barang Keluar, Kartu Stok, Stock Opname).
- Dilanjutkan **Fase 3** (Dashboard real-time & notifikasi), **Fase 4** (Laporan), serta **Fase 5** (Multi-gudang/Proyek & Lokasi dan Pemeliharaan Peralatan).
