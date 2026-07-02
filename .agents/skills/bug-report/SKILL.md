---
name: bug-report
description: "Membuat laporan bug terstruktur dari deskripsi, atau menganalisis kode untuk mengidentifikasi potensi bug. Memastikan setiap laporan bug memiliki langkah reproduksi lengkap, penilaian tingkat keparahan, dan konteks."
argument-hint: "[deskripsi] | analyze [jalur-ke-file]"
user-invocable: true
allowed-tools: Read, Glob, Grep, Write, MCP
model: sonnet
---

## Fase 1: Urai Argumen (Parse Arguments)

Tentukan mode berdasarkan argumen yang diberikan:

- Tanpa kata kunci → **Mode Deskripsi**: menghasilkan laporan bug terstruktur dari deskripsi yang disediakan
- `analyze [jalur]` → **Mode Analisis**: membaca file target dan mengidentifikasi potensi bug
- `verify [BUG-ID]` → **Mode Verifikasi**: memastikan bahwa perbaikan yang dilaporkan benar-benar menyelesaikan bug
- `close [BUG-ID]` → **Mode Penutupan**: menandai bug yang telah diverifikasi sebagai ditutup dengan catatan resolusi

Jika tidak ada argumen yang diberikan, tanyakan deskripsi bug kepada pengguna sebelum melanjutkan.

---

## Fase 2A: Mode Deskripsi

1. **Urai deskripsi** untuk informasi kunci: apa yang rusak, kapan terjadi, bagaimana cara mereproduksinya, dan bagaimana perilaku yang diharapkan.

2. **Cari di basis kode** untuk file terkait menggunakan Grep/Glob untuk menambahkan konteks (sistem yang terpengaruh, file yang kemungkinan bermasalah).

3. **Buat draf laporan bug**:

```markdown
# Laporan Bug (Bug Report)

## Ringkasan

**Judul**: [Judul yang singkat dan deskriptif]
**ID**: BUG-[NNNN]
**Tingkat Keparahan (Severity)**: [S1-Kritis / S2-Utama / S3-Minor / S4-Trivial]
**Prioritas**: [P1-Segera / P2-Sprint Berikutnya / P3-Backlog / P4-Wishlist]
**Status**: Terbuka (Open)
**Dilaporkan**: [Tanggal]
**Pelapor**: [Nama]

## Klasifikasi

- **Kategori**: [Gameplay / UI / Audio / Visual / Performa / Crash / Jaringan]
- **Sistem**: [Sistem game mana yang terpengaruh]
- **Frekuensi**: [Selalu / Sering (>50%) / Kadang-kadang (10-50%) / Jarang (<10%)]
- **Regresi**: [Ya/Tidak/Tidak Diketahui -- apakah ini berfungsi sebelumnya?]

## Lingkungan (Environment)

- **Build**: [Versi atau hash commit]
- **Platform**: [OS, perangkat keras jika relevan]
- **Scene/Level**: [Di mana lokasi di dalam game]
- **Status Game**: [Status yang relevan -- inventaris, progres quest, dll.]

## Langkah Reproduksi

**Kondisi Awal (Preconditions)**: [Status yang diperlukan sebelum memulai]

1. [Langkah tepat 1]
2. [Langkah tepat 2]
3. [Langkah tepat 3]

**Hasil yang Diharapkan**: [Apa yang seharusnya terjadi]
**Hasil Aktual**: [Apa yang sebenarnya terjadi]

## Konteks Teknis

- **File yang kemungkinan terpengaruh**: [Daftar file berdasarkan pencarian basis kode]
- **Sistem terkait**: [Sistem lain apa saja yang mungkin terlibat]
- **Kemungkinan penyebab utama**: [Jika dapat diidentifikasi dari deskripsi]

## Bukti (Evidence)

- **Log**: [Output log yang relevan jika tersedia]
- **Visual**: [Deskripsi bukti visual]

## Masalah Terkait

- [Tautan ke bug terkait atau dokumen desain]

## Catatan

[Konteks atau pengamatan tambahan]
```

---

## Fase 2B: Mode Analisis

1. **Baca file target** yang ditentukan dalam argumen.

2. **Identifikasi potensi bug**: referensi null, error selisih satu (off-by-one), kondisi balapan (race conditions), kasus tepi (edge cases) yang tidak ditangani, kebocoran sumber daya, transisi status yang salah.

3. **Untuk setiap potensi bug**, buat laporan bug menggunakan templat di atas, lengkap dengan skenario pemicu yang mungkin terjadi dan rekomendasi perbaikan yang disarankan.

---

## Fase 2C: Mode Verifikasi

Baca `.kiro/qa/bugs/[BUG-ID].md`. Ekstrak langkah reproduksi dan hasil yang diharapkan.

1. **Jalankan ulang langkah reproduksi** — gunakan Grep/Glob untuk memeriksa apakah jalur kode penyebab utama masih ada seperti yang dijelaskan. Jika perbaikan telah menghapus atau mengubahnya, catat perubahan tersebut.
2. **Jalankan pengujian terkait** — jika sistem bug memiliki file pengujian di `tests/`, jalankan melalui Bash dan laporkan hasil berhasil/gagal.
3. **Verifikasi E2E bila memungkinkan** — jika lingkungan ini menyediakan MCP Chrome DevTools, gunakan untuk membuka aplikasi, mengikuti langkah reproduksi di browser, dan konfirmasi hasil aktual secara langsung. Prioritaskan E2E ini ketika bug melibatkan UI, interaksi, routing, rendering, atau perilaku yang hanya bisa dipastikan di browser.
4. **Periksa regresi** — grep basis kode untuk setiap kemunculan baru dari pola yang menyebabkan bug tersebut.

Hasilkan putusan verifikasi:

- **TERVERIFIKASI DIPERBAIKI (VERIFIED FIXED)** — langkah reproduksi tidak lagi menghasilkan bug; pengujian terkait berhasil
- **MASIH ADA (STILL PRESENT)** — bug mereproduksi seperti yang dijelaskan; perbaikan tidak menyelesaikan masalah
- **TIDAK DAPAT DIVERIFIKASI (CANNOT VERIFY)** — pemeriksaan otomatis tidak meyakinkan dan E2E browser tidak tersedia atau tidak cukup untuk memastikan hasil

Jika MCP Chrome DevTools tersedia, gunakan hasil E2E sebagai bukti utama untuk bug yang melibatkan browser. Catat URL, langkah yang dijalankan, dan observasi penting secara singkat di bagian bukti.

Tanyakan: "Bolehkah saya memperbarui `.kiro/qa/bugs/[BUG-ID].md` untuk menyetel Status: Verified Fixed / Still Present / Cannot Verify?"

Jika MASIH ADA: buka kembali bug tersebut, atur Status kembali ke Terbuka (Open), dan sarankan untuk menjalankan ulang `/hotfix [BUG-ID]`.

---

## Fase 2D: Mode Penutupan (Close Mode)

Baca `.kiro/qa/bugs/[BUG-ID].md`. Pastikan Status adalah `Verified Fixed` sebelum menutup. Jika status adalah hal lain, hentikan proses: "Bug [ID] harus berstatus Verified Fixed sebelum dapat ditutup. Jalankan `/bug-report verify [BUG-ID]` terlebih dahulu."

Tambahkan catatan penutupan ke file bug:

```markdown
## Catatan Penutupan

**Ditutup**: [tanggal]
**Resolusi**: Diperbaiki — [deskripsi satu baris tentang apa yang diubah]
**Commit perbaikan / PR**: [jika diketahui]
**Diverifikasi oleh**: qa-tester
**Ditutup oleh**: [pengguna]
**Pengujian regresi**: [jalur file pengujian, atau "Verifikasi manual"]
**Status**: Ditutup (Closed)
```

Perbarui bidang `**Status**: Open` di bagian atas menjadi `**Status**: Closed`.

Tanyakan: "Bolehkah saya memperbarui `.kiro/qa/bugs/[BUG-ID].md` untuk menandainya sebagai Ditutup (Closed)?"

Setelah ditutup, periksa `.kiro/qa/bug-triage-*.md` — jika bug muncul dalam laporan triage terbuka, catat: "Bug [ID] dirujuk dalam laporan triage. Jalankan `/bug-triage` untuk memperbarui jumlah bug yang terbuka."

---

## Fase 3: Simpan Laporan

Tampilkan laporan bug yang telah selesai kepada pengguna.

Tanyakan: "Bolehkah saya menulis ini ke `.kiro/qa/bugs/BUG-[NNNN].md`?"

If ya, tulis file tersebut, buat direktori jika diperlukan. Putusan: **SELESAI (COMPLETE)** — laporan bug telah diajukan.

Jika tidak, berhenti di sini. Putusan: **TERHAMBAT (BLOCKED)** — pengguna menolak penulisan file.

---

## Fase 4: Langkah Selanjutnya

Setelah menyimpan, berikan saran berdasarkan mode:

**Setelah mengajukan laporan (mode Deskripsi/Analisis):**

- Jalankan `/bug-triage` untuk memprioritaskan bersama dengan bug terbuka yang ada
- Jika S1 atau S2: jalankan `/hotfix [BUG-ID]` untuk alur kerja perbaikan darurat

**Setelah memperbaiki bug (pengembang mengonfirmasi perbaikan telah masuk):**

- Jalankan `/bug-report verify [BUG-ID]` — pastikan perbaikan benar-benar berfungsi sebelum ditutup
- Jangan pernah menandai bug sebagai ditutup tanpa verifikasi — perbaikan yang tidak terverifikasi berarti statusnya masih Terbuka (Open)

**Setelah verifikasi mengembalikan VERIFIED FIXED:**

- Jalankan `/bug-report close [BUG-ID]` — tulis catatan penutupan dan perbarui status
- Jalankan `/bug-triage` untuk memperbarui jumlah bug terbuka dan menghapusnya dari daftar aktif
