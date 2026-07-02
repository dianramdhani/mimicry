# Alur Kerja Keputusan Arsitektur - storybook-addon-mimicry

Gunakan panduan ini ketika menambahkan modul baru, memodifikasi penyimpanan data, atau mengubah integrasi perbandingan gambar Figma vs Storybook.

## 1. Alur Keputusan Penyimpanan Registry & Cache

Menentukan cara dan format penyimpanan registry pemetaan story-ke-Figma dan aset gambar hasil screenshot.

### Pilihan Penyimpanan Registry:

| Fitur          | Flat-File JSON (`.mimicry/registry.json`)                                            | SQLite                                                                | Browser LocalStorage                                   |
| -------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------ |
| **Kelebihan**  | Mudah di-git commit, transparan bagi AI Agent, zero-dependency.                      | Kueri cepat, mendukung indeks kompleks.                               | Mudah diakses langsung dari UI panel tanpa API server. |
| **Kekurangan** | Butuh rewrite seluruh file saat update, tidak efisien untuk skala raksasa.           | Sulit di-commit (biner), membutuhkan dependensi native (node-sqlite). | Tidak bisa dibaca dari CLI tanpa browser runner.       |
| **Keputusan**  | **Direkomendasikan (Flat-File JSON)** sebagai Source of Truth karena ramah Git & AI. | Dihindari kecuali jumlah story > 10.000.                              | Hanya sebagai cache lokal UI sementara.                |

### Kebijakan Cache-First:

1. **Compare** tidak boleh melakukan panggilan API ke Figma.
2. Gambar referensi Figma (`figma.png`) harus di-cache di `.mimicry/cache/<story-id>/figma.png`.
3. Panggilan API Figma hanya diizinkan pada perintah `sync` atau `link --sync`.

---

## 2. Alur Keputusan Pipeline Screenshot & Perbandingan

Memilih perkakas headless browser untuk menangkap screenshot komponen Storybook.

### Pilihan Engine Visual:

| Kriteria      | Playwright (Headless API)                                                                 | Storybook Test Runner                                                           | Puppeteer                                                                  |
| ------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Integrasi** | Sangat fleksibel, API stabil, mudah dijalankan secara terprogram di CLI/Middleware.       | Memerlukan instance Storybook aktif dan konfigurasi test-runner.                | Serupa Playwright tetapi memiliki setup yang lebih berat pada beberapa OS. |
| **Kecepatan** | Sangat cepat dengan multi-browser support.                                                | Bergantung pada kecepatan jest-playwright.                                      | Cepat.                                                                     |
| **Keputusan** | **Direkomendasikan (Playwright)** untuk pipeline screenshot core karena andal dan ringan. | Alternatif jika proyek pengguna sudah memiliki test-runner yang terkonfigurasi. | Dihindari demi keseragaman dengan ekosistem modern.                        |

---

## 3. Alur Keputusan Autentikasi & Keamanan Token

Mencegah kebocoran `FIGMA_TOKEN` sensitif ke sisi browser pengguna.

```mermaid
graph TD
    Panel["Storybook Panel UI (React)"] -->|Minta compare/sync tanpa token| Middleware["local REST Middleware (Express)"]
    Middleware -->|Membaca process.env.FIGMA_TOKEN secara aman| Core["Figma API / Shared Core (src/core/)"]
```

### Aturan Keamanan:

- **Dilarang keras** mengekspos `FIGMA_TOKEN` ke dalam variabel browser (`process.env.STORYBOOK_*`).
- Panel UI harus berkomunikasi melalui lokal REST endpoint yang didelegasikan oleh Middleware Storybook (`src/server/`).
- If token tidak ditemukan pada server-side, kembalikan status error `401 Unauthorized` dengan petunjuk konfigurasi file `.env` lokal.

---

## 4. Templat Rekaman Keputusan Arsitektur (ADR - Architecture Decision Record)

Setiap perubahan arsitektural di repositori ini harus didokumentasikan di bawah folder `.kiro/specs/` atau folder dokumentasi dengan format berikut:

```markdown
# ADR-XXXX: [Judul Keputusan Singkat]

## Status

[Draf / Disetujui / Ditolak / Digantikan oleh ADR-YYYY]

## Konteks

[Jelaskan masalah teknis, batasan Storybook/Figma API, dan mengapa perubahan ini diperlukan.]

## Keputusan

[Jelaskan opsi yang dipilih dan implementasinya di src/core/ atau src/server/.]

## Konsekuensi

- **Kelebihan:** [Apa yang menjadi lebih baik]
- **Kekurangan:** [Trade-off, overhead performa, atau dependensi baru]
```
