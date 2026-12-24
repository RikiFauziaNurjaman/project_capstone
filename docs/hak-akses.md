# Hak Akses (Role & Permission)

Sumber kebenaran: `database/seeders/RolePermissionSeeder.php` dan `database/seeders/AccessUserSeeder.php`. Pengecekan izin dilakukan di backend lewat middleware `role_or_permission` (Spatie Laravel Permission) dan `Gate::before` untuk `developer`. Role `developer` dan `admin` selalu punya akses penuh.

## Permission

| Permission                                         | Keterangan                                                                                            |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `dashboard.view`                                   | Melihat dashboard                                                                                     |
| `master.{items,categories,units,suppliers}.view`   | Melihat daftar master data                                                                            |
| `master.{items,categories,units,suppliers}.manage` | Tambah, ubah, hapus master data (otomatis boleh melihat)                                              |
| `transactions.view` / `transactions.manage`        | Melihat / mengelola transaksi (Barang Masuk, Barang Keluar, Barang Kembali, Kartu Stok, Stock Opname) |
| `transactions.approve`                             | Menyetujui atau menolak pengajuan Barang Kembali (khusus `admin` & `developer`)                       |
| `reports.view`                                     | Laporan (belum dipakai di route)                                                                      |
| `users.view` / `users.manage`                      | Melihat / mengelola pengguna                                                                          |
| `roles.manage`                                     | Mengelola role & hak akses                                                                            |

## Role Bawaan & Akun Seeder (`AccessUserSeeder`)

| Role               | Username    | Password Default | Master Data                         | Transaksi      | Pengguna & Role |
| ------------------ | ----------- | ---------------- | ----------------------------------- | -------------- | --------------- |
| `developer`        | `developer` | `developer123`   | Akses penuh (bypass `Gate::before`) | Akses penuh    | Akses penuh     |
| `admin`            | `admin`     | `admin123`       | Lihat + kelola                      | Lihat + kelola | Lihat + kelola  |
| `staff` (`gudang`) | `staff`     | `staff123`       | Lihat + kelola                      | Lihat + kelola | Tidak ada akses |
| `pimpinan`         | `pimpinan`  | `pimpinan123`    | Lihat saja                          | Lihat saja     | Tidak ada akses |

## Pemetaan Route

| Route                                                                                                                                                             | Middleware                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `dashboard`                                                                                                                                                       | `role_or_permission:developer\|admin\|dashboard.view`                                   |
| `master.*.index`                                                                                                                                                  | `role_or_permission:developer\|admin\|master.{resource}.view\|master.{resource}.manage` |
| `master.*.store/update/destroy`, `master.items.{create,edit,conversions.update}`                                                                                  | `role_or_permission:developer\|admin\|master.{resource}.manage`                         |
| `transactions.{receipts,issues,returns,opnames}.{index,show}`, `transactions.movements.index`                                                                     | `role_or_permission:developer\|admin\|transactions.view\|transactions.manage`           |
| `transactions.{receipts,issues,returns}.create`, `transactions.{receipts,issues,returns,opnames}.store`, `transactions.returns.destroy`, `transactions.opnames.*` | `role_or_permission:developer\|admin\|transactions.manage`                              |
| `transactions.returns.{approve,reject}`                                                                                                                           | `role_or_permission:developer\|admin\|transactions.approve`                             |
| `users.index`                                                                                                                                                     | `role_or_permission:developer\|admin\|users.view\|users.manage`                         |
| `users.store/update/destroy`                                                                                                                                      | `role_or_permission:developer\|admin\|users.manage`                                     |
| `roles.*`                                                                                                                                                         | `role_or_permission:developer\|admin\|roles.manage`                                     |

User tanpa izin akan mendapat **403 Forbidden**.
