# Fase 3: Dashboard Real-Time & Notifikasi Stok Kritis / Persetujuan

- **Tanggal:** 2026-12-21
- **Penulis:** Tim / AI Assistant
- **Jenis:** fitur

## Latar Belakang

- Halaman Dashboard (`Ringkasan`) sebelumnya masih menggunakan data dummy statis (`INITIAL_ITEMS`) dan belum terlindungi middleware `dashboard.view`.
- Lonceng notifikasi pada header (`app-sidebar-header.tsx`) belum terhubung ke data database dan memiliki bug indikator titik oranye yang tetap menyala saat notifikasi kosong.

## Perubahan

- **Backend Dashboard & Route**:
    - `app/Http/Controllers/DashboardController.php`: Mengimplementasikan controller single-action dengan query agregat KPI real (SKU aktif, nilai persediaan dari `stock_qty * avg_cost`, stok habis/menipis, aktivitas masuk/keluar bulan berjalan, jumlah retur pending), tabel monitoring stok _server-side_ (pencarian, filter kategori, filter status stok `critical`/`out`/`low`/`normal`, sort prioritas kritis di atas, paginasi), 8 mutasi stok terbaru, dan hingga 5 pengajuan Barang Kembali berstatus `pending`.
    - `routes/web.php`: Menghubungkan route `dashboard` ke `DashboardController` dengan middleware `role_or_permission:developer|admin|dashboard.view`.
- **Notifikasi Header Real-Time**:
    - `app/Http/Middleware/HandleInertiaRequests.php`: Menambahkan shared prop lazy `headerNotifications` berisi peringatan stok habis/menipis (untuk user dengan izin barang/transaksi) serta antrean persetujuan Barang Kembali (khusus `developer`/`admin`/`transactions.approve`) beserta penghitung `unreadCount` yang akurat.
    - `resources/js/types/ui.ts` & `resources/js/types/global.d.ts`: Menambahkan tipe `HeaderNotificationCategory` dan `HeaderNotificationsPayload`.
    - `resources/js/components/app-sidebar-header.tsx`: Mengambil `headerNotifications` dari shared props Inertia, memperbaiki bug `showUnreadDot` agar hanya tampil ketika `unreadCount > 0`, membedakan warna indikator kategori, dan menambahkan tautan cepat di footer popover notifikasi.
- **Halaman Dashboard Real**:
    - `resources/js/pages/dashboard.tsx`: Menghapus seluruh data dummy, menampilkan 4 KPI real, panel antrean persetujuan Barang Kembali (jika ada), tabel monitoring stok _server-side_ dengan aksi cepat via Wayfinder & `usePermission()`, serta tabel 8 mutasi stok terbaru.
- **Pengujian & Dokumentasi**:
    - `tests/Feature/DashboardTest.php`: Menambahkan test otorisasi (`403` tanpa izin), akurasi KPI & urutan prioritas stok kritis, filter `stock_status`, serta isolasi notifikasi persetujuan Barang Kembali.
    - `docs/hak-akses.md`: Menambahkan pemetaan route `dashboard`.

## Dampak

- Tidak ada migrasi database baru.
- User tanpa role/permission `dashboard.view` kini akan menerima `403 Forbidden` saat mengakses `/dashboard` (semua role bawaan di `RolePermissionSeeder` sudah memiliki `dashboard.view`).

## Pengujian

- `php vendor/bin/pint --dirty --format agent`
- `php vendor/bin/phpstan analyse --no-progress`
- `npx vp fmt --write` & `npx vp lint`
- `npx tsc --noEmit` & `npm run build`
- `php artisan route:list --path=dashboard`
