# Fitur Barang Kembali (Sisa Pakai) & Persetujuan Admin

- **Tanggal:** 2026-12-09
- **Penulis:** Tim / AI Assistant
- **Jenis:** fitur

## Latar Belakang

- Dalam operasional lapangan, tukang/staff sering mengembalikan material sisa yang telah diambil sebelumnya melalui dokumen Barang Keluar, baik dalam kondisi masih layak pakai maupun rusak.
- Pengembalian barang memerlukan proses verifikasi dan persetujuan Admin terlebih dahulu sebelum stok gudang bertambah, serta pemisahan kondisi item antara layak pakai dan rusak.

## Perubahan

- **Database & Enum**:
    - `database/migrations/2026_12_09_100000_create_goods_returns_tables.php`: Menambahkan tabel `goods_returns` dan `goods_return_items`.
    - `app/Enums/GoodsReturnStatus.php` (`pending`, `approved`, `rejected`), `app/Enums/GoodsReturnCondition.php` (`good`, `damaged`), dan penambahan `StockMovementType::Return` di `app/Enums/StockMovementType.php`.
- **Model, Hak Akses & Seeder**:
    - `app/Models/GoodsReturn.php`, `app/Models/GoodsReturnItem.php`, dan relasi `returns()` di `app/Models/GoodsIssue.php`.
    - `database/seeders/RolePermissionSeeder.php` & `docs/hak-akses.md`: Menambahkan permission `transactions.approve` khusus role `admin` dan `developer`.
    - `database/seeders/TransactionSeeder.php`: Menambahkan contoh data pengajuan Barang Kembali berstatus `pending`.
- **Backend Controller, Validasi & Route**:
    - `app/Http/Requests/Transactions/StoreGoodsReturnRequest.php` & `RejectGoodsReturnRequest.php`.
    - `app/Http/Controllers/Transactions/GoodsReturnController.php`: Daftar pengajuan, form pengajuan berbasis dokumen Barang Keluar dengan validasi kuota sisa (mengakomodasi pemisahan kondisi baik & rusak untuk item yang sama), persetujuan atomik (`DB::transaction` + `lockForUpdate` — hanya item kondisi `good` yang menambah stok dan mencatat `StockMovementType::Return`), penolakan dengan alasan wajib (melepas kuota kembali), dan hapus pengajuan `pending`.
    - `routes/transactions.php`, `app/Http/Controllers/Transactions/StockMovementController.php`, dan `app/Http/Controllers/Transactions/GoodsIssueController.php`.
- **Frontend UI**:
    - `resources/js/types/transactions.ts`: Tipe data `GoodsReturn*` dan `ReturnableIssue*`.
    - `resources/js/components/transactions/transaction-tabs.tsx` & `resources/js/components/app-sidebar.tsx`: Menambahkan tab ke-3 **Barang Kembali** di halaman Barang masuk / keluar.
    - `resources/js/pages/transactions/returns/{index,create,show}.tsx`: Daftar pengajuan, form input model keranjang 2 kolom (pilih dokumen Barang Keluar → klik `+ Baik` / `+ Rusak`), dan halaman detail dengan panel persetujuan/penolakan khusus Admin.
    - `resources/js/pages/transactions/issues/show.tsx` & `resources/js/pages/transactions/movements/index.tsx`: Tombol pintasan **Ajukan Barang Kembali** & daftar retur terkait di detail Barang Keluar, serta tautan referensi retur di Kartu Stok.
- **Pengujian**:
    - `tests/Feature/GoodsReturnTest.php`: Feature test Pest untuk pengajuan, otorisasi staff/pimpinan/admin, persetujuan item baik vs rusak, penolakan + pelepasan kuota, dan validasi batas sisa qty.

## Dampak

- Tim perlu menjalankan migrasi dan seeder permission terbaru di lokal:
    - `php artisan migrate`
    - `php artisan db:seed --class=RolePermissionSeeder`
- Role `staff`/`gudang` dapat mengajukan Barang Kembali, tetapi tombol **Setujui** / **Tolak** dan endpoint-nya hanya dapat diakses oleh `admin` dan `developer`.

## Pengujian

- `vendor/bin/pint --dirty --format agent`
- `vendor/bin/phpstan analyse --no-progress`
- `npx vp fmt --write` & `npx vp lint`
- `npm run build` (`vp build`)
- Catatan: Eksekusi `php artisan test` di lingkungan sandbox tidak dapat dijalankan karena ekstensi `pdo_sqlite` tidak aktif di PHP lokal; jalankan `php artisan test --compact --filter=GoodsReturnTest` setelah `pdo_sqlite` aktif atau menggunakan DB testing MySQL.
