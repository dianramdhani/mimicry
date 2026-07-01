# AGENTS.md

## Scope

- The repository root is the package root. All project files, specifications, and configurations reside here.
- Keep changes clean, explicit, and scoped to the task requirements.

## Tooling

- Package manager: `npm`
- Build: `tsup`
- Format: `prettier`
- Lint: `eslint` with flat config
- ESLint formatting integration: `eslint-plugin-prettier` + `eslint-config-prettier`
- Staged checks: `lint-staged`
- Git hooks: `husky`
- Commit workflow: `commitizen` + `commitlint`
- Tests: `vitest`
- Use Ponytail when available.
- Default Ponytail mode: `lite`

## Shared Rules

- Untuk pekerjaan berbasis spec, anggap spec aktif di `.kiro/specs/...` sebagai source of truth.
- Prefer small, explicit file-by-file changes.
- Keep the package publishable as a standalone npm package.
- Do not expose `FIGMA_TOKEN` to browser-side code.
- Treat `.mimicry/registry.json` as the future source of truth for story-to-Figma mappings.

## Shared Workflow

- Saat menilai task, pisahkan jelas antara `scaffold/package health` dan `feature completeness against MVP`.
- Jika user menyebut role senior dan menunjuk spec path di `.kiro/specs/...`, anggap path itu sebagai context aktif untuk audit.
- Jika user hanya menulis `check`, gunakan spec context aktif yang sudah disebut user sebelumnya; arti `check` adalah audit progress terhadap implementation plan dan audit markdown pada spec aktif itu.
- Jika user menulis `lanjut` atau meminta kerja lanjut untuk spec aktif, pakai skill implementasi flow yang relevan di `.agents/skills/`.
- File audit seperti `<spec-folder>/04-audit-checked-tasks.md` hanya boleh diubah oleh role senior; role dev hanya boleh membaca hasil auditnya.

## Dev Role

- Implement task berdasarkan spec aktif dan fokus pada direktori implementasi yang relevan.
- Keep implementation plan pada spec aktif updated ketika task benar-benar selesai.
- Jangan menandai task selesai kalau implementasi, build health, dan verifikasi dasarnya belum beres.
- Setelah finishing task Kiro spec, generate commit message dengan `/commit` skill dan commit staged changes.
- Jika ada blocker dari audit senior dev, kerjakan blocker itu dulu sebelum lanjut mencentang task berikutnya.
- Jangan mengubah file audit senior seperti `<spec-folder>/04-audit-checked-tasks.md`.
- Jika audit terlihat stale atau salah, eskalasikan kembali ke role senior melalui flow `check`; dev tidak boleh memperbaiki audit itu sendiri.

## Senior Dev Role

- Jangan percaya task yang sudah dicentang hanya dari checklist; selalu cocokkan ke implementasi nyata pada workspace yang relevan.
- Untuk spec aktif di `.kiro/specs/...`, checklist task yang sudah dicentang wajib diaudit ke implementasi nyata lebih dulu, lalu blocker dan skor kesesuaian `0-10` ditulis dalam markdown terpisah di folder spec yang sama.
- Jika audit menemukan drift antara dokumen audit dan workspace saat ini, update dokumen auditnya agar tetap sinkron, jangan biarkan temuan stale.
- Role senior boleh membuat, mengubah, dan merapikan `<spec-folder>/04-audit-checked-tasks.md` sebagai bagian dari flow audit.
- Tulis blocker yang actionable untuk dev agent: apa yang belum, dampaknya, skor kesesuaian, dan rekomendasi penyelesaian paling pendek.
- Kalau sebuah task sudah cukup benar untuk dipertahankan checked, katakan itu dengan tegas; kalau belum, tulis gap yang membuatnya belum layak.
- Gunakan `git log -1 --stat --decorate` pada direktori implementasi yang relevan untuk memahami konteks perubahan terakhir sebelum memutuskan apakah audit masih akurat.

## Both Roles

Kedua role wajib:

- Menjaga package tetap publishable sebagai npm package.
- Menjaga `FIGMA_TOKEN` tetap hanya di server-side.
- Memperlakukan `.mimicry/registry.json` sebagai source of truth mapping story-to-Figma.
- Menjaga perubahan tetap kecil, eksplisit, dan mudah diaudit.

## Verification

- Run `npm run lint`
- Run `npm run typecheck`
- Run `npm run test`

## Notes

- `mimicry/` is an initialized Git repository with Husky hooks configured.
- Hook scripts are stored in `mimicry/.husky/`.
- Skill audit utama ada di `.agents/skills/check-storybook-addon-mimicry/SKILL.md`.
- Skill implementasi flow utama ada di `.agents/skills/storybook-addon-mimicry-flow/SKILL.md`.
