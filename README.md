# koncotani-pwa
KoncoTani (PWA) — Panduan Pasang ke GitHub Pages

Susunan file yang harus berada di satu folder utama (root) repositori GitHub Anda:

koncotani/
├── index.html      (ganti nama dari koncotani_asisten_pertanian_multi_komoditas.html)
├── manifest.json
├── sw.js
├── logo.png        (logo utama di layar awal & header)
├── icon-192.png    (logo ukuran tepat 192 × 192 px, format PNG)
├── icon-512.png    (logo ukuran tepat 512 × 512 px, format PNG)
└── README.md       (opsional)


Catatan Ukuran Ikon: Pastikan icon-192.png benar-benar berukuran 192×192 piksel dan icon-512.png berukuran 512×512 piksel (format PNG persegi) agar Android/Chrome mengizinkan instalasi penuh sebagai aplikasi.

Langkah Deploy di GitHub Pages

Buat akun atau login di GitHub.

Klik New repository → beri nama misalnya koncotani → pilih Public → klik Create repository.

Klik uploading an existing file, lalu unggah semua file di atas (index.html, manifest.json, sw.js, logo.png, icon-192.png, icon-512.png).

Klik Commit changes.

Buka tab Settings → menu Pages (di sisi kiri).

Pada bagian Build and deployment:

Source: Deploy from a branch

Branch: main dan folder / (root)

Klik Save.

Tunggu 1–2 menit lalu refresh halaman Settings → Pages. Link aplikasi akan muncul dalam format:
https://username-anda.github.io/koncotani/

Cara Pasang ke HP Petani

Android (Chrome): Buka link → tekan tombol Pasang pada banner di halaman Beranda (atau menu titik tiga ⋮ → Tambahkan ke layar utama / Instal aplikasi).

iPhone (Safari): Buka link → tekan tombol Bagikan (Share) → pilih Tambahkan ke Layar Utama (Add to Home Screen).

Cara Memperbarui Aplikasi di Kemudian Hari

Edit atau unggah ulang file index.html / logo.png terbaru ke repositori GitHub.

Buka sw.js, lalu naikkan versi CACHE_NAME (misal dari koncotani-static-v1 menjadi koncotani-static-v2) agar HP petani otomatis mengambil versi terbaru.
