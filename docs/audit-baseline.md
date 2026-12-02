# Audit Baseline — The Analyst (Batch S-0)

> **Purpose:** Reference snapshot of current code health, test results, bundle/asset sizes, Lighthouse scores, and visual UI screenshots captured **before any fixes begin** (Branch: `main`, Commit: `95a2ba0`).
> **Execution Rule:** Captured strictly read-only on application behavior; zero logic, theme, layout, or copy modifications were made.

---

## 1. Baseline Quality, Security & Test Metrics

| Metric | Recorded Baseline | Exact Command Used | Notes |
|---|---|---|---|
| **ESLint (`npm run lint`)** | **12 errors, 35 warnings** (47 problems, exit `1`) | `npm run lint` (`eslint .`) | `no-explicit-any` (10), `prefer-spread` (`metaPixel.ts:21`), `no-constant-binary-expression` (`dev/reward-decision-preview.tsx:57`) + 35 hook/refresh warnings |
| **Default Unit Tests** | **12 / 12 pass** (exit `0`) | `npm test` (`tsx --test tests/behind-the-dots-v6.test.mts tests/behind-the-dots-audio.test.mts`) | Covers V6 Behind the Dots state & audio manifest |
| **Node Integration Tests (`decision-matrix` + `investigation-file`)** | **14 pass, 1 fail** (out of **15** tests); `decision-matrix-integration.test.mjs` standalone = **2 pass, 1 fail** | `node --test tests/decision-matrix-integration.test.mjs tests/investigation-file-integration.test.mjs tests/investigation-file-checkpoint.test.mjs` | Single failure (`1/15` failed) at `tests/decision-matrix-integration.test.mjs:67` (`9 !== 8` catalog count drift) |
| **Behind the Dots V5 Legacy Tests** | **2 pass, 3 fail** (3/5 failed, exit `1`) | `npx tsx --test tests/behind-the-dots-v5.test.mts` | Legacy V5 expectations vs V6 engine state transitions/save keys |
| **Bun Unit Test Suite (20 files)** | **153 pass, 14 fail, 1 error** (660 assertions) | `npm exec --yes --package=bun -- bun test tests/*.test.ts` (all 20 `.test.ts` suites except `e2e`) | `1` error in `hr-cafe-live-ranking.test.ts` (requires `EVENT_TEST_PGHOST`); failures in `behind-the-dots`, `entitlement`, `discovery-journey`, `hr-cafe-event`, `paymob`, `reward-decision-*`, `user-profiling` |
| **Dependency Security (`npm audit`)** | **15 vulnerabilities** on installed tree (12 moderate, 3 high) | `npm install --no-package-lock --no-fund --fetch-retries=5` (report summary); `npm audit` (lockless standalone: 34 total) | Repo uses `bun.lock` without a checked-in `package-lock.json` |

---

## 2. Build, Bundle & Asset Footprint

| Metric | Recorded Baseline | Exact Command Used |
|---|---|---|
| **Main JS Bundle** | **1,127.54 kB** (`333.53 kB` gzip) (`dist/assets/index-Cq4uGXi_.js`) | `npm run build` (`vite build`) |
| **`dist/` Output Size** | **160.06 MB** | `npm run build` + `Get-ChildItem dist -Recurse \| Measure-Object -Property Length -Sum` |
| **`public/` Assets Size (incl. `source/`)** | **137.93 MB** (`~137.9 MB`) | `Get-ChildItem public -Recurse \| Measure-Object -Property Length -Sum` |

> **Note:** On Windows, `vite build` triggers `@swc/core` native loading and writes `sw.js` / `workbox-49c7e802.js` into repo root per current `vite.config.ts` (`T-07`). Those generated root SW files were reverted cleanly with `git checkout -- sw.js workbox-49c7e802.js` during Part 1 audit to keep source untouched.

---

## 3. Lighthouse Baseline Scores (`vite preview` at `http://127.0.0.1:4173/`)

### Mobile (`lighthouse http://127.0.0.1:4173/`)
- **Performance:** `72`
- **LCP:** `9.7s`
- **TBT:** `180ms`
- **CLS:** `0.012`
- *(Other Mobile scores: Accessibility `98`, Best Practices `92`, SEO `100`)*

### Desktop (`lighthouse http://127.0.0.1:4173/ --preset=desktop`)
- **Performance:** `79`
- **LCP:** `4.0s`
- **TBT:** `0ms`
- **CLS:** `0.054`
- *(Other Desktop scores: Accessibility `98`, Best Practices `92`, SEO `100`)*

---

## 4. Baseline Screenshot Coverage (`baseline-screenshots/`)

Visual baseline screenshots are stored locally in `baseline-screenshots/` (excluded from Git via `.gitignore`) across **11 routes × 3 viewports = 33 PNGs** (`360x800`, `768x1024`, `1280x800`):

- Public platform routes:
  - `/` (`landing__*.png`)
  - `/plans` (`plans__*.png`)
- All 9 game routes (captured under mocked local Playwright session/RPC routes with zero production writes):
  - `/play` (`problem-framing__*.png`)
  - `/games/training-evaluation` (`training-evaluation__*.png`)
  - `/games/reward-decision` (`reward-decision__*.png`)
  - `/games/behind-the-dots` (`behind-the-dots__*.png`)
  - `/games/crack-the-code` (`crack-the-code__*.png`)
  - `/games/decision-matrix` (`decision-matrix__*.png`)
  - `/games/investigation-file` (`investigation-file__*.png`)
  - `/games/team-performance` (`team-performance__*.png`)
  - `/games/profit-paradox` (`profit-paradox__*.png`)

Capture command executed against `vite preview` (`http://127.0.0.1:4173`):
```powershell
node "C:\Users\Kimo\.gemini\antigravity\brain\f4edb8a5-13a5-462c-8683-7a39f3d646f5\scratch\capture_baseline.mjs"
```
