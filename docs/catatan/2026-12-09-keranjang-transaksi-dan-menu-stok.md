# Model Keranjang Transaksi & Menu Terpisah Stok/Stock Opname

- **Tanggal:** 2026-12-09
- **Penulis:** Tim / AI Assistant
- **Jenis:** perbaikan

## Latar Belakang

- Input transaksi Barang Masuk dan Barang Keluar sebelumnya menggunakan pola tambah baris manual (`+ Tambah Baris`) dengan jarak antar komponen yang terlalu renggang sehingga kurang praktis saat mencatat banyak barang sekaligus.
- Tab **Kartu Stok** dan **Stock Opname** sebelumnya digabung di dalam halaman **Barang masuk / keluar**, padahal lebih intuitif jika memiliki menu navigasi tersendiri di sidebar.

## Perubahan

- `resources/js/components/app-sidebar.tsx`: Menambahkan menu **Stok** (mengarah ke mutasi/kartu stok) dan **Stock opname** sebagai item tersendiri di grup **WORKSPACE**, serta menyempitkan active state menu **Barang masuk / keluar** hanya untuk rute `receipts` dan `issues`.
- `resources/js/components/transactions/transaction-tabs.tsx`: Menyederhanakan tab transaksi menjadi **Barang Masuk** dan **Barang Keluar** saja.
- `resources/js/pages/transactions/movements/index.tsx`: Menghapus `TransactionTabs`, memperbarui judul halaman menjadi **Stok & Kartu Mutasi** dan breadcrumb menjadi **Stok**.
- `resources/js/pages/transactions/opnames/index.tsx` & `resources/js/pages/transactions/opnames/show.tsx`: Menghapus `TransactionTabs` karena sudah menjadi menu tersendiri.
- `resources/js/pages/transactions/receipts/create.tsx`: Mengubah form Barang Masuk menjadi tata letak keranjang 2 kolom yang padat (`Cari & Tambah Barang` langsung masuk keranjang atau menambah qty jika barang sudah ada, kontrol `-/qty/+`, pilihan satuan konversi, input harga Rupiah, subtotal, tombol kosongkan, serta panel kanan sticky untuk info dokumen & ringkasan).
- `resources/js/pages/transactions/issues/create.tsx`: Mengubah form Barang Keluar menjadi tata letak keranjang 2 kolom yang padat dengan validasi kecukupan stok langsung per baris dan penonaktifan tombol simpan jika ada kekurangan stok.

## Dampak

- Tidak ada perubahan skema database, route backend, maupun hak akses (`transactions.view` / `transactions.manage` tetap berlaku).
- Pengguna cukup mencari barang di kotak pencarian (ketik minimal 1 huruf) dan memilih hasil untuk memasukkannya langsung ke keranjang transaksi.

## Pengujian

- Format kode dengan `npx vp fmt --write`.
- Pemeriksaan lint frontend dengan `npx vp lint` (0 warning, 0 error).
- Build produksi frontend dengan `npm run build` (`vp build`) berhasil tanpa error.

## Tindak Lanjut

- Melanjutkan implementasi **Fase 3** (Dashboard real-time & notifikasi stok menipis/habis).
