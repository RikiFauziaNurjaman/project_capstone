# Fase 2: Modul Transaksi Inventori Inti

- **Tanggal:** 2026-12-08
- **Penulis:** AI assistant
- **Jenis:** fitur

## Latar Belakang

Tabel dan model untuk transaksi inventori (`goods_receipts`, `goods_issues`, `stock_movements`, `stock_opnames`) sudah tersedia sejak awal proyek, namun belum memiliki route, controller, validasi, antarmuka, maupun pengujian.

## Perubahan

- `routes/transactions.php` & `routes/web.php`: mendaftarkan route Barang Masuk (`transactions.receipts.*`), Barang Keluar (`transactions.issues.*`), Kartu Stok (`transactions.movements.index`), dan Stock Opname (`transactions.opnames.*`) dengan middleware Spatie `role_or_permission` (`transactions.view` / `transactions.manage`).
- `app/Http/Requests/Transactions/{StoreGoodsReceiptRequest,StoreGoodsIssueRequest,StoreStockOpnameRequest,UpdateStockOpnameRequest}.php`: validasi transaksi dengan pesan Bahasa Indonesia.
- `app/Http/Controllers/Transactions/{GoodsReceiptController,GoodsIssueController,StockMovementController,StockOpnameController}.php`:
    - Nomor dokumen otomatis (`GR-YYYYMM-XXXX`, `GI-YYYYMM-XXXX`, `SO-YYYYMM-XXXX`) dengan `lockForUpdate()`.
    - Dukungan satuan dasar & satuan konversi pada Barang Masuk dan Barang Keluar.
    - Perhitungan otomatis _moving weighted average cost_ (`avg_cost`) saat Barang Masuk.
    - Validasi kecukupan stok atomik pada Barang Keluar untuk mencegah stok negatif.
    - Alur Stock Opname (`draft` → `completed` / `cancelled`) dengan pencatatan mutasi `adjustment` hanya untuk barang berselisih saat finalisasi.
- `app/Http/Controllers/Master/ItemController.php` & `resources/js/pages/master/items/index.tsx`: pencatatan mutasi `initial` saat tambah barang dengan stok awal > 0, penguncian edit `stock_qty` & `avg_cost` jika barang sudah memiliki transaksi, serta tautan ke Riwayat Mutasi Stok per barang.
- `resources/js/components/app-sidebar.tsx` & `resources/js/components/transactions/transaction-tabs.tsx`: mengaktifkan menu `Barang masuk / keluar` dan navigasi tab transaksi.
- `resources/js/lib/format.ts`, `resources/js/types/transactions.ts`, & `resources/js/pages/transactions/{receipts,issues,movements,opnames}/*.tsx`: halaman daftar, modal input multi-baris, detail + cetak bukti, serta kartu stok.
- `database/seeders/TransactionSeeder.php` & `database/seeders/DatabaseSeeder.php`: data contoh transaksi untuk demo.
- `tests/Feature/TransactionTest.php`: feature test Pest mencakup otorisasi, konversi satuan, HPP rata-rata, validasi stok tidak cukup, serta alur Stock Opname.
- `docs/hak-akses.md`: pembaruan pemetaan middleware route transaksi.

## Dampak

- Jalankan `php artisan db:seed --class=TransactionSeeder` jika ingin mengisi contoh data transaksi pada database lokal yang sudah ter-seed sebelumnya.
- Barang yang sudah memiliki transaksi tidak dapat diubah `stock_qty` / `avg_cost`-nya secara langsung dari form Master Barang; perubahan stok dilakukan lewat modul transaksi.

## Pengujian

- `php artisan route:list --path=transactions`: seluruh 14 route terdaftar dengan middleware `role_or_permission` yang sesuai.
- `php vendor/bin/pint --dirty --format agent`: lolos.
- `php vendor/bin/phpstan analyse --no-progress`: lolos (**0 error**).
- `npm.cmd run types:check` (`tsc --noEmit`): lolos (**0 error**).
- `npm.cmd run build` (`vp build`): lolos.
- Pest (`tests/Feature/TransactionTest.php`): menunggu aktivasi ekstensi `pdo_sqlite` di PHP lokal / CI.

## Tindak Lanjut

- Melanjutkan ke **Fase 3**: Dashboard real-time (`DashboardController`) dan notifikasi stok kritis pada header.
