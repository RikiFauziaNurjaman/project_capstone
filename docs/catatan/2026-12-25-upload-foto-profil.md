# Upload dan Ganti Foto Profil

- **Tanggal:** 2026-12-25
- **Penulis:** Tim proyek
- **Jenis:** fitur

## Latar Belakang
Pengguna belum dapat menambahkan atau mengganti foto profilnya.

## Perubahan
- Menambahkan penyimpanan foto profil pada model dan endpoint pengaturan profil.
- Menambahkan formulir upload foto di halaman profil.
- Menambahkan validasi format gambar dan batas ukuran 2 MB.

## Dampak
- Jalankan migrasi database dan pastikan symbolic link `public/storage` tersedia.
- Foto profil disimpan pada disk `public` di direktori `avatars`.

## Pengujian
- Menambahkan pengujian upload dan penggantian foto, validasi file, dan akses pengguna tamu.
- Jalankan `php artisan test --compact tests/Feature/Settings/ProfileUpdateTest.php`.

## Tindak Lanjut (opsional)
- Tidak ada.
