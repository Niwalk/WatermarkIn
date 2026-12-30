# WatermarkIn — KTP Watermark Generator

MVP React + Vite + TypeScript dengan satu codebase untuk:

- **Web**: browser desktop dan Android.
- **Installable Web App (PWA)**: dapat ditambahkan ke layar utama Android dari browser yang mendukung instalasi PWA.
- **Windows Desktop**: Electron + NSIS installer.

Gambar KTP diproses lokal dengan `createImageBitmap` dan HTML Canvas API. Tidak ada backend, endpoint upload, database, akun, analytics, atau penyimpanan foto KTP.

## Fitur MVP

- Pilih gambar dari galeri/file di perangkat.
- Tombol khusus **Ambil foto** menggunakan kamera belakang pada browser/perangkat yang mendukung atribut HTML `capture`.
- Format input JPG, PNG, atau WebP (maksimal 25 MB).
- Masukkan tujuan, penerima (opsional), tanggal, dan catatan (opsional).
- Tema UI biru navy dan layout responsif untuk HP, tablet, dan desktop.
- Watermark diagonal berulang dengan kontrol transparansi, warna custom, preset warna, dan ukuran font 12–64 px.
- Preview langsung dan ekspor PNG/JPG.
- Reset sesi untuk melepas gambar dari state aplikasi dan menutup `ImageBitmap`.
- PWA precache untuk app shell saja; service worker tidak melakukan runtime caching terhadap gambar/dokumen pengguna.
- Electron membatasi navigasi dan tidak mengekspos API Node.js ke halaman.

## Prasyarat

- Node.js 20.19+ atau 22.12+.
- npm atau pnpm.
- Windows diperlukan untuk membuat installer Windows.

## Instalasi dependencies

Dengan pnpm:

```bash
pnpm install
```

Dengan npm:

```bash
npm install
```

## Jalankan sebagai web app (desktop / Android browser)

```bash
pnpm run dev
```

Buka alamat lokal yang ditampilkan Vite. Untuk akses dari HP Android saat development, pastikan PC dan HP berada di jaringan yang sama, lalu jalankan Vite dengan host LAN (contoh: `pnpm exec vite --host 0.0.0.0`). Buka alamat IP lokal PC dari Chrome Android. Akses LAN HTTP hanya untuk pengujian; service worker/PWA install memerlukan secure context seperti HTTPS (atau localhost).

Untuk build web production:

```bash
pnpm run build
```

Output statis berada di `dist/`. Deploy seluruh isi `dist/` ke static hosting yang menggunakan HTTPS, misalnya GitHub Pages, Netlify, Cloudflare Pages, atau hosting HTTPS lain. Pastikan file `sw.js`, `manifest.webmanifest`, dan folder `icons/` ikut terunggah.

### Instal di Android

1. Deploy `dist/` ke hosting HTTPS.
2. Buka alamat HTTPS tersebut menggunakan Chrome di Android.
3. Buka menu Chrome (⋮), lalu pilih **Install app** atau **Add to Home screen** (label dapat berbeda menurut versi/browser).
4. Jalankan WatermarkIn dari ikon layar utama.
5. Gunakan **Pilih dari galeri** untuk mengambil gambar yang sudah ada atau **Ambil foto** jika browser/perangkat mendukung kamera melalui file input `capture`.

PWA berjalan sebagai aplikasi web terpasang dan dapat membuka app shell saat offline setelah kunjungan/install pertama berhasil. Tidak ada APK native atau listing Play Store yang disertakan. Bila membutuhkan APK native, project dapat dibungkus kemudian menggunakan Capacitor atau Trusted Web Activity.

## Jalankan sebagai Windows Desktop

Mode development:

```bash
pnpm run desktop:dev
```

Buat installer:

```bash
pnpm run dist
```

Installer berada di `release/`, dengan nama seperti `WatermarkIn-Setup-1.0.2.exe`.

## Struktur folder

```text
WatermarkIn/
├── electron/
│   └── main.cjs
├── public/
│   ├── icons/
│   │   ├── icon-192.png
│   │   └── icon-512.png
│   └── manifest.webmanifest
├── src/
│   ├── lib/
│   │   └── image.ts
│   ├── App.tsx
│   ├── main.tsx
│   ├── styles.css
│   └── vite-env.d.ts
├── .gitignore
├── index.html
├── package.json
├── README.md
├── SECURITY.md
├── tsconfig.json
└── vite.config.ts
```

## PWA caching dan privasi

- Service worker hanya melakukan precache terhadap `index.html`, manifest, ikon aplikasi, dan file JavaScript/CSS yang dihasilkan build.
- Service worker hanya menjawab request GET yang URL-nya cocok persis dengan daftar app shell yang sudah diprecache.
- File gambar yang dipilih pengguna dibaca sebagai `File` lokal dan didekode ke `ImageBitmap`. Gambar tidak ditambahkan ke Cache Storage, localStorage, IndexedDB, atau backend.
- Blob hasil ekspor dibuat lokal dan tidak dikirim ke server.
- Pada versi PWA, server hosting tetap mengirim app shell ke browser. Gambar KTP yang dipilih tidak dikirim kembali oleh aplikasi.
- PWA diaktifkan hanya pada build production yang diakses melalui HTTPS. Mode Electron `file://` tidak mendaftarkan service worker.

## Catatan kamera Android

Tombol **Ambil foto** menggunakan `<input type="file" accept="image/*" capture="environment">`. Atribut `capture` merupakan petunjuk bagi browser/perangkat; dukungannya bervariasi. Bila tidak didukung, gunakan tombol **Pilih dari galeri**.

## Batasan keamanan

- Watermark bukan enkripsi atau jaminan anti-pemalsuan. Watermark dapat dipotong, dihapus, atau dimanipulasi.
- Jangan mengirim KTP jika tidak diperlukan; verifikasi kewenangan penerima.
- Isi watermark dengan tujuan dan penerima yang spesifik. Hindari menambahkan NIK ke watermark.
- Reset melepas referensi gambar dari aplikasi, tetapi bukan jaminan penghapusan forensik semua salinan memori sistem operasi.
- Ekspor Canvas membuat file gambar baru dan tidak menyalin metadata EXIF sumber pada browser umum; tetap periksa hasil sebelum dibagikan.
- MVP memproses satu sisi dokumen per sesi.

## Checklist pengujian Android

- [ ] Buka PWA menggunakan Chrome Android melalui HTTPS.
- [ ] Install melalui menu Chrome dan buka dari ikon Home Screen.
- [ ] Pilih JPG/PNG/WebP dari galeri atau file manager.
- [ ] Uji tombol Ambil foto pada beberapa perangkat/browser; fallback ke galeri jika `capture` tidak didukung.
- [ ] Pastikan form, slider, color picker, dan tombol nyaman digunakan dengan sentuhan.
- [ ] Uji preview pada portrait dan landscape.
- [ ] Ekspor PNG dan JPG, lalu buka hasil dari folder Downloads.
- [ ] Aktifkan mode airplane setelah app shell ter-cache dan pastikan app shell masih terbuka.
- [ ] Periksa Network/Cache Storage: gambar KTP tidak boleh muncul sebagai request atau cache entry.

## Rilis

Versi 1.0.2 menambahkan PWA Android, manifest, ikon aplikasi, app-shell-only service worker, dukungan input kamera belakang, dan penyempurnaan touch/mobile layout.
