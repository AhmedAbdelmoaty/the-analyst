# Technical Audit — Part 1 (`AUDIT_PART1.md`)

> **Scope & Ground Rules:** المراجعة دي **Read-Only** للجانب التقني فقط (Architecture, Functionality & Bugs, Performance, Security/Privacy/Child Safety, Code Quality). ما تمش تعديل أي ملف مصدر في المشروع.

---

## 1. Architecture Summary

### Tech Stack & Versions (`package.json`)
- **Frontend:** React `^18.3.1`, TypeScript `^5.8.3`, Vite `^5.4.19` (`@vitejs/plugin-react-swc`), React Router DOM `^6.30.1`.
- **Styling & UI:** Tailwind CSS `^3.4.17`, `@tailwindcss/typography`, Radix UI primitives + shadcn/ui, `framer-motion` `^12.23.26`, `gsap` `^3.15.0`, `lucide-react` `^0.462.0`, `@fontsource/cairo`.
- **State & Data Fetching:** `@tanstack/react-query` `^5.83.0` (مستخدم في `AdminStats`), React Context (`AuthContext`, `InstallContext`, `PFGameContext`, `RuntimeContext` لـ `training-evaluation`), `useReducer` / `localStorage` داخل الألعاب.
- **Backend & DB:** Supabase (`@supabase/supabase-js` `^2.98.0`) — Auth (Phone + Password + Email للأدمن), PostgreSQL + RLS + SQL RPCs (`track_visit`, `track_round_event`, `my_game_access`, `event_*`, `admin_*`), وDeno Edge Functions (`phone-auth`, `paymob-checkout`, `paymob-webhook`, `paymob-subscription`, `paymob-reconcile`).
- **Migrations:** مساران تاريخيان للـ migrations في الريبو (`drizzle/migrations/0000`–`0022` مع `drizzle-orm`/`drizzle-kit` و`supabase/migrations/`).
- **Audio, Charts & Exports:** `howler` `^2.2.4`, Web Audio API, `HTMLAudioElement`, `recharts` `^2.15.4`, `exceljs` `^4.4.0`, `html-to-image` `^1.11.13`.
- **PWA & Build/Test Tooling:** `vite-plugin-pwa` `^0.21.2` (`generateSW`), `eslint` `^9.32.0`, `tsx` `^4.23.15`, `@playwright/test` `^1.64.1` (المثبت `1.65.2`)، واختبارات Bun (`bun:test`).

### Entry Points, Routing & Data Flow
- **Entry:** `index.html` → `src/main.tsx` (ينادي `registerAppWorker()`) → `src/App.tsx`.
- **Public Routes:** `/`, `/login`, `/signup`, `/forgot-password` (`Landing` + `PlayerAuth`), `/plans` (`PlanChoice`), `/privacy`, `/terms`, `/subscription`, `/subscription/return`, `/checkout/paymob/payment/success`, `/api/acceptance/post_pay`.
- **Protected Player Routes (`RequireProfile`):** `/app` (`AppEntry` → `InstallPrompt` أو `Games`), `/subscription/summary`, `/play` (`problem-framing`), `/games/training-evaluation`, `/event/offer`, والـ 7 ألعاب الباقية محمية بـ `RequireProfile` + `<GameGate>` (يفحص `my_game_access` RPC؛ حالياً `paid_game_enforcement` متقفل افتراضياً على السيرفر، لكن `Games.tsx` بيقفل الكروت اللي فيها `locked: true` بـ `Coming Soon` لغير الأدمن).
- **Admin Routes:** `/admin/login`, `/admin/board-9k2x`, `/admin/stats`, `/admin/payments`, `/event/arena`, `/admin/event-arena`, `/admin/event-dashboard` (مقيدة بـ `isAdmin` / `AdminGate` عبر `user_roles` و`admin_*` RPCs).
- **Main User Journey:**
  1. الزائر يدخل `/` (`Landing`) → يتصفح `GameShowcase` (من `GAME_CATALOG`) → يختار لعبة فيتحفظ اختياره في `sessionStorage`/`localStorage` (`selectGame`) أو ينزل لقسم الحساب.
  2. التسجيل في `PlayerAuth` (`phone-auth` Edge Function) بالاسم، رقم واتساب، الإيميل، كلمة المرور، الشركة، والقسم → تأكيد OTP عبر ChakraHQ WhatsApp (أو fallback بعد 45 ثانية بدون OTP!).
  3. بعد الدخول يتم التوجيه إلى `/app` (`AppEntry` → `Games` Hub) أو `/plans` في أول مرة (`onboardingFor`).
  4. اللاعب يختار لعبة من `GAME_CATALOG`: الألعاب المبنية بـ React تحفظ تقدمها محلياً في `localStorage` بمفتاح مرتبط بـ `user.id`، بينما ألعاب الـ iframe (`crack-the-code`, `decision-matrix`, `investigation-file`) تستقبل `userId` عبر `iframe.name` وتتواصل مع `IframeGameShell` عبر `postMessage`.
  5. فقط `problem-framing` و`reward-decision` (v3 disabled حالياً) بيبعتوا أحداث الجولات لـ `track_round_event`، و`training-evaluation` بتسجل وقتها في `event_*` RPCs وقت الإيفنت؛ باقي الألعاب حفظها محلي بالكامل في المتصفح ومش بتتزامن بين الأجهزة.

---

## 2. Games Inventory Table

> **ملاحظة مهمة عن الفئة المستهدفة:** بالرغم من أن وصف المراجعة يفترض موقعاً تعليمياً للأطفال/الطلبة والمدرسين وأولياء الأمور، الكود الفعلي ومحتوى المنصة (`src/features/discovery/catalog.ts`, `src/pages/PlayerAuth.tsx`, `src/features/event/EventOffer.tsx`) مصمم لجمهور **بالغ / شركات وموظفي HR وL&D وBI** (تحليل مبيعات، ميزانيات تدريب، CRM، تقييم موظفين، تسجيل باسم الشركة والقسم). الجدول يوضح الفئة المناسبة فعلياً لكل لعبة بناءً على محتواها، وتأثير غياب ضوابط الأطفال في قسم Security.

| Game (AR / ID) | Subject | Target Age / Grade (Actual vs Brief) | Files | One-line Description |
|---|---|---|---|---|
| **اسأل صح** (`problem-framing`) | صياغة المشكلات وتحليل السبب الجذري | بالغين / جامعيين (أعمال ومبيعات) — مناسب تعليمياً +15 بمرافقة | `src/pages/GameRoute.tsx`, `src/pages/Index.tsx`, `src/contexts/PFGameContext.tsx`, `src/components/game/*`, `src/lib/pf-*` | تحقيق تفاعلي عن انخفاض مبيعات متجر VELARO: حوار متفرع + تجميع أدلة + صياغة المشكلة وإرسال إيميل تحت مؤقت 7 دقائق. |
| **تقييم التدريب** (`training-evaluation`) | تحليل البيانات وتحيّز العيّنة (Sampling Bias) | بالغين / HR & L&D — غير مصنف للأطفال | `src/features/event/TrainingEvaluationRoute.tsx`, `src/features/training-evaluation/*` | قصة موظف HR بيحلل استبيان تدريب قبل تجديد ميزانية خلال دقيقتين (ومشاهد سيارة/سايس) لاكتشاف انحياز المستجيبين. |
| **قرار التكريم** (`reward-decision`) | الإحصاء الوصفي (المتوسط، الوسيط، التشتت) | بالغين / إداريين — مناسب تعليمياً +14 كتمثيل إحصائي | `src/pages/RewardDecisionRoute.tsx`, `src/features/reward-decision/*` | التحقيق في مكافأة فريقي مبيعات باستخدام أدوات إحصائية (المتوسط مقابل الوسيط) ومستندات القضية قبل اجتماع الحسم. |
| **ورا النقط** (`behind-the-dots`) | الارتباط الإحصائي (Scatter Plots & Correlation) | مناسب من +11 (إعدادي/ثانوي) حتى البالغين | `src/pages/BehindTheDotsRoute.tsx`, `src/features/behind-the-dots/*`, `public/assets/behind-dots/*` | مساعدة «ليلى» صاحبة عربية الآيس كريم في قراءة 4 رسوم انتشار (20 ثانية و3 قلوب) قبل مطاردة «جليتش» واختيار خطة الغد. |
| **الشفرة الأخيرة** (`crack-the-code`) | المنطق والاستنتاج الرياضي | مناسب من +10 (ابتدائي متقدم/إعدادي) حتى البالغين | `src/pages/CrackTheCodeRoute.tsx`, `public/crack-the-code/*` | لعبة iframe من 3 خزائن (Mastermind/منطق أرقام) لفك شفرات من 3 أرقام باستخدام الأدلة وأدوات التحديد والملاحظات. |
| **مصفوفة القرار** (`decision-matrix`) | المفاضلة، بيانات التسويق، واتخاذ القرار | بالغين / تسويق وأعمال (مناسب +15) | `src/pages/DecisionMatrixRoute.tsx`, `public/decision-matrix/*` | لعبة iframe من قضيتين داخل غرفة اجتماعات لجمع أدلة الفريق ومطابقة بيانات CRM/الإنفاق وحل مصفوفة القرار. |
| **ملف تحت التحقيق** (`investigation-file`) | مفارقة سمبسون (Simpson's Paradox) في الترقيات | بالغين / HR & Finance (مناسب +15) | `src/pages/InvestigationFileRoute.tsx`, `public/investigation-file/*` | لعبة iframe تفاعلية لمقارنة سجلات ترقية الموظفين وتعديل نسب Junior/Senior في معمل محاكاة لكشف مفارقة سمبسون. |
| **أداء الفريق** (`team-performance`) | مفارقة سمبسون في تقييم أداء الفرق | بالغين / إداريين (مناسب +14) | `src/pages/TeamPerformanceRoute.tsx`, `src/features/team-performance/TeamPerformanceGame.tsx` | تجربة قصيرة تفاعلية تكشف ليه فريق نسبته الإجمالية 59% أفضل فعلياً في كل مستوى صعوبة من فريق 80%. |
| **مفارقة الربح** (`profit-paradox`) | المتوسط المرجّح وتوزيع الإيرادات (Revenue Mix) | بالغين / مالية وأعمال (مناسب +16) | `src/pages/ProfitParadoxRoute.tsx`, `src/features/profit-paradox/*` | لعبة من 5 مراحل تفاعلية لبناء مقارنة إيرادات منتجين (Premium/Basic) وشرح نزول هامش الشركة رغم تحسن هامش كل منتج. |

---

## 3. Command Results (Actual Runs)

| Check | Command | Status | Real Output Summary |
|---|---|---|---|
| **Dependency Install** | `npm install --no-package-lock --no-fund` | PASS (after retry) | الأولى وقعت `ECONNRESET`؛ التانية ثبتت `765 packages` في `59s`. (الريبو فيه `bun.lock` بس مفيش `package-lock.json` و`bun` مش متثبت محلياً). |
| **TypeScript (App)** | `npx tsc -p tsconfig.app.json --noEmit` | PASS | `exit 0` — بدون أخطاء. |
| **TypeScript (Node)** | `npx tsc -p tsconfig.node.json --noEmit` | PASS | `exit 0` — بدون أخطاء. |
| **Lint** | `npm run lint` | **FAIL** | `exit 1` — **47 problems (12 errors, 35 warnings)**: `no-explicit-any` في `AuthContext.tsx` (3), `phone-auth/index.ts` (3), `tests/round-persistence.test.ts` (4)؛ `prefer-spread` في `metaPixel.ts:21`؛ `no-constant-binary-expression` في `dev/reward-decision-preview.tsx:57`؛ و35 warning (`react-hooks/exhaustive-deps`, `react-refresh/only-export-components`). |
| **Build** | `npm run build` | **FAIL (sandbox) / PASS (unsandboxed)** | جوه sandbox فشل بتحميل native binding لـ `@swc/core`؛ برا sandbox نجح في `11.39s` (`3141 modules`). **تحذير حجم:** `index-Cq4uGXi_.js` طلع **1,127.54 kB** (`333.53 kB` gzip)، `exceljs.min` **938.57 kB**، صورة `rd-a08-sherif-final-directions-P.png` **2,080.52 kB**، وحجم `dist/` الإجمالي **160.06 MB** (`public/` = **137.93 MB**). كمان عدّل ملفين متتبعين في Git (`sw.js`, `workbox-49c7e802.js`) لأن `swDest: 'sw.js'` بيكتب في root المشروع بدل `dist/` (تم استرجاعهم بـ `git checkout`). |
| **Default Tests** | `npm test` (`behind-the-dots-v6` + `audio`) | PASS | `12/12` passed (`331ms`). |
| **Crack the Code Tests** | `npm --prefix tests/crack-the-code test` & `node tests/crack-the-code-save-migration.test.cjs` | PASS | كلها نجحت (13 suite + 7 mandatory validations + save migration). |
| **Node/TSX Unit Tests** | `npx tsx --test` (11 ملف `.test.mts/.mjs`) + `decision-matrix` + `investigation-file` | **FAIL (partial)** | من الـ 11 ملف (`profit-paradox`, `problem-framing-lock`, `training-evaluation-lock`, `game-progress`, إلخ): **30/30 pass**. لكن `decision-matrix-integration.test.mjs` فشل في `1/15` (`9 !== 8` بسبب زيادة الكتالوج لـ 9 ألعاب)، و`tests/behind-the-dots-v5.test.mts` فشل `3/5` (توقعات V5 قديمة قصاد محرك V6). |
| **Full Bun Suite (20 files)** | `npm exec --yes --package=bun -- bun test ...` | **FAIL** | **153 pass, 14 fail, 1 error** (660 assertions في 42s): فشل في `behind-the-dots.test.ts` (4), `entitlement.test.ts` (2), `discovery-journey.test.ts` (1), `hr-cafe-event.test.ts` (1), `paymob.test.ts` (1 — `PAYMENT_UI_ENABLED` طلعت `true`), `reward-decision-cinematic.test.ts` (1 — 74 بدل 68), `reward-decision-v2.test.ts` (1), `user-profiling.test.ts` (2 منهم timeout 35s مع ExcelJS), وerror في `hr-cafe-live-ranking.test.ts` (يحتاج `EVENT_TEST_PGHOST=/tmp/...`). |
| **E2E Playwright Tests** | `npm run test:e2e` | SKIPPED | ما اتشغلش كامل لتجنب التفاعل مع Live Supabase وغياب حسابات test معزولة؛ تم تشغيل فحص Playwright smoke مخصص محلياً على `vite preview` لـ 6 مسارات. |
| **Playwright Smoke (`vite preview`)** | فحص متصفح Chrome على `127.0.0.1:4173` | **ERRORS FOUND** | `/`, `/plans`, `/login`: خطأ console متكرر `The script has an unsupported MIME type ('text/html')` (بسبب غياب `/sw.js` من `dist/`). `/crack-the-code/index.html`: خطأ 404 في التحميل الأول لكن اللعب وفك الخزنة الأولى بالكود `352` اشتغل وظهرت نافذة الفوز بنجاح. `/decision-matrix/index.html` و`/investigation-file/index.html`: بدون أخطاء console. |
| **Security Audit** | `npm audit` | **VULNERABILITIES** | `npm install` بلّغ عن **15 vulnerabilities (12 moderate, 3 high)**؛ و`npm audit` المستقل (بدون `package-lock.json`) بلّغ عن **34 vulnerabilities (1 low, 23 moderate, 9 high, 1 critical)** منها `@remix-run/router` / `react-router-dom` (moderate open redirect), `zod` (high DoS), `exceljs`/`uuid` (moderate), و`cross-spawn` / `esbuild` / `postcss` / `ws`. |
| **Lighthouse (Mobile)** | `lighthouse http://127.0.0.1:4173/` | **Perf 72** | Accessibility `98`, Best Practices `92`, SEO `100`. **FCP:** `0.9s`, **LCP:** `9.7s`, **TBT:** `180ms`, **CLS:** `0.012`, **SI:** `2.7s`, **TTI:** `10.3s`, Payload: `5,696 KiB`. |
| **Lighthouse (Desktop)** | `lighthouse http://127.0.0.1:4173/ --preset=desktop` | **Perf 79** | Accessibility `98`, Best Practices `92`, SEO `100`. **FCP:** `0.3s`, **LCP:** `4.0s`, **TBT:** `0ms`, **CLS:** `0.054`, **SI:** `0.8s`. |

---

## 4. Findings Table

| ID | Area | Severity | Description | Evidence (`file:line` / Repro) | Impact | Suggested Fix | Effort |
|---|---|---|---|---|---|---|---|
| **T-01** | Security / Auth | **High** | ألعاب الـ iframe الثلاثة ملفات static في `public/`، وتفتح مباشرة من المتصفح بدون أي تحقق من الجلسة أو `GameGate`، وتشتغل باسم `'guest'` لو اتفتحت بره الـ shell. | `public/crack-the-code/game.js:14`, `public/decision-matrix/app.js:5`, `public/investigation-file/js/investigation.mjs:19`, `src/App.tsx:91-93` | أي مستخدم (حتى غير مسجل أو غير مشترك لما يتفعل الدفع) يقدر يلعب الـ 3 ألعاب مجاناً عبر رابطها المباشر. | نقل الملفات لمسار محمي / Edge-signed URL أو تحميل الألعاب كـ Vite chunks داخل React routes المحمية، أو التحقق من `window.parent` + token. | L |
| **T-02** | Security / Auth | **High** | مسار `signup_fallback` بيسمح بتأكيد ملكية أي رقم تليفون (`phone_confirm: true`) بكلمة السر بس بعد **45 ثانية** أو عند فشل مزود الواتساب **بدون OTP**. وكمان `clientIp()` بتثق في headers قابلة للتزوير (`cf-connecting-ip`, `x-forwarded-for`) بحدود 5000/ساعة. | `supabase/functions/phone-auth/index.ts:19-27, 61-63, 261-292`, `src/pages/PlayerAuth.tsx:90-100, 287-290` | أي شخص يقدر يسجل برقم تليفون غيره ويفعّل الحساب بعد 45 ثانية بدون ما يملك الرقم، أو يقفل الرقم كـ `account_pending`. | قصر الـ fallback على وضع طوارئ إداري مؤقت أو إزالة التفعيل التلقائي للأرقام غير المؤكدة بعد الإيفنت، والاعتماد على IP المصدر الحقيقي للـ edge proxy. | M |
| **T-03** | Privacy / Child Safety | **High** | غياب أي Age Gate أو موافقة ولي أمر (COPPA / GDPR-K) لو الموقع مستهدف لطلاب/أطفال؛ التسجيل بيجمع الاسم، الموبايل، الإيميل، الشركة، القسم، ويشغّل GA4 بدون consent وMeta Pixel (`CompleteRegistration`). | `index.html:5-45`, `src/pages/PlayerAuth.tsx:152, 256-264`, `src/lib/metaPixel.ts:26-29`, `src/pages/Privacy.tsx:1-42` | مخالفة لوائح خصوصية الأطفال (COPPA/GDPR-K) إذا استخدمه قُصّر؛ وكمان GA4 بيحمّل حتى في دول EU اللي تشترط موافقة مسبقة. | إضافة age-gate/موافقة ولي أمر أو توضيح السن القانوني في الشروط، وربط GA4 بنفس آلية الموافقة/إزالة تتبع الإعلانات لو للطلبة. | M |
| **T-04** | Security (XSS / Injection) | **High** | تصدير Excel في داشبورد الإيفنت بيكتب مدخلات المستخدم (`full_name`, `phone`, `email`, `company_name`) مباشرة بدون تعقيم `safeText()` عكس باقي المنصة. | `src/features/event/AdminEventArena.tsx:33, 39` مقابل `src/lib/analytics/export.ts:6-8, 22` | ثغرة CSV/Excel Formula Injection لو مسجل كتب `=cmd|...` أو `=HYPERLINK(...)` في اسمه أو اسم شركته. | إعادة استخدام `downloadXlsx` / `safeText` من `src/lib/analytics/export.ts` وتنظيف `URL.revokeObjectURL` في `AdminEventArena.tsx:41`. | S |
| **T-05** | Security / Trust & Config Drift | **High** | تقييم السيرفر بيعتمد على payload مبعوت من المتصفح بدون إثبات لعب فعلي؛ 7 من 9 ألعاب محلية بالكامل؛ والأهم: `PAYMENT_UI_ENABLED = true` في الكود عكس الموثق في `README.md` و`CURRENT_STATE.md`. | `drizzle/migrations/0006_round_start_order_fix.sql:45-62`, `src/features/subscription/paymentApi.ts:5`, `tests/paymob.test.ts:85`, `README.md:65` | أي لاعب مسجل يقدر يزور نتيجة فوز لنفسه في DB؛ وتفعيل `PAYMENT_UI_ENABLED` بالخطأ بيفعل زر الدفع قبل موافقة الإطلاق. | فصل `PAYMENT_UI_ENABLED` لمتغير بيئة واضح/إرجاعه `false` لحين الاعتماد، وعدم الاعتماد على `server_outcome` في منح جوائز بدون تحقق مستقل. | M |
| **T-06** | Performance | **High** | حجم الباندل الرئيسي `1,127.54 kB` (`333.53 kB` gzip) وأصول `public/` حجمها `137.93 MB` (`dist/` = `160.06 MB`) مع صور ضخمة غير مضغوطة ومصدر Sprite Sheets جوه `public/`. | `vite build` output (`dist/assets/index-Cq4uGXi_.js`), `public/game-audio/bgm.mp3` (6.5 MB), `public/assets/behind-dots/market-v5.png` (2.49 MB), `rd-a08-sherif-final-directions-P.png` (2.08 MB), `Lighthouse Mobile LCP: 9.7s` | بطء شديد في التحميل على الموبايل والشبكات الضعيفة (LCP 9.7s، Payload 5.7 MB في الهبوط فقط) واستهلاك باقة عالي. | عمل `manualChunks` في Vite، إزالة مجلدات `source/` من `public/`، تحويل الـ PNG والـ WAV لـ WebP/OPUS/MP3 مضغوط، وتحميل كروت الألعاب بصور thumbnail صغيرة. | L |
| **T-07** | Functionality / Build (PWA) | **High** | ملف الـ Service Worker `sw.js` بيتولد في root الريبو مش جوه `dist/` وبقائمة `globPatterns: []` (0 entries)، مما يسبب خطأ MIME على كل مسارات الإنتاج ويلغي الـ offline caching. | `vite.config.ts:15-17`, Playwright console error على `/`, `/plans`, `/login`: `The script has an unsupported MIME type ('text/html')` | الـ PWA worker بيفشل يتسجل في البناء الفعلي (`dist/` مفيهاش `sw.js`)، وتجربة Offline مش شغالة أصلاً. | نقل مسار `swDest` ليبقى الناتج جوه `dist/sw.js` ومراجعة `navigateFallback` و`globPatterns`، وإزالة `sw.js`/`workbox-*.js` من Git root. | S |
| **T-08** | Functionality / State | **High** | دالة `getGameProgress()` ناقصاها 3 ألعاب (`training-evaluation`, `team-performance`, `profit-paradox`)، وكمان مسار `/games/training-evaluation` في `App.tsx` مفيهوش `<GameGate>` ولا فحص `locked`. | `src/features/discovery/progress.ts:100-114`, `src/App.tsx:84`, `src/features/discovery/catalog.ts:8` | الألعاب التلاتة دايماً بتظهر "ابدأ اللعب" في `/app` حتى لو مكتملة؛ والرابط المباشر `/games/training-evaluation` مفتوح لأي مسجل رغم إنه مقفول في الكتالوج. | إضافة الحالات التلاتة في `getGameProgress`، وتطبيق قفل/حماية موحدة على مستوى الـ route مش بس كارت الـ Hub. | S |
| **T-09** | Performance / Memory Leak | **Medium** | ملف `pf-pause.ts` بيعمل monkey-patch عالمي لـ `setTimeout`/`setInterval`/`HTMLMediaElement.prototype.play`/`AudioContext` أول ما `/play` يفتح، ومش بيرجعهم أبداً عند الخروج، وبيجمع كل عناصر الميديا في `Set` للأبد. | `src/lib/pf-pause.ts:68-98` | تسريب ذاكرة لعناصر Audio/Video وسلوك مؤقتات غير متوقع لباقي ألعاب وتابات الـ SPA بعد زيارة `/play`. | استبدال الـ global monkey-patching بـ timer/audio controller محلي جوه `PFGameContext` زي نمط `training-evaluation/runtime.tsx`. | M |
| **T-10** | Performance / Runtime | **Medium** | `useActiveTimer` في `training-evaluation` بيشغّل `setInterval` كل `100ms` وبيعمل `JSON.stringify` + `localStorage.setItem` + `setRun` لكل حالة اللعبة 10–30 مرة في الثانية. | `src/features/training-evaluation/runtime.tsx:20-24, 83-88`, `src/features/training-evaluation/Game.tsx:60, 65-69, 192` | ضغط CPU متواصل وتقطيع (jank) في الأنيميشن والصوت على الموبايلات الضعيفة بسبب إعادة تصيير `ActiveGame` (610 سطر) كل 100ms. | فصل عداد الوقت في state/ref مستقل أو `requestAnimationFrame` للعرض فقط، وحفظ `localStorage` كل 1–2 ثانية وعند التوقف/الخروج. | M |
| **T-11** | Code Quality / Tests & CI | **Medium** | مفيش CI/CD (`.github/workflows` غائبة)؛ `npm run lint` بيفشل بـ 12 خطأ؛ `npm test` بيغطي ملفين بس؛ والاختبارات الكاملة فيها **18 فشل** عبر `bun test` و`node --test` بسبب test drift وتغير الأصول. | `eslint` output (12 errors, 35 warnings), `tests/decision-matrix-integration.test.mjs:67`, `tests/behind-the-dots-v5.test.mts`, `tests/reward-decision-cinematic.test.ts:26`, `tests/reward-decision-v2.test.ts:165` | التغييرات الجديدة بتكسر عقود قديمة والـ CI مش بيوقف الـ regressions؛ وتحديث الأصول/الكتالوج بيسيب اختبارات مكسورة. | إعداد GitHub Actions workflow لتشغيل `tsc` + `lint` + `build` + كل اختبارات Bun/Node، وتحديث أو إزالة الاختبارات المتقادمة (V5). | M |
| **T-12** | Security / Functionality | **Medium** | صفحة `/admin/login` بتعرض زر `إنشاء حساب جديد` (`signup` بالإيميل) لأي زائر عام؛ وكمان `VoucherBadge` بيفتح Realtime channel وRPC على كل صفحة لأي مستخدم مسجل، وفيه warning `exhaustive-deps`. | `src/pages/AdminLogin.tsx:13, 36-46, 92-98`, `src/features/event/VoucherBadge.tsx:12, 17-22`, `src/App.tsx:63` | زيادة سطح الهجوم لإنشاء حسابات Auth على مسار الأدمن (رغم إن `user_roles` محمي في DB)، وحمل websocket/RPC غير ضروري على كل مستخدم خارج الإيفنت. | إزالة زر إنشاء حساب من `/admin/login` (التكوين من لوحة Supabase)، وتحميل `VoucherBadge` / اشتراك الإيفنت بشرط وجود إيفنت نشط فقط. | S |
| **T-13** | Functionality / Audio & UX | **Medium** | ألعاب `TeamPerformanceGame` و`ProfitParadoxGame` بتنشئ `new Audio(...)` أو `AudioContext` عالمي بدون إيقافه عند الـ pause/unmount، وكذا لعبة بتستخدم `window.confirm()` كحاجز متصفح. | `src/features/team-performance/TeamPerformanceGame.tsx:10-16, 190`, `src/features/profit-paradox/ProfitParadoxGame.tsx:56-78, 96-98`, `RewardDecisionGame.tsx:232`, `EventArena.tsx:45` | استمرار الصوت بعد الخروج من اللعبة أو الـ pause في بعض الحالات، وتجربة تأكيد إعادة التشغيل بتعلق الـ main thread بـ `window.confirm`. | توحيد مدير صوتي بـ cleanup على `unmount`/`pause` واستبدال `window.confirm()` بـ Dialog موحد. | S |
| **T-14** | Code Quality / Architecture | **Medium** | تشتت معماري واضح: 9 ألعاب بـ 6 محركات حالة/حفظ/صوت مختلفة (منها 3 iframe بـ `innerHTML` خام)، وملفات ضخمة (`ActiveGame` 610، `BehindTheDotsGame` 583، `app.js` 1077، `investigation.mjs` 656 سطر)، وتكرار `any` في `AdminStats`/`GameFeedback` وأخطاء توثيق لعدد الألعاب (6 في `PlanChoice`, 8 في `GAME_REGISTRY`, 9 في `catalog`). | `src/features/training-evaluation/Game.tsx`, `src/features/behind-the-dots/BehindTheDotsGame.tsx`, `public/decision-matrix/app.js`, `src/pages/PlanChoice.tsx:36`, `docs/GAME_REGISTRY.md:1` | إضافة لعبة جديدة مكلف ومكرر (انظر القسم D أدناه)، وصعب ضمان سلوك موحد للـ pause والحفظ والصوت والـ rating. | توحيد `GameShell` قياسي لـ React (Lifecycle + Audio + Persistence + Pause + PostGameRating) وتقسيم الملفات الضخمة. | L |
| **T-15** | Performance / Standards & Deps | **Low** | `<meta charset="UTF-8">` جاي في سطر 46 بعد سكريبتات التتبع (Lighthouse `charset` fail)؛ `crack-the-code` بيحمل 4 عائلات Google Fonts خارجية؛ `NotFound.tsx` بيستخدم `<a href="/">` بدل `<Link>`؛ و`npm audit` فيه ثغرات اعتماديات (`react-router-dom`, `zod`, `exceljs`). | `index.html:4-46`, `public/crack-the-code/index.html:2`, `src/pages/NotFound.tsx:16`, `npm audit` output (15/34 vulns) | تحذيرات Lighthouse، بطء/فشل خطوط `crack-the-code` بدون نت، وإعادة تحميل كاملة عند 404. | نقل `<meta charset="UTF-8">` لأول سطر في `<head>`، استضافة الخطوط محلياً، استخدام `<Link to="/">`، وتوليد lockfile متسق مع تحديث التبعيات الآمن. | S |

---

## 5. Health Score (0–10)

| Dimension | Score | Justification |
|---|---|---|
| **Functionality** | **6.0 / 10** | تدفقات الألعاب المصممة (state reducers, save guards, audio-led dialogues) قوية وذكية في الألعاب الفردية، لكن وجود 18 اختبار فاشل، تعطل `sw.js` في `dist/`, غياب تقدم 3 ألعاب في Hub، ووجود `PAYMENT_UI_ENABLED = true` عكس التوثيق ينزل التقييم. |
| **Performance** | **4.5 / 10** | Lighthouse Mobile `72` لكن **LCP = 9.7s** و**TTI = 10.3s** وpayload الهبوط **5.7 MB**؛ الباندل الرئيسي `1.13 MB` وحجم `dist/` وصل `160 MB` مع صور PNG/WAV غير مضغوطة وتحديث `localStorage` كل `100ms` في `training-evaluation`. |
| **Security** | **5.5 / 10** | التصميم العام للـ RLS و`admin_*` RPCs وHMAC OTP كويس في السيرفر، لكن وجود static iframe games مفتوحة بدون auth/gate، و`signup_fallback` بدون OTP بعد 45s، وغياب formula sanitization في `AdminEventArena.tsx`، وغياب ضوابط COPPA/GDPR-K مع تحميل GA4 بدون consent ثغرات حقيقية. |
| **Code Quality** | **5.5 / 10** | TypeScript strict نسبياً (`tsc` ناجح)، لكن ESLint بيفشل بـ 12 خطأ، مفيش CI/CD، تكرار 6 أنماط معمارية للألعاب، ملفات ضخمة (500–1077 سطر)، وتضارب بين الكود والوثائق والاختبارات. |

---

## 6. Top 5 Technical Issues

1. **[T-06] تضخم الباندل والأصول (`160 MB` dist / `9.7s` Mobile LCP):** الباندل الرئيسي `1.13 MB` والهبوط بيحمل `5.7 MB` (بسبب صور غير مضغوطة زي `market-v5.png` 2.5 MB و`rd-a08-...png` 2.08 MB وملفات `source/` جوه `public/`).
2. **[T-01] تجاوز الحماية في ألعاب الـ iframe (`public/`):** الـ 3 ألعاب الثابتة متاحة مباشرة بدون `RequireProfile` أو `GameGate` عبر مساراتها في `public/` وبتشتغل كـ `guest`.
3. **[T-02 & T-03] فجوات التسجيل والخصوصية (`signup_fallback` + غياب ضوابط الأطفال/Consent):** تأكيد أرقام الموبايل بعد 45s بدون OTP يسمح بتأكيد أرقام الغير، مع غياب age-gate/parental consent وتحميل GA4 بدون موافقة مسبقة.
4. **[T-07 & T-08] تعطل الـ PWA worker في الإنتاج + نقص تتبع التقدم:** `sw.js` لا يُنسخ إلى `dist/` فيفشل التسجيل بخطأ `text/html` MIME في المتصفح؛ و`progress.ts` يتجاهل 3 ألعاب من الـ 9، و`/games/training-evaluation` بلا `GameGate`.
5. **[T-04 & T-05] أمان التصدير وثقة السيرفر (`AdminEventArena` + `PAYMENT_UI_ENABLED`):** تصدير XLSX في الإيفنت معرض لـ Excel formula injection، وتقييم السيرفر يثق في client payload، و`PAYMENT_UI_ENABLED = true` مناقض للتوثيق وكاسر للاختبار.

---

## 7. What's Already Good

- **TypeScript Compilation النظيف:** `tsc -p tsconfig.app.json` و`tsc -p tsconfig.node.json` بينجحوا بدون أي أخطاء.
- **حماية الـ Tab Ownership والحفظ الذكي في الألعاب الجديدة:** ألعاب زي `problem-framing`, `reward-decision`, و`training-evaluation` بتطبق `claimOwnership` بين التابات، وحفظ معزول لكل `userId` مع تحقق `zod` أو schema validation لعدم انهيار اللعبة مع الـ saves التالفة.
- **عزل `IframeGameShell` عبر `postMessage`:** التحقق الصارم من `event.origin === window.location.origin` و`event.source === frame.current?.contentWindow` ومنع الأوامر غير المعترف بيها (`src/components/game/IframeGameShell.tsx:30-39`).
- **الأمان في `paymob-*` Edge Functions و`analytics/export.ts`:** الدوال المالية (`docs/paymob` و`supabase/functions/paymob-*`) تتحقق من HMAC SHA-512 على 20 حقل، تعيد الاستعلام من Paymob، وتربط السعر والعملة والطلب في السيرفر؛ وتصدير `AdminStats` محمي بـ `safeText()` وdynamic import لـ `exceljs`.
- **تطبيق فعلي لحفظ الخصوصية في Meta Pixel:** Meta Pixel محجوب افتراضياً في دول الـ GDPR عبر فحص `/cdn-cgi/trace` ويفشل بأمان (`fail-closed`) لو الفحص متعطل.

---

## 8. How Hard Is It to Add a New Game? (Maintainability Note)

إضافة لعبة جديدة حالياً **متوسطة إلى عالية الصعوبة ومكلفة في التكرار**؛ رغم أن `GAME_REGISTRY.md` يذكر 3 خطوات فقط، فعلياً لازم تعدل وتكرر:
1. إضافة اللعبة في `src/features/discovery/catalog.ts` (`GAME_CATALOG`).
2. إضافة مسار محمي بـ `RequireProfile` + `GameGate` في `src/App.tsx`.
3. إضافة حالة خاصة داخل `switch (gameId)` في `src/features/discovery/progress.ts` (واللي منسية حالياً لآخر 3 ألعاب!).
4. إضافة ترجمات مراحلها ونتائجها في `src/features/admin-stats/labels.ts` وفي SQL (`track_round_event`) لو هتتتبع في الإحصائيات.
5. إعادة بناء نظام كامل للـ pause، الـ visibilitychange، كتم الصوت، الـ `localStorage` save schema، الـ `PlatformGameControls`، والـ `PostGameRating` لأن مفيش `useGameSession` أو `GameShell` موحد لـ React games.
6. تحديث الاختبارات التي تثبّت عدد الألعاب يدوياً (`tests/decision-matrix-integration.test.mjs`, `tests/discovery-journey.test.ts`, `tests/entitlement.test.ts`).

**النمط المقترح:** بناء `useGameSession(gameId, userId, initialState, validateFn)` + `<GameShell>` موحد يتولى تلقائياً: الحفظ المعزول بالمستخدم، قفل التاب، الإيقاف التلقائي عند `visibilitychange`، ربط `PlatformGameControls`، إحصائيات `trackRound`، وشاشة `PostGameRating`، وتسجيل الـ progress resolver جوه كائن تعريف اللعبة في الـ catalog نفسه بدل `switch` منفصل.

---

## 9. Coverage Note

### ما تم مراجعته وتنفيذه بالكامل:
- **Core Platform & Routing:** `package.json`, `vite.config.ts`, `index.html`, `eslint.config.js`, `src/main.tsx`, `src/App.tsx`, `src/contexts/AuthContext.tsx`, `src/pages/AppEntry.tsx`, `src/pages/Games.tsx`, `src/components/auth/Landing.tsx`, `src/pages/PlayerAuth.tsx`, `src/pages/AdminLogin.tsx`, `src/pages/PlanChoice.tsx`, `src/pages/NotFound.tsx`, `src/pages/Privacy.tsx`, `src/pages/Terms.tsx`.
- **Discovery, Entitlement, Payments & Event:** `src/features/discovery/*`, `src/features/entitlement/*`, `src/features/subscription/*`, `src/pages/PaymentReturn.tsx`, `src/features/event/*`, `src/features/profile/workProfile.ts`, `src/features/feedback/*`, `src/lib/registerAppWorker.ts`, `public/manifest.webmanifest`, `public/robots.txt`, `public/sitemap.xml`.
- **Analytics & Backend Edge/SQL:** `src/lib/analytics/*`, `src/components/analytics/VisitTracker.tsx`, `src/lib/metaPixel.ts`, `src/pages/AdminStats.tsx`, `src/pages/AdminBoard.tsx`, `supabase/functions/phone-auth/index.ts`, `supabase/functions/paymob-checkout/index.ts`, `supabase/functions/paymob-webhook/index.ts`, `drizzle/migrations/0006`, `0013`, `0018`.
- **All 9 Games:** مراجعة الكود الأساسي لمسارات البدء، الحفظ، التسجيل/التقييم، الإيقاف، الخروج، وإعادة اللعب في كل من الألعاب التسع (React + 3 standalone iframe games في `public/`).
- **Commands & Live Preview:** `npm install`, `tsc`, `eslint`, `vite build`, `npm audit`, كل اختبارات Node/TSX و20 ملف `bun test`، وفحص Playwright + Lighthouse Mobile & Desktop على `vite preview`.

### ما لم يتم تنفيذه أو مراجعته بالكامل (Skipped / Out of Scope for Read-Only):
- لم يتم تنفيذ `npm run test:e2e` أو تسجيل دخول حقيقي على Supabase لأن `.env` يتصل بالبيئة الحية (production) ولا توجد بيئة test معزولة.
- لم يتم تشغيل `tests/hr-cafe-live-ranking.test.ts` لأنه يتطلب PostgreSQL محلي على `/tmp/` (`EVENT_TEST_PGHOST`).
- لم يتم قراءة كل ملفات UI/CSS الفرعية في `src/components/ui/*` (shadcn) أو كل الـ 22 SQL migration سطراً بسطر، ولا كل نصوص الحوارات (`content.ts`, `script.ts`, `data.js`) لأن تقييم المحتوى التربوي والـ UX والـ Accessibility التفصيلي مخصص لـ **Part 2**.
