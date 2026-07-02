# Alur Kerja Desain Sistem - storybook-addon-mimicry

Dokumen ini menjelaskan alur kerja langkah-demi-langkah bagi pengembang/AI agent untuk memperluas fitur, memperbaiki bug, dan memvalidasi perubahan pada **storybook-addon-mimicry**.

---

## 1. Alur Kerja Menambahkan Perintah CLI Baru

Ikuti langkah-langkah ini saat menambahkan perintah CLI baru (misalnya, `mimicry status` atau `mimicry export`):

1. **Buat Command Handler**: Buat berkas baru di `src/cli/commands/<nama-command>.ts`. Ekspor fungsi handler utama dan definisi opsi perintah menggunakan `commander`.
2. **Daftarkan di CLI Entrypoint**: Buka `src/cli.ts` dan daftarkan perintah baru tersebut ke dalam instans `program` Commander.
3. **Panggil Core Service**: Pastikan logika bisnis yang berat (akses file, fetch data) diletakkan di `src/core/` dan dipanggil dari handler CLI. Jangan menulis logika bisnis berat langsung di file command CLI.
4. **Format Output**: Gunakan helper output di `src/cli/output.ts` untuk menampilkan informasi secara konsisten (warna hijau untuk sukses, kuning untuk peringatan, merah untuk error, dan format JSON jika opsi `--json` aktif).

---

## 2. Alur Kerja Menambahkan Endpoint REST Baru

Ikuti alur ini saat menambahkan fitur di panel UI Storybook yang memerlukan interaksi dengan server backend (Express Middleware):

1. **Definisikan Route**: Daftarkan rute HTTP baru Anda (misalnya, `GET /mimicry/status`) di `src/server/routes.ts`.
2. **Implementasikan Handler**: Tulis fungsi handler rute di `src/server/requestHandlers.ts`. Pastikan handler ini:
   - Membaca parameter request dengan aman.
   - Memanggil fungsionalitas inti dari `src/core/`.
   - Menangani error dengan blok `try-catch` dan mengembalikan kode status HTTP yang tepat (misalnya, `400 Bad Request` atau `500 Internal Server Error`).
3. **Integrasikan ke Panel React**: Panggil endpoint baru tersebut menggunakan `fetch` dari komponen React di `src/panel/` (misalnya, `MimicryPanel.tsx`). Tampilkan indikator loading dan penanganan error visual jika fetch gagal.

---

## 3. Alur Kerja Pemrosesan Gambar Perbandingan (Visual Pipeline)

Ketika perintah `compare` dipicu untuk suatu `storyId`, alur kerja pemrosesan gambar internal berjalan sebagai berikut:

```mermaid
graph TD
    Start["Mulai Compare"] --> ReadRegistry["Baca registry.json<br>(Validasi link & figmaUrl)"]
    ReadRegistry --> CheckCache["Cek figma.png di cache/"]
    CheckCache -->|Tidak Ada| Failure["Hard Failure / Skip"]
    CheckCache -->|Ada| RunPlaywright["Jalankan Playwright<br>(Ambil screenshot -> story.png)"]
    RunPlaywright --> LoadBuffers["Muat Gambar ke Buffer<br>(figma.png & story.png)"]
    LoadBuffers --> RunPixelmatch["Jalankan Pixelmatch<br>(Bandingkan & hasilkan diff.png)"]
    RunPixelmatch --> GenHeatmap["Hasilkan Heatmap<br>(Analisis intensitas -> heatmap.png)"]
    GenHeatmap --> SaveResult["Simpan Hasil &<br>Kembalikan Score Perbandingan"]
```

---

## 4. Alur Kerja Validasi Build & Rilis

Sebelum melakukan commit kode atau mengajukan Pull Request, jalankan alur verifikasi berikut untuk memastikan kesehatan build repositori:

1. **Hapus Build Lama**: Bersihkan folder `dist/` (secara otomatis ditangani saat build baru dijalankan).
2. **Jalankan Kompilasi**: Jalankan `npm run build` untuk memicu `tsup`. Ini akan mengompilasi TypeScript menjadi format ESM (`.js`) dan CJS (`.cjs`) untuk semua entrypoint (`index`, `manager`, `preview`, `preset`, `cli`).
3. **Pemeriksaan Tipe (Typecheck)**: Jalankan `npm run typecheck` (`tsc --noEmit`) untuk memastikan tidak ada kesalahan tipe TypeScript yang terlewat.
4. **Jalankan Linter & Formatter**: Jalankan `npm run lint` untuk memvalidasi kepatuhan kode terhadap aturan ESLint dan Prettier.
5. **Jalankan Pengujian (Tests)**: Jalankan `npm run test` untuk memicu `vitest` guna menjalankan pengujian unit, integrasi, dan E2E (Playwright).
