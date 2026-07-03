# Dokumen Desain (Design) - Mimicry Selaras Enhancement

## Pendahuluan

Dokumen ini menguraikan perancangan arsitektur dan struktur komponen untuk mengimplementasikan keempat fitur utama (Direct Preview Overlay, Interactive Comparison Modal, Ignore Regions, dan Auto-install AI Agents Skills) ke dalam paket `storybook-addon-mimicry` saat ini, dengan tetap mempertahankan kerangka _Vite Middleware_ dan _Single Package_.

## Arsitektur

1. **Direct Preview Overlay (Story Decorators)**
   - **Lokasi Kode**: Penambahan di dalam file `src/preview.ts` atau dipisah ke modul `src/preview-annotations.tsx` yang kemudian diekspor di `preview.ts`.
   - **Komponen Utama**: Memanfaatkan Storybook Decorators.
   - **Mekanisme**:
     - Decorator akan menangkap objek rendering komponen.
     - Decorator membuat _wrapper_ relatif, membungkus `<Story />`.
     - Decorator memuat `React.useState` dan `useEffect` untuk mendengarkan _channel event_ `mimicry/overlay` (dari _Storybook Manager_ / Panel).
     - Gambar overlay desain Figma akan ditempatkan di atas `<Story />` menggunakan `position: absolute`, `pointer-events: none`, dan nilai _opacity_ yang dikendalikan oleh _event_.

2. **Interactive Comparison Modal & Analysis Tools**
   - **Lokasi Kode**: Pembuatan komponen React baru di dalam folder `src/panel/`, contohnya `src/panel/ComparisonModal.tsx`.
   - **Integrasi**: Diinisialisasi di dalam `src/manager.tsx` atau `src/panel/MimicryPanel.tsx`.
   - **Mode Tampilan (_View Modes_)**:
     - _Side-by-Side_: Menggunakan Flexbox HTML sederhana untuk menempatkan dua tag `<img>`.
     - _Slider_: Menerapkan logika tag `<input type="range">` dipadukan dengan manipulasi style CSS `clip-path: polygon(...)` untuk membelah gambar overlay _baseline_ dan _actual render_.
     - _Pixel Difference_: Menampilkan gambar Diff (heatmap).
   - **Theme Toggle**: Pengaturan status lokal yang mengubah skema warna CSS dari putih/hitam (dark mode).
   - **Tombol Pemicu**: Sebuah tombol baru "Fullscreen Analysis" akan ditambahkan pada `MimicryPanel.tsx` untuk mengubah _state_ (misal `isModalOpen: true`).

3. **Ignore Regions (Mengabaikan Area Dinamis)**
   - **Lokasi Kode**:
     - Modifikasi `src/core/registry.ts` atau `src/core/config.ts` untuk mendukung properti array/objek `ignoreRegions: {x, y, width, height}[]`.
     - Modifikasi `src/core/diff.ts` untuk memproses _masking_.
   - **Mekanisme Masking**:
     - Sebelum buffer array gambar disalurkan ke fungsi pustaka eksternal `pixelmatch`, sistem akan membuat iterasi perulangan _pixel mapping_ berdasarkan koordinat _ignore regions_ yang ditentukan (X dan Y berbanding Width dan Height).
     - Pixel pada rentang kordinat ini akan dipaksa menjadi transparan (`0,0,0,0`) pada kedua buffer gambar (`figmaImage` & `storyImage`) agar nilai diff selalu identik 0 di titik tersebut.

4. **Automatic AI Agent Skills Installation**
   - **Lokasi Kode**: Penambahan file skrip di root/scripts, misalnya `scripts/postinstall.mjs`.
   - **Perubahan di `package.json`**: Menambah hook `"postinstall": "node ./scripts/postinstall.mjs"`.
   - **Logika Skrip**:
     - Membaca posisi relatif jalur skrip (berada di dalam `node_modules/storybook-addon-mimicry`).
     - Mengecek letak struktur direktori proyek pengguna (`../../../`).
     - Menyalin folder `./skills` yang ada di dalam _package_ menuju `<user-root>/.agents/skills/mimicry`.
     - Melewati instalasi _(skip/ignore)_ apabila skrip sedang dijalankan di dalam repositori Mimicry itu sendiri _(local dev mode)_.

## Data & Tipe

**Penambahan Interface pada `src/types/index.ts` atau terkait:**

```typescript
// Untuk overlay interaktif dari manajer panel
export interface OverlayEventData {
  storyId: string;
  opacity: number;
  baselineUrl: string | null;
}

// Untuk Ignore Regions
export interface IgnoreRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}
```

## Pengaruh pada Sistem Lama

Implementasi di atas diupayakan seminimal mungkin merusak fitur lama:

- Modal hanya di-mount secara kondisional (`if isModalOpen`).
- Overlay Decorator bersifat _opt-in_ bergantung dari nilai `selaras/overlay` (atau `mimicry/overlay`) yang ditembakkan. Jika tidak ada _event_, Story akan di-_render_ secara standar.
