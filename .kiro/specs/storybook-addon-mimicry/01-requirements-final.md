# Requirements Document v2

Feature Name: "storybook-addon-mimicry"

## Introduction

Tool ini adalah Storybook addon dan CLI untuk membantu developer melakukan slicing React dari Figma secara pixel-perfect.

Addon menyediakan input link Figma hasil Copy link to selection pada section/frame/node Figma. Tool akan menyimpan mapping antara Storybook story dan Figma node ke registry lokal. Figma API hanya boleh dipanggil secara eksplisit lewat proses sync, bukan saat compare.

Setelah sync, addon akan menyimpan gambar Figma dalam format PNG ke cache lokal. Semua proses komparasi harus selalu menggunakan cache tersebut agar deterministic, tidak membebani Figma API, dan cocok untuk workflow AI agent.

---

## Goals

1. Membantu developer membandingkan hasil slicing React dengan desain Figma secara pixel-perfect.
2. Menyediakan Storybook addon minimalis untuk link, sync, preview, compare, dan inspect hasil.
3. Menyediakan CLI yang AI-friendly dan deterministic.
4. Menghindari hit Figma API berulang saat compare.
5. Mendukung compare satu story dan semua story yang sudah terdaftar.
6. Menyimpan mapping story-to-Figma di registry lokal.
7. Menyimpan Figma PNG, screenshot story, diff image, dan heatmap image di cache lokal.
8. Bisa dipublish sebagai npm package dan diinstall di project Storybook lain.

---

## Non-Goals

1. Tidak melakukan auto-generate React component dari Figma.
2. Tidak melakukan auto-fix CSS secara langsung.
3. Tidak melakukan sync otomatis setiap compare.
4. Tidak menyimpan Figma token di browser.
5. Tidak membutuhkan OAuth Figma untuk MVP.
6. Tidak membuat dashboard visual regression cloud.
7. Tidak wajib mendukung semua framework pada MVP. Fokus awal adalah React + Storybook.
8. Tidak wajib melakukan integrasi penuh dengan Figma Tokens pada MVP.
9. Tidak melakukan live polling ke Figma API.
10. Tidak melakukan compare langsung dari URL Figma tanpa registry.

---

## Requirement 1: Figma Link Input

### Acceptance Criteria

1. WHEN user memasukkan link Figma selection THEN system SHALL parse "fileKey" dan "nodeId" dari URL.
2. WHEN link tidak memiliki "node-id" THEN system SHALL menampilkan error bahwa link harus berasal dari Copy link to selection.
3. WHEN link valid THEN system SHALL menyimpan mapping antara "storyId" aktif dan Figma node terkait.
4. WHEN user berpindah story THEN system SHALL menampilkan mapping Figma yang sesuai untuk story tersebut jika tersedia.
5. IF link berasal dari Figma branch atau version URL THEN system SHALL menyimpan URL asli di registry.
6. IF link memiliki branch metadata di URL THEN system SHALL mempertahankan metadata tersebut untuk sync berikutnya.
7. WHEN sync dijalankan THEN system SHALL memakai "fileKey", "nodeId", dan URL asli yang tersimpan di registry.
8. WHEN link berhasil disimpan THEN system SHALL NOT otomatis memanggil Figma API kecuali user memilih sync eksplisit.

---

## Requirement 2: Controlled Figma API Sync

### Acceptance Criteria

1. WHEN user menyimpan Figma link THEN system SHALL menyimpan metadata link ke registry lokal.
2. WHEN user menjalankan compare THEN system SHALL menggunakan file PNG dari cache lokal.
3. WHEN cache PNG tidak tersedia THEN system SHALL gagal dengan error yang meminta user menjalankan sync terlebih dahulu.
4. WHEN user menekan tombol "Sync" di addon THEN system SHALL memanggil Figma API untuk mengambil PNG terbaru.
5. WHEN user menjalankan "mimicry sync" THEN system SHALL memanggil Figma API untuk story terkait.
6. WHEN compare berjalan THEN system SHALL NOT memanggil Figma API.
7. WHEN mode "compare --all" berjalan THEN system SHALL NOT memanggil Figma API.
8. IF user ingin update desain terbaru THEN user SHALL menjalankan sync eksplisit.
9. IF sync gagal tetapi cache lama masih tersedia THEN system SHALL tidak menghapus cache lama.
10. IF sync gagal dan cache lama tersedia THEN system SHALL memberi tahu bahwa compare masih bisa menggunakan cache lama.
11. Sync SHALL be the only operation allowed to call Figma API in MVP.

---

## Requirement 3: Token and Environment Configuration

### Acceptance Criteria

1. WHEN addon diinstall THEN project pengguna SHALL dapat mengatur "FIGMA_TOKEN" di ".env".
2. WHEN Storybook berjalan THEN token SHALL dibaca dari environment server-side.
3. WHERE addon berjalan di browser manager/preview, system SHALL NOT mengekspos token Figma ke browser.
4. For MVP, system SHALL use a Storybook preset that registers custom server middleware for Figma sync and registry/cache operations.
5. The addon panel SHALL communicate with the server middleware through local REST endpoints.
6. CLI SHALL read "FIGMA_TOKEN" directly from environment when running sync.
7. IF token tidak tersedia THEN system SHALL menampilkan instruksi konfigurasi ".env".
8. IF token salah, expired, atau tidak punya akses file THEN system SHALL menampilkan error yang jelas.
9. System SHALL menyediakan ".env.example".

### Example

```
FIGMA_TOKEN=figd_xxxxxxxxxxxxxxxxx
```

---

## Requirement 4: Story-to-Figma Registry

### Registry File

`.mimicry/registry.json`

### Example Registry

```json
{
  "version": 1,
  "stories": {
    "components-button--primary": {
      "storyId": "components-button--primary",
      "figmaUrl": "https://www.figma.com/design/FILE_KEY/name?node-id=1-2",
      "fileKey": "FILE_KEY",
      "nodeId": "1:2",
      "nodeName": "Button / Primary",
      "lastSyncedAt": "2026-06-29T10:00:00.000Z",
      "figmaImagePath": ".mimicry/cache/components-button--primary/figma.png",
      "figmaImageHash": "sha256:abc123",
      "figmaWidth": 320,
      "figmaHeight": 48
    }
  }
}
```

---

## Requirement 5: Cache-First Comparison

### Acceptance Criteria (Strict Cache)

- WHEN "--strict-cache" aktif THEN compare SHALL fail if "figmaImagePath" is missing.
- WHEN "--strict-cache" aktif THEN compare SHALL fail if file at "figmaImagePath" does not exist.
- WHEN "--strict-cache" aktif THEN compare SHALL fail if SHA-256 hash of "figmaImagePath" does not match "figmaImageHash" in registry.
- WHEN "--strict-cache" aktif THEN compare SHALL fail if registry dimensions differ from actual PNG dimensions.

---

## Requirement 6: Figma Image Cache

### Cache Structure

```
.mimicry/
├─ registry.json
└─ cache/
   └─ components-button--primary/
      ├─ figma.png
      ├─ story.png
      ├─ diff.png
      └─ heatmap.png
```

---

## Requirement 7: Storybook Addon Panel

### REST Endpoint Contract

```
GET  /mimicry/status?storyId={storyId}
POST /mimicry/link
POST /mimicry/sync
POST /mimicry/compare
GET  /mimicry/asset?path={cacheRelativePath}
GET  /mimicry/registry
```

---

## Requirement 8: Minimal and Elegant Addon UX

### Minimal Wireframe: Not Linked

```
┌─────────────────────────────────────────┐
│ Figma Pixel Match                       │
│ Status: Not linked                      │
│                                         │
│ [ Paste Figma selection URL          ]  │
│ [ Link ]                                │
└─────────────────────────────────────────┘
```

### Minimal Wireframe: Linked, Missing Cache

```
┌─────────────────────────────────────────┐
│ Figma Pixel Match                       │
│ Status: Linked                          │
│ Cache: Missing cache                    │
│ Node: Button / Primary                  │
│                                         │
│ [ Sync ]                                │
└─────────────────────────────────────────┘
```

### Minimal Wireframe: Cached

```
┌─────────────────────────────────────────┐
│ Figma Pixel Match                       │
│ Status: Linked                          │
│ Cache: Cached                           │
│ Last sync: 29 Jun 2026                  │
│                                         │
│ [ Sync ] [ Compare ]                    │
│                                         │
│ View: [Side by side ▼]                  │
│ ┌───────────────┬─────────────────────┐ │
│ │ Figma         │ Story               │ │
│ └───────────────┴─────────────────────┘ │
└─────────────────────────────────────────┘
```

### Minimal Wireframe: Compared

```
┌─────────────────────────────────────────┐
│ Figma Pixel Match                       │
│ Similarity: 98.42%                      │
│ Status: Passed                          │
│ Threshold: 98%                          │
│                                         │
│ [ Sync ] [ Compare ]                    │
│                                         │
│ View: [Heatmap ▼]                       │
│ ┌─────────────────────────────────────┐ │
│ │ Heatmap over story                  │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ Advanced ▸                             │
└─────────────────────────────────────────┘
```

---

## Requirement 9: Preview Modes

```typescript
export type PreviewMode =
  "side-by-side" | "overlay" | "slider" | "diff" | "heatmap";

export interface PreviewState {
  mode: PreviewMode;
  zoom: number;
  overlayOpacity: number;
  offsetX: number;
  offsetY: number;
  heatmapOpacity: number;
  showAdvancedControls: boolean;
}

export const defaultPreviewState: PreviewState = {
  mode: "side-by-side",
  zoom: 1,
  overlayOpacity: 0.5,
  offsetX: 0,
  offsetY: 0,
  heatmapOpacity: 0.6,
  showAdvancedControls: false
};
```

---

## Requirement 10: Pixel Mismatch Heatmap

- For MVP, Heatmap preview SHALL default to "Over story".
- "Heatmap only" and "Over Figma" SHALL be advanced options or post-MVP.

---

## Requirement 11: Screenshot Render Story

### Render Ready Hook

```typescript
declare global {
  interface Window {
    __MIMICRY_READY__?: boolean;
  }
}

// In story play function or component effect:
window.__MIMICRY_READY__ = true;
```

### Render Ready Strategy

- Default settle delay: 300ms
- Default screenshot timeout: 10,000ms
- Fallback chain: readyState complete → fonts loaded → images loaded → networkidle → settle delay

---

## Requirement 12: Image Size Normalization Strategy

```typescript
export type ComparisonMode =
  "strict-size" | "resize-to-figma" | "resize-to-story";
```

- MVP SHALL implement "strict-size" only.

---

## Requirement 13: Similarity Measurement

```
similarity = 100 - mismatchPercentage
```

- Default threshold: 98
- CLI exit code 0 = passed, 1 = failed

---

## Requirement 14: Diff Image Generation

WHEN compare selesai THEN system SHALL menghasilkan "diff.png".

---

## Requirement 15: CLI Link Command

```bash
mimicry link \
  --story-id components-button--primary \
  --figma-url "https://www.figma.com/design/FILE_KEY/name?node-id=1-2"

mimicry link \
  --story-id components-button--primary \
  --figma-url "https://www.figma.com/design/FILE_KEY/name?node-id=1-2" \
  --sync
```

---

## Requirement 16: CLI Sync Command

```bash
mimicry sync --story-id components-button--primary
mimicry sync --all
```

---

## Requirement 17: CLI Compare Command

```bash
mimicry compare --story-id components-button--primary
mimicry compare --story-id components-button--primary --storybook-url http://localhost:6006
```

### Example Output

```json
{
  "storyId": "components-button--primary",
  "status": "failed",
  "similarity": 96.42,
  "passed": false,
  "threshold": 98,
  "source": "cache",
  "figmaImage": ".mimicry/cache/components-button--primary/figma.png",
  "storyImage": ".mimicry/cache/components-button--primary/story.png",
  "diffImage": ".mimicry/cache/components-button--primary/diff.png",
  "heatmapImage": ".mimicry/cache/components-button--primary/heatmap.png",
  "figmaSize": { "width": 320, "height": 48 },
  "storySize": { "width": 320, "height": 48 }
}
```

---

## Requirement 18: Compare All Mode

```bash
mimicry compare --all
mimicry compare --all --threshold 98
```

### Example Output

```json
{
  "mode": "all",
  "total": 3,
  "passed": 2,
  "failed": 1,
  "missingCache": 0,
  "errors": 0,
  "results": [
    {
      "storyId": "components-button--primary",
      "status": "passed",
      "similarity": 99.12,
      "passed": true
    },
    {
      "storyId": "components-card--default",
      "status": "failed",
      "similarity": 94.83,
      "passed": false
    },
    {
      "storyId": "components-input--default",
      "status": "passed",
      "similarity": 98.55,
      "passed": true
    }
  ]
}
```

---

## Requirement 19: Doctor Command

```bash
mimicry doctor
```

---

## Requirement 20: Clean Command

```bash
mimicry clean --story-id components-button--primary
mimicry clean --all
```

---

## Requirement 21: Configuration File

```typescript
import type { MimicryConfig } from "storybook-addon-mimicry";

const config: MimicryConfig = {
  storybookUrl: "http://localhost:6006",
  threshold: 98,
  registryPath: ".mimicry/registry.json",
  cacheDir: ".mimicry/cache",
  comparisonMode: "strict-size",
  strictCache: true,
  screenshotTimeoutMs: 10000,
  settleDelayMs: 300
};

export default config;
```

---

## Requirement 22: Storybook Parameters

```typescript
export const Primary = {
  parameters: {
    mimicry: {
      url: "https://www.figma.com/design/FILE_KEY/name?node-id=1-2",
      threshold: 98
    }
  }
};
```

---

## Requirement 23: AI-Friendly CLI Output

### Exit Codes

```
0 = success / all passed
1 = compare completed but failed threshold, missing cache, or validation failed
2 = invalid command or invalid arguments
3 = environment/setup error
4 = unexpected runtime error
```

---

## Requirement 24: NPM Package Distribution

```bash
npm install -D storybook-addon-mimicry
```

```typescript
const config = {
  addons: ["storybook-addon-mimicry"]
};
export default config;
```

---

## Requirement 28: Data Models

```typescript
export interface MimicryRegistry {
  version: 1;
  stories: Record<string, StoryFigmaMapping>;
}

export interface StoryFigmaMapping {
  storyId: string;
  figmaUrl: string;
  fileKey: string;
  nodeId: string;
  nodeName?: string;
  lastSyncedAt?: string;
  figmaImagePath?: string;
  figmaImageHash?: string;
  figmaWidth?: number;
  figmaHeight?: number;
  threshold?: number;
}

export interface CompareResult {
  storyId: string;
  status: "passed" | "failed" | "missing-cache" | "error";
  similarity?: number;
  passed?: boolean;
  threshold?: number;
  source: "cache";
  figmaImage?: string;
  storyImage?: string;
  diffImage?: string;
  heatmapImage?: string;
  totalPixels?: number;
  diffPixels?: number;
  figmaSize?: ImageSize;
  storySize?: ImageSize;
  error?: string;
}

export interface ImageSize {
  width: number;
  height: number;
}

export interface CompareAllResult {
  mode: "all";
  total: number;
  passed: number;
  failed: number;
  missingCache: number;
  errors: number;
  results: CompareResult[];
}

export interface MimicryConfig {
  storybookUrl?: string;
  threshold?: number;
  registryPath?: string;
  cacheDir?: string;
  comparisonMode?: "strict-size" | "resize-to-figma" | "resize-to-story";
  strictCache?: boolean;
  screenshotTimeoutMs?: number;
  settleDelayMs?: number;
  viewport?: { width: number; height: number };
}
```

---

## Requirement 29: MVP Scope

MVP SHALL include:

1. Storybook addon panel minimal
2. Input Figma link
3. Storybook preset with server middleware
4. Local REST endpoints for panel actions
5. Registry mapping per story
6. Explicit sync ke Figma API
7. Cache PNG Figma
8. Preview Figma cached image
9. Preview modes: side-by-side, overlay, slider, diff, heatmap
10. Compare satu story dari cache
11. Compare all dari cache
12. Screenshot story
13. Render ready detection
14. Strict-size comparison mode
15. Similarity score
16. Diff image
17. Heatmap image
18. CLI JSON output
19. "link" command
20. "sync" command
21. "compare" command
22. "doctor" command
23. "clean" command
24. Publishable npm package skeleton

---

## Requirement 32: Design Principles

1. Compare must be cache-first.
2. Figma API must only be called during explicit sync.
3. CLI compare must not accept Figma URL.
4. Registry is the source of truth for CLI.
5. UI must be minimal and elegant.
6. Advanced settings must be hidden by default.
7. Default preview mode must be side-by-side.
8. Heatmap must exist but must not be default.
9. Output must be AI-friendly.
10. Package must be easy to install and configure.
11. For MVP, panel-server communication must use local REST endpoints.
12. For MVP, overlay compares cached Figma image with story screenshot, not live DOM.
13. For MVP, size comparison defaults to strict-size.
14. For MVP, default threshold is 98%.
