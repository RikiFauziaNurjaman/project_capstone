# Dokumentasi Proyek

Folder ini berisi catatan proyek agar semua anggota tim (dan AI assistant) tahu **apa yang berubah, kenapa, dan dampaknya**.

## Struktur

```
docs/
├── README.md        # file ini: aturan & template catatan
├── hak-akses.md     # daftar role & permission yang berlaku
└── catatan/         # satu file per perubahan (fitur, perbaikan, refactor)
    └── YYYY-MM-DD-judul-singkat.md
```

## Aturan Catatan

- **Setiap** fitur baru, perbaikan bug, perubahan database, atau perubahan hak akses **wajib** disertai satu file catatan di `docs/catatan/`.
- Nama file: `YYYY-MM-DD-judul-singkat.md` (kebab-case), contoh `2026-12-08-otorisasi-master-data.md`.
- Satu file per perubahan supaya tidak konflik saat merge dengan teman.
- Catatan ikut di-commit dalam commit/PR yang sama dengan perubahan kodenya.
- Jika perubahan memengaruhi role/permission, perbarui juga `docs/hak-akses.md`.
- Tulis singkat dan to the point dalam Bahasa Indonesia. Jangan menyalin isi kode, cukup tunjuk file-nya.

## Template

```markdown
# Judul Perubahan

- **Tanggal:** YYYY-MM-DD
- **Penulis:** nama
- **Jenis:** fitur | perbaikan | keamanan | refactor | database

## Latar Belakang
Masalah atau kebutuhan apa yang diselesaikan.

## Perubahan
- File/area yang diubah dan apa yang dilakukan.

## Dampak
- Hal yang perlu diketahui tim (perlu migrate/seed ulang, perubahan perilaku, dsb).

## Pengujian
- Test yang ditambah/dijalankan.

## Tindak Lanjut (opsional)
- Pekerjaan yang belum selesai atau ide perbaikan berikutnya.
```
