---
name: senior-architect
description: >
  Desain dan peninjauan arsitektur sistem khusus untuk storybook-addon-mimicry. Gunakan saat
  merancang arsitektur addon, mengevaluasi integrasi CLI vs Middleware, memvalidasi dependensi
  antar-layer (core, server, manager, preview, cli), dan menulis ADR untuk arsitektur addon.
license: MIT + Commons Clause
metadata:
  version: 1.2.1
  author: antg-team
  category: engineering
  domain: system-design
  updated: 2026-07-02
  tags: [storybook-addon, cli, core-architecture, ts-architecture]
---

# Arsitek Senior (Senior Architect) - storybook-addon-mimicry

Keterampilan (skill) ini dirancang khusus untuk memandu analisis, tinjauan, dan pengembangan arsitektur **storybook-addon-mimicry**. Repositori ini merupakan kesatuan paket monorepo/stand-alone yang terdiri dari Addon UI (React), Server-side Middleware (Express), CLI Binary (Node/Commander), dan Shared Core engine yang menggunakan Playwright & Pixelmatch.

## Kemampuan Utama

- **Analisis & Validasi Batasan Layer** — Memastikan pemisahan tanggung jawab yang ketat antara:
  - `src/core/`: Logika inti bisnis (Registry, Cache, FigmaClient, Screenshot, Diff, Heatmap). Bebas dari dependensi browser/Storybook UI.
  - `src/server/`: Middleware server-side Storybook (`preset.ts`). Mengakses `FIGMA_TOKEN` secara aman dan menyediakan endpoint REST lokal.
  - `src/panel/` & `src/manager.tsx`: UI Addon Storybook (React). Tidak boleh memanggil Figma API secara langsung atau mengimpor token sensitif.
  - `src/cli/` & `src/cli.ts`: Perintah CLI (`mimicry link/sync/compare/doctor/clean`). Berinteraksi langsung dengan Core.
- **Pembuatan Diagram** — Menghasilkan diagram komponen, lapisan (layer), dan alur data runtime dari struktur proyek ini dalam format Mermaid.
- **Analisis Dependensi Melingkar & Kopling** — Menemukan referensi melingkar (circular imports) di `src/` yang dapat merusak build target `tsup` (CJS/ESM).

## Struktur Arsitektur Aktif

Arsitektur aplikasi terbagi menjadi hubungan lapisan berikut:

```mermaid
graph TD
    CLI["CLI Binary (bin/mimicry.js)"] -->|Mengimpor langsung| CLI_Src["CLI Source (src/cli/)"]
    CLI_Src --> Core["Shared Core (src/core/)"]
    Panel["Addon Panel UI (src/manager.tsx)"] -->|Panggilan REST| Server["REST Middleware (src/server/)"]
    Server --> Core
```

## Alat (Tools) Analisis Arsitektur

Jalankan skrip pembantu arsitek langsung dari folder skill menggunakan Python (pastikan memanggil jalur yang benar):

| Alat                                | Tujuan                                                                            | Perintah                                                                                              |
| ----------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `architecture_diagram_generator.py` | Menghasilkan diagram komponen/lapisan/deployment khusus proyek ini (Mermaid saja) | `python .agents/skills/senior-architect/scripts/architecture_diagram_generator.py . --format mermaid` |
| `dependency_analyzer.py`            | Menilai kopling dan mendeteksi dependensi melingkar di `src/`                     | `python .agents/skills/senior-architect/scripts/dependency_analyzer.py . --output json`               |
| `project_architect.py`              | Memeriksa kepatuhan layer arsitektur (mis. memastikan UI tidak mengimpor server)  | `python .agents/skills/senior-architect/scripts/project_architect.py . --check layers --verbose`      |

## Referensi Terkait Proyek

Dokumentasi referensi di bawah ini telah disesuaikan agar relevan dengan arsitektur **storybook-addon-mimicry**:

- **[references/architecture_patterns.md](references/architecture_patterns.md)** — Pola pemisahan tanggung jawab (Core vs CLI vs Server Middleware vs UI Manager), integrasi Playwright untuk screenshot, serta penanganan tipe module CJS/ESM dengan `tsup`.
- **[references/decision_workflows.md](references/decision_workflows.md)** — Alur keputusan penyimpanan registry (`.mimicry/registry.json` flat-file vs SQLite), cache-first comparison, dan isolasi keamanan Figma API token.
- **[references/tech_decision_guide.md](references/tech_decision_guide.md)** — Matriks perbandingan teknologi yang relevan: Pixelmatch vs Blink-diff, Playwright vs Puppeteer, Commander.js vs cac untuk CLI parsing, dan jiti vs ts-node untuk dynamic config loading.
- **[references/system_design_workflows.md](references/system_design_workflows.md)** — Alur penambahan CLI command baru, penanganan event sinkronisasi di panel UI, dan koordinasi middleware untuk menangani token Figma.
- **[references/tools-and-usage.md](references/tools-and-usage.md)** — Penggunaan perkakas penganalisis arsitektur internal dengan jalur yang benar serta indikator batas kelulusan (success criteria) kualitas kode untuk proyek ini.
