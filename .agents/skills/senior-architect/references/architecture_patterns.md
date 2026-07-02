# Panduan Pola Arsitektur - storybook-addon-mimicry

Dokumen ini menjelaskan pola desain arsitektur yang diterapkan dalam **storybook-addon-mimicry** untuk memisahkan tanggung jawab (separation of concerns), menjaga performa, dan memastikan keamanan data.

---

## 1. Pemisahan Shared Core & Interface Layer

Untuk mendukung eksekusi dari CLI maupun Panel Storybook tanpa duplikasi kode, seluruh logika bisnis utama diletakkan pada layer **Core**.

```mermaid
graph TD
    CLI["CLI (src/cli.ts)"] -->|Mengimpor langsung| Core["Core (src/core/)"]
    UI["Addon UI (src/panel/)"] -->|REST| Middleware["Middleware (src/server/)"]
    Middleware -->|Mengimpor/memanggil| Core
```

### Karakteristik Layer:

- **Core (`src/core/`)**: Stateless module yang berisi API client Figma (`figmaClient.ts`), manipulasi registry JSON (`registry.ts`), penulisan file cache (`cache.ts`), pengambilan gambar Playwright (`screenshot.ts`), serta pemrosesan perbandingan piksel (`compare.ts`, `diff.ts`).
- **Server Middleware (`src/server/` & `src/preset.ts`)**: Adaptor Express yang berjalan di dalam proses node Storybook. Berfungsi membaca variabel lingkungan host (`process.env.FIGMA_TOKEN`), mengamankan token dari browser, dan memetakan rute HTTP ke modul Core.
- **Addon Manager UI (`src/panel/` & `src/manager.tsx`)**: Antarmuka React yang merender canvas perbandingan visual (side-by-side, overlay, slider) dan memicu operasi melalui panggilan fetch REST API lokal.

---

## 2. Pola Registry & Cache-First Data Flow

Untuk menghemat kuota rate limit Figma API dan mempercepat proses perbandingan visual, sistem menerapkan pola penyimpanan metadata terpisah dari file biner gambar.

```
.mimicry/
├── registry.json                    <-- Metadata & Mapping (JSON Flat-file)
└── cache/
    └── components-button--primary/  <-- Folder khusus per Story ID
        ├── figma.png                <-- Gambar Figma (didapatkan dari Sync)
        ├── story.png                <-- Gambar Storybook (hasil Playwright)
        ├── diff.png                 <-- Gambar perbedaan pixel (Pixelmatch)
        └── heatmap.png              <-- Analisis heatmap perbedaan
```

### Alur Kerja Transisi Status:

1. **Link**: Menulis entri baru ke `registry.json` yang memetakan `storyId` ke Figma URL, `fileKey`, dan `nodeId`. Tidak ada pemanggilan API ke Figma.
2. **Sync**: Memanggil Figma API untuk mengambil koordinat node, mengunduh file biner gambar, dan menyimpannya sebagai `figma.png` di dalam cache.
3. **Compare**: Mengambil screenshot storybook lokal menggunakan Playwright, menyimpannya sebagai `story.png`, lalu membandingkannya dengan `figma.png` melalui Pixelmatch untuk menghasilkan `diff.png` dan `heatmap.png`.

---

## 3. Pola Pipeline Screenshot Playwright (Serial & Headless)

Sistem menggunakan Playwright secara terprogram untuk mengotomatisasi pengambilan gambar komponen Storybook tanpa membuka GUI browser.

### Prinsip Implementasi:

- **Playwright Browser Instance**: Menggunakan satu instans browser (Chromium) yang digunakan kembali untuk beberapa tangkapan layar jika memungkinkan guna menghindari overhead startup browser.
- **Eksekusi Serial**: Pada perintah `compare --all`, proses pengambilan gambar dijalankan secara serial (berurutan) demi menghindari tabrakan memori dan overhead CPU pada mesin lokal/CI.
- **Viewport Alignment**: Lebar dan tinggi viewport disesuaikan secara dinamis agar sesuai dengan dimensi node Figma yang di-cache, memastikan perbandingan piksel 1:1 yang akurat.
