# Perkakas, Penggunaan & Standar Kualitas - storybook-addon-mimicry

Dokumen ini menjelaskan penggunaan skrip penganalisis arsitektur internal milik skill `senior-architect`, perintah verifikasi repositori proyek `storybook-addon-mimicry`, dan kriteria keberhasilan kualitas kode.

---

## 1. Perkakas Analisis Arsitektur Internal (Internal Skill Tools)

Gunakan perintah Python di bawah ini dari root repositori untuk memicu skrip analisis yang disediakan oleh folder skill:

### A. Generator Diagram Arsitektur

Menghasilkan diagram komponen atau lapisan dari repositori ini.

```bash
# Menghasilkan diagram komponen dalam format Mermaid
python .agents/skills/senior-architect/scripts/architecture_diagram_generator.py . --format mermaid
```

### B. Penganalisis Dependensi Melingkar & Kopling

Mendeteksi apakah terdapat import melingkar (circular imports) di dalam `src/`.

```bash
# Memeriksa dependensi melingkar saja (akan keluar dengan status error jika ada)
python .agents/skills/senior-architect/scripts/dependency_analyzer.py . --check circular --verbose
```

### C. Validasi Lapisan Arsitektur (Project Architect)

Memverifikasi kepatuhan import antar-lapisan (misalnya, melarang React panel UI di `src/panel/` mengimpor backend secara langsung).

```bash
python .agents/skills/senior-architect/scripts/project_architect.py . --check layers --verbose
```

---

## 2. Perintah Verifikasi Repositori (Repository Quality Checks)

Sebagai bagian dari alur kerja pengembangan, Anda wajib menjalankan pemeriksaan bawaan proyek berikut untuk memastikan kesehatan build:

```bash
# 1. Menjalankan kompilasi TypeScript menggunakan tsup (menghasilkan file di dist/)
npm run build

# 2. Melakukan pemeriksaan tipe TypeScript secara statis tanpa menulis file output
npm run typecheck

# 3. Menjalankan linter untuk memverifikasi kepatuhan ESLint dan format Prettier
npm run lint

# 4. Memperbaiki kesalahan linting secara otomatis jika memungkinkan
npm run lint:fix

# 5. Menjalankan seluruh rangkaian pengujian (unit, integrasi, E2E) menggunakan Vitest
npm run test

# 6. Menjalankan pengujian E2E/Playwright secara spesifik
npm run test:e2e

# 7. Menjalankan build uji coba asap (smoke test build) untuk addon
npm run smoke:build
```

---

## 3. Uji Coba CLI Mimicry secara Lokal

Setelah menjalankan `npm run build`, Anda dapat memicu CLI biner mimicry secara lokal dengan perintah:

```bash
# Menampilkan bantuan CLI dan daftar perintah yang tersedia
node ./bin/mimicry.js --help

# Melakukan perbandingan (compare) untuk story tertentu secara offline
node ./bin/mimicry.js compare --story-id "components-button--primary"

# Melakukan sinkronisasi (sync) aset gambar referensi dari Figma API
node ./bin/mimicry.js sync
```

---

## 4. Kriteria Keberhasilan Kualitas Arsitektur (Success Criteria)

- **Zero Circular Dependencies**: Pemeriksaan `dependency_analyzer.py` untuk dependensi melingkar wajib mengembalikan status keluar `0`.
- **Zero Layer Violations**: Tidak boleh ada import dari `src/server/` atau `src/cli/` ke dalam `src/panel/` atau `src/preview.ts`. Komunikasi ke server backend hanya boleh dilakukan via endpoint fetch REST API lokal.
- **Zero TypeScript Errors**: Menjalankan `npm run typecheck` wajib bersih tanpa kesalahan tipe data.
- **Strict Figma API Isolation**: Token Figma (`FIGMA_TOKEN`) hanya boleh dibaca di sisi server. Tidak boleh ada variabel `process.env` browser yang menyimpan token ini.
- **Predictable Exit Codes**: CLI compare wajib mengembalikan exit code `0` untuk kecocokan pixel-perfect (atau di atas threshold yang ditentukan), dan `1` jika terjadi error fungsional atau perbedaan visual yang melebihi batas toleransi.
