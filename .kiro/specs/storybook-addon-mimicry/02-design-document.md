# Design Document

Feature Name: "storybook-addon-mimicry"

## Overview

"storybook-addon-mimicry" adalah Storybook addon dan CLI untuk membandingkan hasil slicing React dengan desain Figma secara pixel-perfect.

### Design Utama

1. **Cache-first comparison** — Compare tidak pernah memanggil Figma API. Figma API hanya dipanggil saat explicit sync.
2. **Registry as source of truth** — Mapping story ke Figma node disimpan di ".mimicry/registry.json". CLI compare tidak menerima Figma URL.
3. **Minimal Storybook addon UI** — Panel hanya berisi status, action utama, score, dan preview mode. Advanced settings disembunyikan.
4. **Server-side middleware** — Token Figma hanya dibaca server-side. Panel berkomunikasi dengan REST endpoint lokal.
5. **AI-friendly CLI** — Output JSON stabil. Exit code predictable. Mendukung "compare --story-id" dan "compare --all".
6. **Playwright screenshot pipeline** — CLI dan panel compare memakai Playwright untuk capture story.
7. **Visual inspection** — Side-by-side, Overlay, Before/after slider, Diff, Heatmap.

---

## Architecture

```
Developer / AI Agent
        │
        ├──────────────────────────────────┐
        ▼                                  ▼
Addon Manager Panel (React)            CLI Binary
        │                                  │
        │ REST                             │
        ▼                                  │
Storybook Preset REST Middleware           │
        │                                  │
        └──────────────┬───────────────────┘
                       ▼
              Shared Core Package
              ┌─────────────────┐
              │ parseFigmaUrl   │
              │ RegistryService │
              │ CacheService    │
              │ FigmaClient     │
              │ CompareService  │
              │ DiffService     │
              │ HeatmapService  │
              │ ScreenshotSvc   │
              └────────┬────────┘
                       │
          ┌────────────┼────────────┐
          ▼            ▼            ▼
     registry.json  cache/      Figma API
                               (sync only)
```

---

## Core Design Principles

1. Compare selalu cache-first.
2. Figma API hanya dipanggil oleh "sync" atau "link --sync".
3. CLI compare tidak menerima Figma URL.
4. Registry adalah source of truth untuk CLI.
5. Token Figma tidak pernah dikirim ke browser.
6. Panel hanya memanggil local REST endpoint.
7. "compare --all" berjalan serial untuk MVP.
8. Missing cache di "compare --all" di-skip dari comparison tapi tetap hard failure.
9. Playwright digunakan untuk screenshot pipeline.
10. MVP target Storybook "7.x" dan "8.x".
11. Package dibuat publishable, tapi actual npm publish tidak wajib untuk MVP.
12. Storybook parameters hanya helper metadata, bukan source of truth.

---

## Package Structure

```
storybook-addon-mimicry/
├─ src/
│  ├─ manager.tsx
│  ├─ preview.ts
│  ├─ preset.ts
│  ├─ cli.ts
│  │
│  ├─ panel/
│  │  ├─ MimicryPanel.tsx
│  │  ├─ PreviewModeSelect.tsx
│  │  ├─ PreviewCanvas.tsx
│  │  ├─ StatusSummary.tsx
│  │  └─ AdvancedSection.tsx
│  │
│  ├─ server/
│  │  ├─ middleware.ts
│  │  ├─ routes.ts
│  │  └─ requestHandlers.ts
│  │
│  ├─ cli/
│  │  ├─ commands/
│  │  │  ├─ link.ts
│  │  │  ├─ sync.ts
│  │  │  ├─ compare.ts
│  │  │  ├─ doctor.ts
│  │  │  └─ clean.ts
│  │  └─ output.ts
│  │
│  ├─ core/
│  │  ├─ config.ts
│  │  ├─ parseFigmaUrl.ts
│  │  ├─ registry.ts
│  │  ├─ cache.ts
│  │  ├─ figmaClient.ts
│  │  ├─ screenshot.ts
│  │  ├─ compare.ts
│  │  ├─ diff.ts
│  │  ├─ heatmap.ts
│  │  ├─ hash.ts
│  │  └─ errors.ts
│  │
│  └─ types/
│     └─ index.ts
│
├─ bin/
│  └─ mimicry.js
│
├─ .env.example
├─ package.json
├─ tsconfig.json
├─ tsup.config.ts
└─ README.md
```

---

## Runtime File Structure

```
project-root/
├─ .storybook/
│  └─ main.ts
├─ .env
├─ mimicry.config.ts
└─ .mimicry/
   ├─ registry.json
   └─ cache/
      └─ components-button--primary/
         ├─ figma.png
         ├─ story.png
         ├─ diff.png
         └─ heatmap.png
```

---

## Main Flows

### Flow 1: Link Story from Addon Panel

1. User paste Figma selection URL
2. User click Link
3. Panel → POST /mimicry/link
4. Middleware → parseFigmaUrl(url)
5. Middleware → RegistryService.saveMapping(storyId, figmaUrl, fileKey, nodeId)
6. Response: status Linked

**Notes:** Tidak ada request ke Figma API. Link hanya menyimpan mapping.

---

### Flow 2: Sync Figma Image

1. User trigger sync (panel or CLI)
2. → RegistryService.getMapping(storyId)
3. → FigmaClient.getNodeMetadata(fileKey, nodeId)
4. → FigmaClient.getNodeImage(fileKey, nodeId, png)
5. → CacheService.write figma.png
6. → calculate sha256
7. → RegistryService.update sync metadata
8. Response: synced result

**Notes:** Sync adalah satu-satunya proses yang boleh hit Figma API. Jika sync gagal, cache lama tidak dihapus.

---

### Flow 3: Compare One Story

1. compare --story-id
2. → RegistryService.getMapping(storyId)
3. → CacheService.read figma.png
4. → ScreenshotService.capture story screenshot → write story.png
5. → DiffService.compare figma.png vs story.png → write diff.png
6. → HeatmapService.generate → write heatmap.png
7. → Return JSON result

**Notes:** Tidak ada call ke Figma API. "strict-size" adalah default.

---

### Flow 4: Compare All

1. compare --all
2. → RegistryService.listStories()
3. → Loop serial: compareStory(storyId) per story
4. → Return CompareAllResult JSON

**Notes:** MVP berjalan serial. Missing cache tetap membuat exit code "1".

---

## Components and Interfaces

### 1. Addon Manager Panel

```typescript
export interface PanelState {
  storyId: string;
  status:
    "not-linked" | "linked" | "missing-cache" | "cached" | "compared" | "error";
  mapping?: StoryFigmaMapping;
  compareResult?: CompareResult;
  previewState: PreviewState;
  loading: boolean;
  error?: string;
}
```

**Non-Responsibilities:**

- Tidak membaca ".env"
- Tidak memanggil Figma API
- Tidak menjalankan Playwright langsung
- Tidak membaca filesystem langsung

---

### 2. Storybook Preset

```typescript
export async function managerEntries(entries = []) {
  return [...entries, require.resolve("./manager")];
}

export async function previewAnnotations(entries = []) {
  return [...entries, require.resolve("./preview")];
}
```

**Middleware Endpoints:**

```
GET  /mimicry/status?storyId={storyId}
POST /mimicry/link
POST /mimicry/sync
POST /mimicry/compare
GET  /mimicry/asset?path={cacheRelativePath}
GET  /mimicry/registry
```

---

### 3. REST Middleware — Endpoint Schemas

#### GET /mimicry/status

```typescript
export interface StatusResponse {
  storyId: string;
  state: "not-linked" | "linked" | "missing-cache" | "cached" | "compared";
  mapping?: StoryFigmaMapping;
  compareResult?: CompareResult;
  assets: {
    figma?: string;
    story?: string;
    diff?: string;
    heatmap?: string;
  };
}
```

#### POST /mimicry/link

```typescript
export interface LinkRequest {
  storyId: string;
  figmaUrl: string;
  force?: boolean;
}

export interface LinkResponse {
  storyId: string;
  mapping: StoryFigmaMapping;
}
```

#### POST /mimicry/sync

```typescript
export interface SyncRequest {
  storyId?: string;
  all?: boolean;
}

export interface SyncResponse {
  results: SyncResult[];
}

export interface SyncResult {
  storyId: string;
  status: "synced" | "error";
  mapping?: StoryFigmaMapping;
  error?: string;
}
```

#### POST /mimicry/compare

```typescript
export interface CompareRequest {
  storyId?: string;
  all?: boolean;
  storybookUrl?: string;
  threshold?: number;
  strictCache?: boolean;
}

export type CompareResponse = CompareResult | CompareAllResult;
```

---

### 4. CLI

```typescript
export interface CliOutput<T> {
  ok: boolean;
  command: string;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}
```

**Exit Codes:**

```
0 = success / all passed
1 = compare completed but failed threshold, missing cache, or validation failed
2 = invalid command or invalid arguments
3 = environment/setup error
4 = unexpected runtime error
```

---

### 5. Config Service

```typescript
export const defaultConfig: Required<MimicryConfig> = {
  storybookUrl: "http://localhost:6006",
  threshold: 98,
  registryPath: ".mimicry/registry.json",
  cacheDir: ".mimicry/cache",
  comparisonMode: "strict-size",
  strictCache: false,
  screenshotTimeoutMs: 10000,
  settleDelayMs: 300,
  viewport: undefined
};
```

**Resolution Order:** CLI flags > story-level config > mimicry.config.ts > default config

---

### 6. Registry Service

```typescript
export interface RegistryService {
  read(): Promise<MimicryRegistry>;
  write(registry: MimicryRegistry): Promise<void>;
  getStory(storyId: string): Promise<StoryFigmaMapping | undefined>;
  listStories(): Promise<StoryFigmaMapping[]>;
  linkStory(input: LinkStoryInput): Promise<StoryFigmaMapping>;
  updateStory(
    storyId: string,
    patch: Partial<StoryFigmaMapping>
  ): Promise<StoryFigmaMapping>;
}
```

**Atomic Write Strategy:** `registry.json.tmp → registry.json`

---

### 7. Cache Service

```typescript
export interface CacheService {
  getStoryCacheDir(storyId: string): string;
  getFigmaImagePath(storyId: string): string;
  getStoryImagePath(storyId: string): string;
  getDiffImagePath(storyId: string): string;
  getHeatmapImagePath(storyId: string): string;
  hasFigmaImage(storyId: string): Promise<boolean>;
  writeFigmaImage(storyId: string, buffer: Buffer): Promise<string>;
  writeStoryImage(storyId: string, buffer: Buffer): Promise<string>;
  writeDiffImage(storyId: string, buffer: Buffer): Promise<string>;
  writeHeatmapImage(storyId: string, buffer: Buffer): Promise<string>;
  cleanStory(storyId: string): Promise<void>;
  cleanAll(): Promise<void>;
}

export function sanitizeStoryId(storyId: string): string {
  return storyId.replace(/[^a-zA-Z0-9-_]/g, "_");
}
```

---

### 8. Figma URL Parser

```typescript
export interface ParsedFigmaUrl {
  fileKey: string;
  nodeId: string;
  originalUrl: string;
}

export function parseFigmaUrl(url: string): ParsedFigmaUrl;

export function normalizeNodeId(rawNodeId: string): string {
  return rawNodeId.replace("-", ":");
}
```

**Supported URL Patterns:**

- `https://www.figma.com/design/{fileKey}/{fileName}?node-id=1-2`
- `https://www.figma.com/file/{fileKey}/{fileName}?node-id=1-2`
- `https://www.figma.com/proto/{fileKey}/{fileName}?node-id=1-2`

---

### 9. Figma Client

```typescript
export interface FigmaClient {
  getNodeMetadata(input: FigmaNodeRequest): Promise<FigmaNodeMetadata>;
  getNodePng(input: FigmaNodeRequest): Promise<FigmaImageResult>;
}

export interface FigmaNodeRequest {
  fileKey: string;
  nodeId: string;
  figmaUrl?: string;
}

export interface FigmaNodeMetadata {
  nodeId: string;
  nodeName?: string;
  width?: number;
  height?: number;
}

export interface FigmaImageResult {
  buffer: Buffer;
  width: number;
  height: number;
  nodeName?: string;
}
```

**Security:** Token must never be returned in errors, written to registry/cache, or called from browser panel.

**Retry:** Exponential backoff for 429 and 5xx. Max 3 retries. Do not retry 401, 403, 404.

---

### 10. Sync Service

```typescript
async function syncStory(storyId: string): Promise<SyncResult> {
  const mapping = await registry.getStory(storyId);
  if (!mapping) return error("Story is not linked to Figma");

  try {
    const image = await figmaClient.getNodePng({
      fileKey: mapping.fileKey,
      nodeId: mapping.nodeId
    });
    const figmaImagePath = await cache.writeFigmaImage(storyId, image.buffer);
    const figmaImageHash = await sha256File(figmaImagePath);

    const updated = await registry.updateStory(storyId, {
      nodeName: image.nodeName,
      lastSyncedAt: new Date().toISOString(),
      figmaImagePath,
      figmaImageHash,
      figmaWidth: image.width,
      figmaHeight: image.height
    });

    return { storyId, status: "synced", mapping: updated };
  } catch (error) {
    return { storyId, status: "error", error: toSafeMessage(error) };
  }
}
```

---

### 11. Screenshot Service

```typescript
export interface ScreenshotService {
  captureStory(input: CaptureStoryInput): Promise<CaptureStoryResult>;
}

export interface CaptureStoryInput {
  storyId: string;
  storybookUrl: string;
  outputPath: string;
  viewport?: { width: number; height: number };
  timeoutMs: number;
  settleDelayMs: number;
}
```

**Story URL:** `{storybookUrl}/iframe.html?id={storyId}`

**Story Root Detection Priority:**

1. `#storybook-root`
2. `#root`
3. `[data-testid="storybook-root"]`
4. `body` (with warning)

**Render Ready Strategy:**

1. Open Storybook iframe URL
2. Wait for DOM content loaded
3. If `window.__MIMICRY_READY__` exists, wait until true
4. If no explicit hook: readyState complete → fonts → images → networkidle → settleDelay

---

### 12. Compare Service

```typescript
export interface CompareService {
  compareStory(input: CompareStoryInput): Promise<CompareResult>;
  compareAll(input: CompareAllInput): Promise<CompareAllResult>;
}
```

**Threshold Resolution:** CLI flag > story-level mapping threshold > config file threshold > default (98)

---

### 13. Strict Cache Validation

```typescript
async function validateStrictCache(mapping: StoryFigmaMapping): Promise<void> {
  if (!mapping.figmaImagePath) {
    throw new MimicryError(
      "MISSING_CACHE_PATH",
      "Missing figmaImagePath in registry"
    );
  }
  if (!(await exists(mapping.figmaImagePath))) {
    throw new MimicryError(
      "MISSING_CACHE_FILE",
      "Missing Figma cache. Run sync first"
    );
  }
  const actualHash = await sha256File(mapping.figmaImagePath);
  if (mapping.figmaImageHash && actualHash !== mapping.figmaImageHash) {
    throw new MimicryError(
      "CACHE_HASH_MISMATCH",
      "Cache hash mismatch. Run sync again"
    );
  }
  const size = await inspectPng(mapping.figmaImagePath);
  if (
    mapping.figmaWidth &&
    mapping.figmaHeight &&
    (size.width !== mapping.figmaWidth || size.height !== mapping.figmaHeight)
  ) {
    throw new MimicryError(
      "CACHE_DIMENSION_MISMATCH",
      "Cache dimension mismatch. Run sync again"
    );
  }
}
```

---

### 14. Image Size Normalization

```typescript
export type ComparisonMode =
  "strict-size" | "resize-to-figma" | "resize-to-story";
```

MVP: Only "strict-size" required. "resize-to-figma" and "resize-to-story" are post-MVP.

---

### 15. Diff Service

```typescript
export interface DiffResult {
  path: string;
  diffPixels: number;
  totalPixels: number;
  mismatchPercentage: number;
  similarity: number;
}
```

**Library:** pixelmatch  
**Options:** `{ threshold: 0.1, includeAA: false }`  
**Formula:**

```
mismatchPercentage = (diffPixels / totalPixels) * 100
similarity = 100 - mismatchPercentage
```

---

### 16. Heatmap Service

**Delta calculation:**

```
delta = abs(figma.r - story.r) + abs(figma.g - story.g) + abs(figma.b - story.b)
intensity = delta / 765
alpha = Math.round(intensity * 255)
// pixel: rgba(255, 0, 0, alpha)
```

**Pre-processing:** Composite alpha pixels over white before delta calculation.

---

### 17. Asset Serving

```typescript
function resolveSafeAssetPath(cacheDir: string, requestedPath: string): string {
  if (path.isAbsolute(requestedPath)) throw new Error("Invalid asset path");
  const resolved = path.resolve(cacheDir, requestedPath);
  const root = path.resolve(cacheDir);
  if (!resolved.startsWith(root)) throw new Error("Invalid asset path");
  return resolved;
}
```

**Whitelist:** figma.png, story.png, diff.png, heatmap.png

---

## Error Handling

```typescript
export class MimicryError extends Error {
  constructor(
    public code: MimicryErrorCode,
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
  }
}

export type MimicryErrorCode =
  | "INVALID_FIGMA_URL"
  | "MISSING_FIGMA_TOKEN"
  | "FIGMA_API_ERROR"
  | "REGISTRY_NOT_FOUND"
  | "STORY_NOT_LINKED"
  | "MISSING_CACHE"
  | "MISSING_CACHE_PATH"
  | "MISSING_CACHE_FILE"
  | "CACHE_HASH_MISMATCH"
  | "CACHE_DIMENSION_MISMATCH"
  | "STORYBOOK_NOT_REACHABLE"
  | "STORY_ROOT_NOT_FOUND"
  | "SCREENSHOT_FAILED"
  | "DIMENSION_MISMATCH"
  | "INVALID_ARGUMENT"
  | "UNEXPECTED_ERROR";
```

**Safe Error Rules:**

- Browser responses must not include stack trace by default
- CLI stack trace only appears with "--debug"
- Token must never appear in error message

---

## Testing Strategy

### Unit Tests

- `parseFigmaUrl`: valid/invalid URLs, node-id normalization
- `RegistryService`: create, read, write, atomic write, malformed JSON handling
- `CacheService`: per-story dirs, write/clean, path traversal rejection
- `StrictCacheValidation`: all 4 failure cases
- `Similarity Calculation`: 0 diff = 100, full diff = 0, partial, rounding
- `HeatmapService`: transparent pixels, intensity behavior

### Integration Tests

- CLI link: writes registry, rejects invalid URL, handles --force
- CLI sync: mocked Figma API, writes cache, preserves old cache on failure
- CLI compare: reads registry, uses cache, no Figma API, generates all files, exit codes
- CLI compare --all: serial, continues on failure, correct summary counts
- Middleware: all endpoints, path traversal rejection, no token in response

### E2E Tests

Using fixture Storybook project:

1. Install addon in Storybook
2. Panel appears
3. User links story
4. User syncs story (mocked Figma API)
5. Figma preview appears
6. User compares story
7. Similarity score appears
8. Diff preview appears
9. Heatmap preview appears
10. CLI compare works against same fixture project

---

## Build and Packaging

**Build Tool:** tsup (dual ESM + CJS output)

```json
{
  "name": "storybook-addon-mimicry",
  "version": "0.1.0",
  "type": "module",
  "bin": {
    "mimicry": "./dist/cli.js"
  },
  "exports": {
    ".": "./dist/index.js",
    "./manager": "./dist/manager.js",
    "./preview": "./dist/preview.js",
    "./preset": "./dist/preset.js"
  },
  "peerDependencies": {
    "@storybook/react": ">=7 <9",
    "react": ">=18"
  },
  "dependencies": {
    "@playwright/test": "^1.0.0",
    "pixelmatch": "^5.0.0",
    "pngjs": "^7.0.0"
  }
}
```

**Recommended Dependencies:** pixelmatch, pngjs, playwright, commander, dotenv, zod, tsup

---

## Open Questions for Implementation

1. Should Playwright be a direct dependency or peer dependency?
2. Should "compare --all" support future "--concurrency" after MVP?
3. Should fixture Storybook app live inside "examples/react"?
4. Should the panel compare button run full Playwright compare or only request latest CLI result in the future?
5. Should "resize-to-figma" and "resize-to-story" be implemented immediately after MVP?
