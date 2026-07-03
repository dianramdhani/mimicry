# Dokumen Kebutuhan (Requirements) - Mimicry Selaras Enhancement

## Pendahuluan

Spesifikasi ini menguraikan kebutuhan untuk meningkatkan fitur Mimicry dengan mengadopsi fitur-fitur validasi visual lanjutan dari Selaras. Tujuannya adalah menyediakan fitur seperti overlay pratinjau langsung, alat komparasi interaktif (seperti _slider_ dan tampilan _side-by-side_), _ignore regions_, serta instalasi otomatis skill agen AI; dengan tetap mempertahankan arsitektur _single-package_ dan _Vite middleware_ milik Mimicry.

## Kebutuhan (Requirements)

### Kebutuhan 1: Direct Preview Overlay (Overlay Pratinjau Langsung)

**User Story:** Sebagai developer, saya ingin melihat desain _baseline_ Figma ditumpuk (_overlay_) tepat di atas komponen yang sedang saya kerjakan di _preview canvas_ Storybook, sehingga saya dapat memverifikasi letak visual secara langsung tanpa harus berpindah layar.

#### Kriteria Penerimaan (Acceptance Criteria)

1. KETIKA sebuah Story di-_render_ DAN parameter mimicry aktif MAKA sistem HARUS memasukkan (_inject_) sebuah Storybook _decorator_ yang menampilkan gambar desain _baseline_ di atas komponen (menggunakan _absolute positioning_).
2. KETIKA pengguna mengatur _opacity slider_ di dalam panel addon MAKA sistem HARUS memancarkan _channel event_ `mimicry/overlay` dengan memuat URL gambar _baseline_ dan nilai _opacity_ terbaru.
3. KETIKA _decorator_ menerima _channel event_ `mimicry/overlay` MAKA sistem HARUS mengubah nilai transparansi (_opacity_) pada gambar _overlay_ yang ada di dalam _preview canvas_.

---

### Kebutuhan 2: Interactive Comparison Modal & Analysis Tools (Modal Komparasi & Analisis Interaktif)

**User Story:** Sebagai developer, saya ingin membuka modal _fullscreen_ interaktif dari panel addon, sehingga saya dapat membandingkan komponen aktual dengan desain _baseline_ menggunakan fitur analisis lanjutan (seperti slider interaktif, _side-by-side_, dan peta perbedaan piksel).

#### Kriteria Penerimaan (Acceptance Criteria)

1. KETIKA pengguna menekan tombol "Analyze" atau "Fullscreen" di panel addon Mimicry MAKA sistem HARUS memunculkan modal berukuran penuh (_fullscreen_).
2. KETIKA modal terbuka MAKA sistem HARUS mendukung tiga mode tampilan berikut:
   - **Side-by-Side**: Menampilkan gambar desain _baseline_ Figma dan gambar _screenshot_ komponen aktual secara berdampingan.
   - **Interactive Slider**: Menampilkan gambar desain _baseline_ yang dilengkapi garis batas vertikal yang dapat digeser (_slider_ berbasis properti `clipPath`) untuk melihat gambar komponen aktual di lapisannya.
   - **Pixel Difference**: Menampilkan visual _diff_ (peta perbedaan piksel) yang dihasilkan dari `pixelmatch`.
3. KETIKA pengguna menekan tombol `Escape` di keyboard MAKA sistem HARUS menutup modal _fullscreen_.
4. KETIKA modal terbuka MAKA sistem HARUS memberikan opsi (toggle) untuk mengubah latar belakang (_background_) menjadi mode Gelap (Dark Mode) atau Terang (Light Mode).

---

### Kebutuhan 3: Ignore Regions (Mengabaikan Area Dinamis)

**User Story:** Sebagai developer atau agen AI, saya ingin mendefinisikan area-area (_regions_) tertentu untuk diabaikan selama proses perbandingan visual, sehingga elemen dinamis (seperti tanggal atau gambar acak) tidak menyebabkan pengujian komparasi gagal karena _false negative_.

#### Kriteria Penerimaan (Acceptance Criteria)

1. KETIKA proses perbandingan visual berjalan DAN terdapat konfigurasi _ignore regions_ di `.mimicry/ignore-regions/<story-id>.json` (atau melalui parameter Story) MAKA sistem HARUS membaca dan memproses daftar titik koordinat (berisi _x, y, width, height_) dari area tersebut.
2. KETIKA menghasilkan peta visual _diff_ MAKA sistem HARUS menghilangkan atau menimpa (melakukan _masking_/_zero-out_) area koordinat-koordinat tersebut baik pada gambar _baseline_ maupun gambar aktual SEBELUM proses perbandingan `pixelmatch` dilakukan.

---

### Kebutuhan 4: Automatic AI Agent Skills Installation (Instalasi Otomatis Skill Agen AI)

**User Story:** Sebagai developer yang bekerja menggunakan asisten AI (_AI Agent_), saya ingin Mimicry dapat menyalin/memasang file instruksinya (skill) secara otomatis saat Mimicry di-instal, sehingga asisten AI saya langsung mengetahui langkah dan aturan cara menggunakannya.

#### Kriteria Penerimaan (Acceptance Criteria)

1. KETIKA paket NPM `storybook-addon-mimicry` selesai di-instal di dalam _project_ MAKA skrip `postinstall` HARUS otomatis berjalan.
2. KETIKA skrip `postinstall` mendeteksi bahwa paket ini dijalankan di aplikasi lain MAKA sistem HARUS membuat salinan file-file yang ada di dalam _folder_ `node_modules/storybook-addon-mimicry/skills/` menuju ke struktur repositori pengguna di `.agents/skills/`.
