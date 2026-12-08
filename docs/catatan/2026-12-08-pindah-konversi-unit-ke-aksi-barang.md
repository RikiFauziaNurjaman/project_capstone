# Pemindahan Pengaturan Konversi Unit ke Menu Aksi Tabel Barang

- **Tanggal:** 2026-12-08
- **Penulis:** AI assistant
- **Jenis:** perbaikan

## Latar Belakang

Pengaturan konversi satuan sebelumnya berada di dalam form tambah/ubah Barang, sementara tabel Barang masih menampilkan kolom Stok (yang nantinya akan dipisah ke menu stok tersendiri) dan kolom aksi belum memiliki judul header **Aksi**.

## Perubahan

- `app/Http/Requests/Master/UpdateItemConversionsRequest.php`, `routes/master.php`, & `app/Http/Controllers/Master/ItemController.php`:
    - Menambahkan endpoint `PUT /master/items/{item}/conversions` (`master.items.conversions.update`) dengan middleware `role_or_permission:developer|admin|master.items.manage`.
    - Memastikan `ItemController::update()` tidak menghapus konversi yang sudah ada ketika field `conversions` tidak dikirim dari form edit Barang (hanya membersihkan konversi yang kebetulan sama dengan satuan dasar baru).
- `resources/js/components/master/item-form.tsx`, `resources/js/pages/master/items/{create,edit}.tsx`: menghapus bagian Konversi Satuan dari form tambah/ubah Barang sehingga form lebih ringkas.
- `resources/js/pages/master/items/index.tsx`:
    - Menghilangkan kolom **Stok** dan menggantinya dengan kolom **Satuan & Konversi** serta status **Aktif/Nonaktif**.
    - Menambahkan header teks **Aksi** pada kolom aksi.
    - Menambahkan opsi **Konversi unit** pada dropdown aksi baris yang membuka modal pengaturan konversi unit khusus barang tersebut (dengan `SearchableSelect` langsung tampil dan pratinjau rasio).
- `tests/Feature/MasterDataTest.php` & `docs/hak-akses.md`: menambahkan skenario pengujian dan memperbarui pemetaan route.

## Dampak

- Tidak ada perubahan skema database.
- Konversi unit barang sekarang dikelola langsung dari tabel **Barang → Aksi → Konversi unit**.

## Pengujian

- `php vendor/bin/pint --dirty --format agent`: lolos.
- `php vendor/bin/phpstan analyse --no-progress`: lolos (**0 error**).
- `npx.cmd vp lint`: lolos (**0 warning, 0 error**).
- `npm.cmd run build` (`vp build`): lolos.
