# Global Aviation E-Crew – Crew Room
## SkyOps Solution Master Application V1.0
Excellence Beyond Horizons · Simplifying Operations. Elevating Aviation.

Paket ini merupakan adaptasi terpisah dari HTML E-Crew milik Capt. Ramdan.
Project konfigurasi awal: `e-project-aviation`. Identitas default: Global Aviation,
tema hitam–gold. Ikon GA adalah placeholder desain baru, bukan logo resmi.
Tidak ada data Transwisata maupun password admin lama yang dimigrasikan.

## Isi paket
- index.html — antarmuka login, registrasi, dashboard, menu/submenu, pengguna, posisi, Super Admin.
- config.js — konfigurasi project & identitas awal; ganti untuk salinan perusahaan baru.
- manifest.webmanifest, sw.js, icon-192.png, icon-512.png — PWA.
- firestore.rules — referensi keamanan koleksi portal (jangan menimpa rules project bersama).
- superadmin-profile.example.json — contoh field untuk inisialisasi akun Super Admin.

## 1. Persiapan project Global Aviation
1. Buka https://console.firebase.google.com/project/e-project-aviation/overview .
2. Di Authentication > Sign-in method, pastikan Email/Password telah aktif.
3. Di Authentication > Settings > Authorized domains, tambahkan domain hosting E-Crew (mis. `newglobalaviation2026.github.io` hanya jika itulah domain yang dipilih).
4. Pastikan Cloud Firestore sudah tersedia.
5. **Penting: project dipakai beberapa aplikasi.** Backup rules aktif, lalu gabungkan fungsi `crew...` dan tiga blok match dari file firestore.rules ke dalam blok `match /databases/{database}/documents` yang sudah ada. Jangan mengganti rules seluruh project. Aturan wildcard lama yang mengizinkan akses luas termasuk ke tiga koleksi ini harus disesuaikan; rules yang cocok bersifat OR, sehingga aturan luas dapat mengalahkan pembatasan. Uji rules gabungan di simulator/emulator sebelum publish. Untuk project BARU yang hanya menjalankan portal ini, berkas firestore.rules lengkap boleh digunakan sebagai rules awal.
6. Koleksi portal baru: `skyopsCrewProfiles`, `skyopsCrewMenus`, `skyopsCrewSettings`. Koleksi aplikasi lain tidak digunakan oleh kode ini.

## 2. Membuat Super Admin pertama (satu kali)
1. Di Authentication > Users > Add user, buat akun internal khusus dengan identifier `superadmin@crew-room.e-project-aviation.invalid` dan password pilihan pemilik. Untuk project baru, ganti segmen `e-project-aviation` dengan project ID yang tertera di config.js. Jangan gunakan identifier ini untuk registrasi publik.
2. Salin UID akun dari Authentication.
3. Di Firestore Database, buat collection `skyopsCrewProfiles`, document ID = UID tersebut. Jika akun sebelumnya sudah membuka portal dan memiliki profil Pending, edit dokumen yang sama.
4. Isi field sesuai superadmin-profile.example.json (email harus sama dengan Authentication; active adalah boolean true; role adalah string superadmin). Isi nama dan posisi sesuai kebutuhan.
5. Login di portal dengan username `superadmin` dan password tadi. Tombol Settings muncul untuk role superadmin. Akun internal .invalid tidak memiliki inbox; pemulihan dilakukan oleh pemilik project melalui Firebase Console/admin backend, bukan reset email.
Tidak ada password default, tidak ada password di Firestore, dan role superadmin hanya dibuat lewat Console/administrator backend tepercaya.

## 3. Hosting / instalasi
Upload SEMUA isi paket ke satu direktori GitHub Pages atau hosting HTTPS lainnya.
Jangan upload index.html saja. Gunakan HTTPS (localhost diperbolehkan untuk pengembangan).
Jika repo menggunakan GitHub Pages: Settings > Pages > Deploy from a branch > branch utama > root, lalu buka URL yang ditampilkan GitHub.
Jangan membuka menggunakan file:// karena modul JS dan PWA membutuhkan web server.
Aplikasi memerlukan internet untuk login dan data. Tidak menyimpan data operasional untuk penggunaan offline.
Browser yang mendukung PWA dapat menawarkan instalasi native; tombol Install muncul untuk Admin/Super Admin bila event instalasi tersedia. Menu instalasi bawaan browser tetap berada di luar kontrol role aplikasi. Nama/ikon PWA mengikuti branding melalui manifest dan service worker; aplikasi yang sudah diinstal mungkin memerlukan pembaruan manifest atau instal ulang, tergantung browser dan OS.
Di iOS, gunakan instalasi dari menu Share jika didukung.

## 4. Hak akses & penggunaan
- Super Admin: pengelolaan branding, tema, logo, ikon PWA, daftar rank, posisi, menu, dan user; dapat membuat/mengelola admin.
- Admin: kelola posisi, menu, user biasa dan approval/disable; tidak boleh mengubah branding atau role Admin/Super Admin.
- User: akses menu berdasarkan posisi yang diotorisasi, setelah admin mengaktifkan akun.
- Register membuat akun Authentication dan profil portal berstatus Pending.
- Akun Authentication yang sudah dipakai aplikasi lain dapat login memakai email/password yang sama; profil portal baru otomatis Pending jika belum ada.
- Approve: Users > Edit > tentukan posisi yang sah > Approved / Active > Update.
- Disable menonaktifkan akses portal saja, bukan menghapus Authentication agar akses aplikasi lain tidak terganggu.
- Add User membuat akun baru melalui sesi Authentication terpisah; bila akun sudah terdaftar di Authentication, minta orangnya login terlebih dahulu agar profil Pending muncul.
- Forgot Password mengirim tautan reset ke email. Tidak ada reset langsung dari database.
- Akses menu/submenu ditentukan per item; atur posisi untuk setiap submenu yang bersifat terbatas. Jangan mengandalkan menu induk tersembunyi untuk melindungi link. Semua aplikasi tujuan wajib menerapkan autentikasi dan otorisasi sendiri. Portal tidak memberikan SSO lintas domain secara otomatis.

## 5. Menjadi master untuk perusahaan lain
1. Salin seluruh folder ke deployment baru; jangan mengubah deployment Global Aviation.
2. Buat project Firebase baru milik perusahaan pelanggan, atur Authentication & Firestore, dan ganti semua nilai firebaseConfig di config.js dengan konfigurasi project baru.
3. Ganti defaultBrand di config.js sesuai perusahaan baru (opsional jika akan diedit via Super Admin).
4. Untuk branding sebelum login/instal awal, sesuaikan title/default label pada index.html, manifest.webmanifest, dan dua icon PNG fallback. Setelah sinkronisasi, branding disimpan dan diload otomatis dari Firestore.
5. Gunakan rules khusus portal pada project baru. Buat akun Super Admin baru sebagaimana langkah 2.
6. Di Settings, ubah company name, application title, subtitle, tagline, warna, logo, nama PWA, ikon PWA, rank. Export branding template menghasilkan JSON identitas (bukan akun/password/menu). Import JSON pada salinan lain dan Save untuk menerapkannya.
7. Tambahkan posisi dan menu sesuai perusahaan baru. Jangan menyalin data pengguna atau data operasional pelanggan tanpa izin.
Arsitektur master ini adalah template **satu deployment per perusahaan**. Bukan multi-tenant SaaS yang menggabungkan semua perusahaan dalam satu database.
Jangan menaruh service account key atau password ke config.js.

## 6. Validasi sebelum go-live
- Syntax JS: diperiksa dengan Node.js. Referensi ID DOM diperiksa dan tidak ada ID duplikat/missing statis.
- Uji integrasi online dan rules belum dijalankan: lingkungan kerja tidak memiliki browser lokal yang berfungsi dan belum tersambung ke layanan Firebase project.
- Uji dengan tiga akun berbeda: Super Admin, Admin, User; pastikan akun Pending diblokir, user tidak dapat membaca menu yang tidak diotorisasi, user tidak dapat menulis profil/branding, Admin tidak dapat mengubah role admin/superadmin, reset password dikirim, dan menu di perangkat berbeda sinkron. Uji menginstal PWA pada desktop dan HP.
- Periksa aturan akses untuk ketiga koleksi portal beserta rules milik aplikasi lain sebelum mempublikasikan rules gabungan.
- Global Aviation Crew Room: source telah diunggah dan rules portal telah digabungkan dengan rules project pada 11 Desember 2026. Uji akun Super Admin dan hak akses masih diperlukan.

Referensi dokumentasi:
- https://firebase.google.com/docs/auth/web/password-auth
- https://firebase.google.com/docs/firestore/security/rules-query
