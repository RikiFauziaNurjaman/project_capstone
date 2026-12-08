# Hak Akses (Role & Permission)

Sumber kebenaran: `database/seeders/RolePermissionSeeder.php`. Pengecekan izin dilakukan di backend lewat middleware `role_or_permission` (Spatie Laravel Permission). Role `admin` selalu punya akses penuh.

## Permission

| Permission | Keterangan |
|---|---|
| `dashboard.view` | Melihat dashboard |
| `master.{items,categories,units,suppliers}.view` | Melihat daftar master data |
| `master.{items,categories,units,suppliers}.manage` | Tambah, ubah, hapus master data (otomatis boleh melihat) |
| `transactions.view` / `transactions.manage` | Melihat / mengelola transaksi (Barang Masuk, Barang Keluar, Kartu Stok, Stock Opname) |
| `reports.view` | Laporan (belum dipakai di route) |
| `users.view` / `users.manage` | Melihat / mengelola pengguna |
| `roles.manage` | Mengelola role & hak akses |

## Role Bawaan

| Role | Master data | Pengguna & role |
|---|---|---|
| `admin` | Lihat + kelola | Lihat + kelola |
| `gudang` | Lihat + kelola | Tidak ada akses |
| `pimpinan` | Lihat saja | Tidak ada akses |

## Pemetaan Route

| Route | Middleware |
|---|---|
| `master.*.index` | `role_or_permission:admin\|master.{resource}.view\|master.{resource}.manage` |
| `master.*.store/update/destroy` | `role_or_permission:admin\|master.{resource}.manage` |
| `transactions.{receipts,issues,opnames}.{index,show}`, `transactions.movements.index` | `role_or_permission:admin\|transactions.view\|transactions.manage` |
| `transactions.{receipts,issues,opnames}.store`, `transactions.opnames.{update,finalize,cancel,destroy}` | `role_or_permission:admin\|transactions.manage` |
| `users.index` | `role_or_permission:admin\|users.view\|users.manage` |
| `users.store/update/destroy` | `role_or_permission:admin\|users.manage` |
| `roles.*` | `role_or_permission:admin\|roles.manage` |

User tanpa izin akan mendapat **403 Forbidden**.
