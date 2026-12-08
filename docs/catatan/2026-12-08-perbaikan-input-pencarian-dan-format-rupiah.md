# Perbaikan Form Pencarian Data Master & Format Input Rupiah

- **Tanggal:** 2026-12-08
- **Penulis:** AI assistant
- **Jenis:** perbaikan

## Latar Belakang

Pemilihan data master (Barang, Supplier, Kategori, Satuan) di dalam form sebelumnya menggunakan dropdown biasa (`Select`) tanpa pencarian, sehingga kurang praktis saat data semakin banyak. Selain itu, input harga/HPP masih memakai input angka polos tanpa format pemisah ribuan Rupiah saat diketik.

## Perubahan

- `resources/js/lib/format.ts`: menambahkan helper `formatRupiahInput` dan `parseRupiahInput` untuk memformat angka ke format Rupiah Indonesia (`425.000`) saat diketik sambil tetap mengirim nilai numerik bersih ke backend.
- `resources/js/components/common/searchable-select.tsx` & `resources/js/components/common/index.ts`: komponen combobox pencarian `SearchableSelect` dengan suggestion yang muncul setelah minimal 1 karakter diketik (`minQueryLength = 1`), navigasi keyboard (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`), dan tombol hapus pilihan.
- `routes/users.php`: menambahkan constraint `->whereNumber('role')` agar tipe Wayfinder untuk route role selalu konsisten `number`.
- `resources/js/components/common/currency-input.tsx` & `resources/js/components/common/index.ts`: komponen input harga `CurrencyInput` dengan awalan `Rp`, pemformatan ribuan otomatis saat mengetik, dan pratinjau hasil format Rupiah.
- `resources/js/pages/master/items/index.tsx`: mengganti dropdown Kategori, Satuan Dasar, dan Satuan Konversi menjadi `SearchableSelect`, serta mengganti input HPP Rata-rata menjadi `CurrencyInput`.
- `resources/js/pages/master/categories/index.tsx`: mengganti dropdown Kategori Induk menjadi `SearchableSelect`.
- `resources/js/pages/transactions/receipts/index.tsx`: mengganti dropdown Supplier & Barang menjadi `SearchableSelect`, serta input Harga/Satuan menjadi `CurrencyInput`.
- `resources/js/pages/transactions/issues/index.tsx` & `resources/js/pages/transactions/opnames/{index,show}.tsx`: mengganti dropdown Barang menjadi `SearchableSelect`.

## Dampak

- Tidak ada perubahan skema database maupun kontrak API backend; payload yang dikirim ke server tetap berupa ID dan angka numerik standar.

## Pengujian

- `npx.cmd vp fmt --write` pada seluruh file yang diubah: lolos.
- `npm.cmd run types:check` (`tsc --noEmit`): lolos (0 error).
- `npx.cmd vp lint`: lolos (0 warning/error).
- `npm.cmd run build` (`vp build`): lolos.
