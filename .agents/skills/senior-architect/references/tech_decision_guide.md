# Panduan Keputusan Teknologi - storybook-addon-mimicry

Dokumen ini berisi matriks perbandingan dan panduan keputusan teknologi yang digunakan secara spesifik dalam pengembangan **storybook-addon-mimicry**.

---

## 1. Engine Perbandingan Gambar (Pixel Diff Engine)

Memilih pustaka (library) untuk mendeteksi perbedaan piksel antara screenshot Storybook dan desain Figma.

| Metrik         | Pixelmatch                                                                                                            | Resemble.js                                                  | Blink-diff                                |
| -------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------- |
| **Kelebihan**  | Sangat kecil, zero-dependency, sangat cepat, performa stabil pada Node.js dan browser.                                | Memiliki fitur analisis warna dan pencocokan tingkat lanjut. | Sangat kaya fitur penyesuaian threshold.  |
| **Kekurangan** | Fitur terbatas (hanya mengembalikan piksel yang berbeda).                                                             | Ukuran lebih besar, memiliki dependensi eksternal.           | Sudah usang (tidak dirawat lagi), lambat. |
| **Keputusan**  | **Dipilih (Pixelmatch)** karena ringan, andal, dan memiliki kinerja pemrosesan gambar biner yang konsisten untuk CLI. | Dihindari karena overhead ukuran paket.                      | Dihindari karena tidak lagi dipelihara.   |

---

## 2. Library Parsing Command Line (CLI Parser)

Memilih kerangka kerja untuk mengelola argumen, opsi, dan bantuan teks CLI `mimicry`.

| Faktor         | Commander.js                                                                                                                | Yargs                                   | Cac                                             |
| -------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------- |
| **Kelebihan**  | Standar industri, dokumentasi lengkap, tipe data kuat (TypeScript), penanganan sub-command sangat baik.                     | Sangat kaya fitur auto-completion.      | Sangat ringan, ukuran bundel minimal.           |
| **Kekurangan** | Ukuran bundel sedikit lebih besar daripada cac.                                                                             | Terlalu berat, api yang berbelit-belit. | Fitur sub-command tingkat lanjut terbatas.      |
| **Keputusan**  | **Dipilih (Commander.js)** demi kemudahan pembuatan struktur sub-command yang bersih (`link`, `sync`, `compare`, `doctor`). | Dihindari karena overhead kompleksitas. | Dihindari karena keterbatasan skalabilitas CLI. |

---

## 3. Pemuatan Konfigurasi Dinamis (Dynamic Config Loader)

Memilih metode untuk memuat berkas konfigurasi TypeScript/ESM pengguna (`mimicry.config.ts` atau `mimicry.config.js`) pada runtime CLI.

| Metode         | jiti                                                                                                                                                 | ts-node / tsx                                                                                | Native ESM Dynamic Import                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Kelebihan**  | Melakukan transpilasi on-the-fly dengan sangat cepat, mendukung bypass CJS/ESM secara transparan, zero-dependency tambahan di sisi runtime pengguna. | Skalabilitas tinggi untuk proyek TypeScript penuh.                                           | Fitur bawaan Node.js tanpa pustaka tambahan.                                          |
| **Kekurangan** | Sedikit batasan pada fitur TS tingkat lanjut yang tidak didukung esbuild.                                                                            | Membutuhkan proses registrasi global yang lambat dan instalasi dependensi berat di pengguna. | Mengalami kegagalan jika format ekspor (CJS vs ESM) di proyek pengguna tidak seragam. |
| **Keputusan**  | **Dipilih (jiti)** untuk memuat konfigurasi dinamis secara mulus tanpa memaksa pengguna mengonfigurasi `ts-node`.                                    | Dihindari karena memperlambat cold-start CLI.                                                | Dihindari karena masalah kompatibilitas CJS/ESM.                                      |

---

## 4. Headless Browser Runner

Memilih pustaka otomatisasi browser untuk mengambil tangkapan layar (screenshot) komponen secara otomatis.

| Fitur          | Playwright                                                                                                                       | Puppeteer                                         | Selenium                              |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------- |
| **Kelebihan**  | API modern, performa isolasi tab sangat baik, mendukung banyak browser (Chromium, Firefox, WebKit) dengan instalasi satu paket.  | Standar industri untuk otomasi Chrome.            | Mendukung browser lawas.              |
| **Kekurangan** | Ukuran instalasi biner browser cukup besar.                                                                                      | Terbatas pada Chrome/Chromium secara bawaan.      | Lambat, setup driver eksternal rumit. |
| **Keputusan**  | **Dipilih (Playwright)** karena konsistensi tangkapan layar Chromium headless yang stabil dan andal untuk pipeline perbandingan. | Hanya digunakan sebagai fallback jika diperlukan. | Dihindari sepenuhnya.                 |
