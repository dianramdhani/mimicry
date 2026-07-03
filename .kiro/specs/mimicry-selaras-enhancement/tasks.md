# Rencana Implementasi (Tasks) - Mimicry Selaras Enhancement

Dokumen ini berisi daftar langkah kerja (Tasks) secara bertahap dan teratur untuk menyelesaikan implementasi fitur-fitur peningkatan Mimicry.

## Tahap 1: Persiapan & Tipe Data

Langkah awal untuk menambahkan definisi tipe data yang dibutuhkan.

- **Tugas 1.1: Definisikan Tipe Data Baru**
  - Tambahkan interface `IgnoreRegion` dan `OverlayEventData` di dalam file `src/types/index.ts` atau tempat sejenis.
  - _Korelasi Kebutuhan_: Kebutuhan 1 & Kebutuhan 3.

## Tahap 2: Implementasi Ignore Regions (Core)

Menambahkan logika penyaringan area pada core komparasi gambar.

- **Tugas 2.1: Implementasikan Fungsi Masking Piksel**
  - Di `src/core/diff.ts`, buat fungsi pembantu untuk menimpa piksel (set alpha ke 0) pada buffer gambar berdasarkan daftar `IgnoreRegion` sebelum data dilewatkan ke pustaka `pixelmatch`.
  - Tambahkan opsi `ignoreRegions` ke dalam fungsi `computeDiff`.
  - _Korelasi Kebutuhan_: Kebutuhan 3.

- **Tugas 2.2: Dukung Konfigurasi Ignore Regions**
  - Sesuaikan `src/core/compare.ts` agar dapat membaca ignore regions dari file konfigurasi `./.mimicry/ignore-regions/<story-id>.json` jika ada, dan menyalurkannya ke `computeDiff`.
  - _Korelasi Kebutuhan_: Kebutuhan 3.

## Tahap 3: Implementasi Story Decorators (Overlay Preview)

Memungkinkan visualisasi bertumpuk di atas Storybook Canvas.

- **Tugas 3.1: Tambahkan Decorator Preview**
  - Buat berkas baru `src/preview-annotations.tsx` atau modifikasi `src/preview.ts` untuk menyisipkan _decorator_ Storybook.
  - Decorator mendengarkan event `mimicry/overlay` di Storybook channel, melacak nilai _opacity_ dan URL gambar _baseline_, serta menimpa komponen asli dengan gambar _baseline_ yang diposisikan secara absolut.
  - Pastikan modul mengekspor decorator tersebut agar terdaftar secara otomatis di preset Storybook.
  - _Korelasi Kebutuhan_: Kebutuhan 1.

## Tahap 4: Implementasi Interactive Comparison Modal

Membuat dashboard evaluasi visual ukuran penuh.

- **Tugas 4.1: Buat Komponen ComparisonModal**
  - Buat komponen React `src/panel/ComparisonModal.tsx`.
  - Implementasikan status internal: `modalViewMode` ('side-by-side' | 'slider' | 'diff'), `sliderVal` (0-100), dan `modalDark` (boolean).
  - Terapkan layout flexbox berdampingan untuk _Side-by-Side_.
  - Terapkan div relatif dengan `clipPath: polygon(...)` yang dikontrol oleh `sliderVal` untuk _Slider_.
  - Terapkan penutup modal saat pengguna menekan tombol `Escape`.
  - _Korelasi Kebutuhan_: Kebutuhan 2.

- **Tugas 4.2: Integrasikan Modal di Addon Panel**
  - Modifikasi `src/panel/MimicryPanel.tsx` untuk menampilkan tombol "Analyze / Fullscreen" yang akan mengubah status `isModalOpen: true`.
  - Kirimkan event `mimicry/overlay` saat pengguna berinteraksi dengan slider transparansi di panel utama atau modal.
  - _Korelasi Kebutuhan_: Kebutuhan 1 & Kebutuhan 2.

## Tahap 5: Implementasi Automatic AI Agent Skills Installation

Menambahkan skrip penginstalan skill untuk agen AI.

- **Tugas 5.1: Buat Skrip Postinstall**
  - Buat skrip `scripts/postinstall.mjs` di dalam proyek Mimicry.
  - Skrip harus mengecek jalur direktori aktif. Jika berada di dalam folder `node_modules` dari suatu proyek, salin direktori `skills/` ke `<user-root>/.agents/skills/mimicry`.
  - Daftarkan skrip ini ke bagian `"scripts": { "postinstall": "node ./scripts/postinstall.mjs" }` pada `package.json`.
  - _Korelasi Kebutuhan_: Kebutuhan 4.

## Tahap 6: Pengujian & Validasi

Memastikan seluruh sistem berjalan lancar tanpa regresi.

- **Tugas 6.1: Uji Unit / Integrasi**
  - Buat uji coba (misal menggunakan vitest) untuk memastikan fungsi masking piksel di `diff.ts` bekerja dengan benar.
  - Jalankan build proyek (`npm run build`) untuk memastikan tidak ada kesalahan kompilasi Typescript.
