# خطة الإصلاح والتطوير — The Analyst (`FIX_ROADMAP.md`)

الخطة دي بتدمج كل نتائج المراجعة التقنية (`AUDIT_PART1.md` — `T-01`..`T-15`) ومراجعة التعليم والـ UI/UX والـ Accessibility والـ SEO (`AUDIT_PART2.md` — `P-01`..`P-06`, `U-01`..`U-05`, `A-01`..`A-03`, `S-01`..`S-02`) في Batches صغيرة ومستقلة (كل Batch = PR/Commit واحد واضح)، مترتبة حسب الأولوية المطلوبة:
1. **Critical bugs**
2. **Accessibility & child-safety**
3. **UX / pedagogy improvements**
4. **Performance**
5. **Refactoring**
6. **Nice-to-haves**

> [!IMPORTANT]
> الخطة دي للمراجعة والموافقة فقط. مفيش أي ملف كود اتعدل. بعد ما تختار الـ Batches اللي عايز تبدأ بيها هننفذها واحدة بواحدة مع الـ checks بتاعت كل Batch.

---

## 1. Critical bugs

### Batch C-1 — إصلاح فشل Service Worker (`sw.js`) في الإنتاج و`dist/`
- **IDs المعالجة:** `T-07`
- **Scope:** تصحيح إعدادات `vite-plugin-pwa` في `vite.config.ts` بحيث الـ Service Worker يطلع جوا `dist/` (مش في root الريبو مع `globPatterns: []`) ويتطابق مسار التسجيل في `src/lib/registerAppWorker.ts` عشان يتشال خطأ `The script has an unsupported MIME type ('text/html')` من الكونسول على `/`, `/plans`, `/login`.
- **Files affected:**
  - `vite.config.ts`
  - `src/lib/registerAppWorker.ts`
- **Risk:** Low–Medium (ممكن يأثر على cache القديم للـ PWA عند المستخدمين الحاليين، فلازم `cleanupOutdatedCaches: true` واختبار preview بعد البيلد).
- **How to test:**
  - تشغيل `npm run build` والتأكد إن `dist/sw.js` اتبنى وإن `git status` مش بيعدل `sw.js` في root بالخطأ.
  - تشغيل `vite preview` وفتح `/`, `/plans`, `/login` بالـ Playwright والتأكد إن الـ Console مفيهوش أي `ServiceWorker` / `MIME type` error.

---

### Batch C-2 — حماية بوابة الألعاب وحل تعارض التقدم + بوابة `/games/training-evaluation`
- **IDs المعالجة:** `T-01` (جزئي للـ routing/gate)، `T-08`
- **Scope:**
  1. تغليف `/games/training-evaluation` بـ `<GameGate>` (أو توضيح ربطها بالـ `RequireProfile` / `event` status) في `src/App.tsx` بدل ترك المسار مفتوح مباشرة بدون gate.
  2. تحديث `src/features/discovery/progress.ts` عشان يشمل الـ 3 ألعاب الناقصة (`training-evaluation`, `team-performance`, `profit-paradox`) ويحل توحيد عداد الألعاب (بدل ما UI و`PlanChoice.tsx` يقولوا "ست" والـ `catalog.ts` فيه 9).
  3. توحيد حماية الـ iframe games (`public/crack-the-code/`, `public/decision-matrix/`, `public/investigation-file/`) عبر parent gate أو التحقق من `window.opener` / session token بدل الاعتماد على فتحها مباشر كـ `guest`.
- **Files affected:**
  - `src/App.tsx`
  - `src/features/discovery/progress.ts`
  - `src/features/discovery/catalog.ts`
  - `src/components/game/IframeGameShell.tsx`
  - `public/crack-the-code/game.js`, `public/decision-matrix/app.js`, `public/investigation-file/js/investigation.mjs`
- **Risk:** High (بيلمس مسار دخول الألعاب والتقدم المحفوظ؛ محتاج الحفاظ على التوافق مع حدث HR Café في `TrainingEvaluationRoute.tsx` وعدم كسر روابط اللعب المباشرة المصرح بها).
- **How to test:**
  - اختبار فتح `/games/training-evaluation` و`/crack-the-code/index.html` بدون session وتسجيل سلوك التوجيه.
  - تشغيل `npx tsc -p tsconfig.app.json --noEmit` وفحص `progress.ts` عبر unit test للـ 9 ألعاب.

---

### Batch C-3 — تأمين بوابة التسجيل (`phone-auth` + `AdminLogin` + Excel Export Sanitization)
- **IDs المعالجة:** `T-02`, `T-04`, `T-12` (جزئي للـ AdminLogin)
- **Scope:**
  1. في `supabase/functions/phone-auth/index.ts` و`src/pages/PlayerAuth.tsx`: إزالة أو تقنين `signup_fallback` بحيث ميتعملش `phone_confirm: true` تلقائياً بعد 45 ثانية بدون OTP حقيقي، وتشديد `clientIp()` (عدم الثقة العمياء في headers قابلة للتزوير) ومراجعة rate limit (بدل `5000/hr`).
  2. في `src/features/event/AdminEventArena.tsx`: تمرير كل نصوص المستخدمين (`name`, `company`, `department`, `title`, `phone`, `voucher`) جوا `safeText()` من `src/lib/analytics/export.ts` لمنع Excel Formula Injection (`=`, `+`, `-`, `@`) وعمل `URL.revokeObjectURL()` بعد التحميل.
  3. في `src/pages/AdminLogin.tsx`: إخفاء/تعطيل زر الـ `signup` العام لـ admin خلف feature flag أو إزالته تماماً من الـ client.
- **Files affected:**
  - `supabase/functions/phone-auth/index.ts`
  - `src/pages/PlayerAuth.tsx`
  - `src/features/event/AdminEventArena.tsx`
  - `src/lib/analytics/export.ts`
  - `src/pages/AdminLogin.tsx`
- **Risk:** Critical (Auth + Edge Function + Admin Export؛ تطبيق تغييرات `supabase/functions/phone-auth` بيتطلب مراجعة صريحة قبل أي deploy لأن تعديل الـ Edge Function لو اتنشر هيغير مسار دخول المستخدمين).
- **How to test:**
  - اختبار unit للـ `safeText()` مع مدخلات `=CMD(...)` و`+1234` في تصدير Excel.
  - مراجعة مسار `phone-auth` محلياً أو عبر Supabase CLI test بدون لمس production.
  - تشغيل `npx tsc -p tsconfig.app.json --noEmit` و`npm test`.

---

### Batch C-4 — توحيد حالة الدفع (`PAYMENT_UI_ENABLED`) وإصلاح الفشل الصامت في الاختبارات والنتائج
- **IDs المعالجة:** `T-05`, `T-11` (الاختبارات الفاشلة), `P-06`
- **Scope:**
  1. حسم تعارض `PAYMENT_UI_ENABLED` في `src/features/subscription/paymentApi.ts` مع `README.md` و`tests/paymob.test.ts:85`.
  2. إصلاح الاختبارات الفاشلة الحالية في التست سويت: `tests/decision-matrix-integration.test.mjs:67` (`9 !== 8`)، وفشل `tests/behind-the-dots-v5.test.mts`، واختبارات الـ Bun الفاشلة (14 fail + 1 error) أو تحديث الاختبارات/الكود لو مواصفات المحتوى اتغيرت.
  3. إصلاح حفظ النتيجة في `src/components/screens/ResultScreen.tsx:110` عشان ميوقفش الحفظ في `completed_players` لما `profile.last_name` يبقى فاضي.
  4. إصلاح نسبة النجاح في `src/features/reward-decision/components/GameResults.tsx:41,50` عشان متظهرش `0%` رغم وجود `data-score="35"`.
- **Files affected:**
  - `src/features/subscription/paymentApi.ts`
  - `README.md` (أو `tests/paymob.test.ts`)
  - `src/components/screens/ResultScreen.tsx`
  - `src/features/reward-decision/components/GameResults.tsx`
  - ملفات الاختبارات المتأثرة في `tests/`
- **Risk:** Medium–High (`PAYMENT_UI_ENABLED` مرتبط بـ UI الاشتراكات في الإنتاج؛ لا ينشر بدون تأكيد حالة Paymob).
- **How to test:**
  - تشغيل `npm test` + `node --test tests/decision-matrix-integration.test.mjs tests/investigation-file-integration.test.mjs tests/investigation-file-checkpoint.test.mjs` + `npx tsx --test tests/behind-the-dots-v5.test.mts` + Bun suite والتأكد من `0 failed`.
  - اختبار شاشة نتائج `RewardDecision` و`ResultScreen` بحساب مستخدم بدون `last_name`.

---

### Batch C-5 — إصلاح إغلاق الصوت، تسريب `pf-pause.ts`، وحالة `VoucherBadge`
- **IDs المعالجة:** `T-09`, `T-12` (جزئي لـ `VoucherBadge`), `T-13`
- **Scope:**
  1. إصلاح `src/lib/pf-pause.ts:68-98` بحيث يرجّع `setTimeout`/`setInterval`/`HTMLMediaElement.prototype.play`/`AudioContext` لأصلهم عند الـ cleanup أو يعتمد على scope controller بدل global monkey-patching دائم بدون تنظيف `media` Set.
  2. تتبع وإغلاق الـ `Audio` و`AudioContext` في `TeamPerformanceGame.tsx`, `ProfitParadoxGame.tsx`, `RewardDecisionGame.tsx` عند unmount.
  3. إصلاح `useEffect` dependency (`status?.downloaded`) في `src/features/event/VoucherBadge.tsx` وعدم فتح Supabase Realtime subscription على كل المسارات العامة في `src/App.tsx:63` إلا للمستخدم المسجل في الـ event.
  4. استبدال `window.confirm()` المانع للخيط في `TeamPerformanceGame.tsx`, `RewardDecisionGame.tsx`, `BehindTheDotsGame.tsx`, `EventArena.tsx` بـ React Dialog غير مانع.
- **Files affected:**
  - `src/lib/pf-pause.ts`
  - `src/features/team-performance/TeamPerformanceGame.tsx`
  - `src/features/profit-paradox/ProfitParadoxGame.tsx`
  - `src/features/reward-decision/RewardDecisionGame.tsx`
  - `src/features/behind-the-dots/BehindTheDotsGame.tsx`
  - `src/features/event/EventArena.tsx`
  - `src/features/event/VoucherBadge.tsx`
  - `src/App.tsx`
- **Risk:** Medium (تعديل `pf-pause.ts` ممكن يأثر على إيقاف المؤقتات في Problem Framing أثناء الـ pause؛ يحتاج اختبار pause/resume).
- **How to test:**
  - فتح `/play` ثم الخروج منه ومراقبة عدم بقاء صوت شغال أو timer patches نشطة.
  - تشغيل `npm run lint` والتأكد من اختفاء تحذير `react-hooks/exhaustive-deps` في `VoucherBadge.tsx`.

---

## 2. Accessibility & child-safety

### Batch AC-1 — بوابة العمر (Age Gate) وموافقة الوالدين + إيقاف التتبع غير المشروط (COPPA / GDPR-K)
- **IDs المعالجة:** `T-03`, `P-01` (الجزء المتعلق بملاءمة السن والجمهور المستهدف)
- **Scope:**
  1. إضافة تصريح واضح بالجمهور المستهدف على `/` و`/privacy`؛ وإذا الموقع مفتوح للأطفال/الطلبة إضافة Age Gate + Parental Consent قبل جمع الاسم/رقم الهاتف/الشركة، أو منع تسجيل من هم دون السن القانوني صراحة.
  2. تحويل تحميل GA4 (`G-EW9CQFJH95` في `index.html`) وMeta Pixel (`src/lib/metaPixel.ts`) لتحميل مشروط بموافقة الخصوصية (`Consent Gate`) وعدم تفعيله لغير البالغين.
  3. تحديث `src/pages/Privacy.tsx` لذكر جميع الأطراف الثالثة (`Google Analytics`, `Meta Pixel`, `Supabase`) بدقة، وربط التحليلات (`rounds.ts`, `visit.ts`) بموافقة المستخدم فقط.
- **Files affected:**
  - `index.html`
  - `src/lib/metaPixel.ts`
  - `src/components/analytics/GaPageViews.tsx`
  - `src/components/analytics/VisitTracker.tsx`
  - `src/pages/PlayerAuth.tsx`
  - `src/pages/Privacy.tsx`
- **Risk:** Medium–High (ممكن يقلل أرقام الـ analytics لحد ما المستخدم يوافق؛ ومحتاج مراجعة قانونية/منتج لأن الجمهور الحالي في الكود للشركات والـ HR لكن طلب المراجعة شمل الأطفال).
- **How to test:**
  - فتح الموقع في incognito ومراقبة Network tab للتأكد إن `gtag/js` و`fbevents.js` مبيتحملوش قبل الموافقة.
  - مراجعة محتوى `/privacy` على المتصفح.

---

### Batch AC-2 — إصلاح تعارض التسمية (WCAG 2.5.3)، الـ Landmarks، ومؤشر الـ Focus
- **IDs المعالجة:** `A-01`, `A-02`, `A-03`, `T-15` (ترتيب `<meta charset>`)
- **Scope:**
  1. إصلاح `label-content-name-mismatch` في `src/features/platform-shell/GameCoverCard.tsx:19` (إما إزالة `aria-label` الزائد عندما النص المرئي واضح أو مطابقته ببداية الـ `aria-label`) وفي `src/components/auth/AuthUI.tsx:75` (جعل `aria-label` يتضمن `+20` أو النص المرئي).
  2. إضافة `<main>` landmark في `src/components/auth/Landing.tsx:49` و`public/crack-the-code/index.html`؛ وتقليص `<h1>` في `public/investigation-file/index.html` لعنوان رئيسي واحد (`<h1>`) والباقي `<h2>`.
  3. إزالة `outline: none` في `src/index.css:395,408` (`.gf-star:focus-visible`, `.gf-endflow-skip:focus-visible`) وإضافة `focus-visible` ring واضح؛ وإضافة caption نصي/أيقونة مرئية لتنبيه الصفارة الصوتية في `TrainingEvaluation` واختيار `prefers-reduced-motion` / حجم خط أو وضع قراءة أوضح.
  4. نقل `<meta charset="UTF-8">` لأول `<head>` في `index.html`.
- **Files affected:**
  - `src/features/platform-shell/GameCoverCard.tsx`
  - `src/components/auth/AuthUI.tsx`
  - `src/components/auth/Landing.tsx`
  - `src/index.css`
  - `index.html`
  - `public/crack-the-code/index.html`
  - `public/investigation-file/index.html`
- **Risk:** Low (تعديلات HTML/ARIA/CSS معزولة ومبتغيرش منطق اللعب).
- **How to test:**
  - إعادة تشغيل axe-core + Playwright script على `/`, `/login`, `/crack-the-code/index.html`, `/investigation-file/index.html` والتأكد من اختفاء `label-content-name-mismatch` و`landmark-one-main` ووجود `h1` واحد.
  - اختبار Tab navigation بالـ Keyboard على `.gf-star` و`.gf-endflow-skip` والتحقق من ظهور Focus ring.

---

### Batch AC-3 — توسيع أهداف اللمس (Touch Targets >= 44px) على الموبايل
- **IDs المعالجة:** `U-02`
- **Scope:** تكبير أزرار الهيدر (`36px`), كود الدولة `+20` (`42px`), روابط الفوتر (`16px`), أزرار خطط الاشتراك (`38px`/`26px`), وأزرار لعبة `Crack the Code` (`تراجع` و`فضّي` `27px` والأيقونات `36px`) بحيث كل عنصر تفاعلي يحقق حد أدنى `44x44px` (عبر `min-height: 44px; min-width: 44px` أو padding توسيعي).
- **Files affected:**
  - `src/features/platform-shell/platform.css`
  - `src/components/auth/Landing.tsx`
  - `src/components/auth/AuthUI.tsx`
  - `src/pages/PlanChoice.tsx`
  - `public/crack-the-code/style.css`
- **Risk:** Low–Medium (تكبير الأزرار ممكن يزود ارتفاع الفوتر أو شريط التحكم في `Crack the Code`؛ محتاج فحص بصري على `360x800`).
- **How to test:**
  - تشغيل قياس bounding-box في Playwright على viewport `360x800` لـ `/`, `/plans`, `/login`, `/crack-the-code/index.html` والتأكد من `0` عناصر تفاعلية مرئية أقل من `44px`.

---

## 3. UX / pedagogy improvements

### Batch UX-1 — مراجعة النصوص العربية وتعديل سيناريو "السايس" في Training Evaluation
- **IDs المعالجة:** `P-01`, `P-03`
- **Scope:**
  1. مراجعة وتنقيح الأخطاء الإملائية والنحوية وخلط الإنجليزي بالعربي في `src/features/training-evaluation/content.ts` (`تقيمها` -> `تقييمها`، `اللذين` -> `الذين`، `تعاقد ممتازة` -> `تعاقد ممتاز`، `ده خليك`...) وفي `src/features/training-evaluation/Game.tsx` (تعريب `Training Evaluation` و`Start now` أو دعم لغة موحدة) وفي `src/features/behind-the-dots/data/dialogue.ts` (`بتدعيك` -> `بتدّعيك` / `بتزعم`).
  2. إزالة أو إعادة صياغة مشهد "السايس" (`50 جنيه` رشوة/إكرامية للنجاح السهل والإهانات مثل `لبستنا في الحيط` و`يا فهلوي`) لسيناريو تربوي ومهني محترم بدون إيحاء بتطبيع البقشيش/الرشوة أو التقليل من اللاعب.
- **Files affected:**
  - `src/features/training-evaluation/content.ts`
  - `src/features/training-evaluation/Game.tsx`
  - `src/features/behind-the-dots/data/dialogue.ts`
- **Risk:** Medium (تغيير نصوص `TrainingEvaluation` محتاج التأكد إن الـ audio files المتزامنة مع المشاهد مبيحصلش معاها تعارض لو صوتيات مسجلة، ومراجعة قواعد HR Café لو كان السيناريو مرتبط بالحدث).
- **How to test:**
  - مراجعة المشاهد الجديدة في المتصفح (بداية -> اختيار -> نتيجة) والتأكد من تناسق الصوت والنص وعدم وجود typos.

---

### Batch UX-2 — تحسين التغذية الراجعة التربوية، التلميحات (Hints)، وخيار اللعب بدون مؤقت
- **IDs المعالجة:** `P-02`, `P-04`, `P-05`
- **Scope:**
  1. في `src/features/behind-the-dots/data/dialogue.ts` و`engine/gameState.ts`: إضافة تفسير تعليمي واضح عند كل إجابة خاطئة يوضح *ليه* الاختيار غلط، مع تقليل عقوبة الخسارة الفورية أو منح "فرصة مراجعة" قبل إنهاء اللعبة عند `hearts === 0`.
  2. تفعيل مسار التلميحات (Hints) وتفسير القيود في `problem-framing` (خصوصاً توضيح سبب قفل مسارات `FramingBoard` عند الخطأ)، وإظهار نتيجة `evaluateDeduction` للمستوى الثاني في `RewardDecisionGame.tsx` أو تفعيله بشكل واضح، مع توفير آلة حاسبة بسيطة مدمجة في `decision-matrix`.
  3. إضافة خيار "وضع هادئ / بدون مؤقت" (Untimed / Practice mode) للمؤقتات الصارمة (`20s` / `120s`) بعيداً عن طور المسابقات الموقوتة.
- **Files affected:**
  - `src/features/behind-the-dots/data/dialogue.ts`, `src/features/behind-the-dots/engine/gameState.ts`, `src/features/behind-the-dots/BehindTheDotsGame.tsx`
  - `src/lib/pf-case/framing-board.ts`, `src/pages/Index.tsx`
  - `src/features/reward-decision/RewardDecisionGame.tsx`
  - `public/decision-matrix/index.html`, `public/decision-matrix/app.js`
- **Risk:** Medium (لازم وضع المسابقة الزمنية في Event / Time Challenge يفضل صارم وقت الفعاليات، بينما الوضع التمريني يبقى اختياري).
- **How to test:**
  - لعب جولة كاملة بكل لعبة مع تعمد الخطأ والتحقق من ظهور تفسير تعليمي وتفعيل Hint وإمكانية إكمال التعلم.
  - تشغيل `npx tsx --test` على اختبارات `behind-the-dots` و`decision-matrix`.

---

### Batch UX-3 — إصلاح التداخل على شاشة الموبايل 360px وإظهار البطاقات المقفولة بشكل واضح
- **IDs المعالجة:** `U-01`, `U-03`, `U-04`
- **Scope:**
  1. إصلاح `TeamPerformanceGame.tsx:199` (`pl-[164px]` على موبايل 360px) بحيث الترويسة تتراص عمودياً تحت `PlatformGameControls` (`~212px`) أو تأخذ padding ديناميكي يمنع أي تداخل.
  2. إزالة `.platform-embedded .header-controls { display: none; }` أو نقل زراري اللغة (EN/AR) والدليل التعليمي (`?`) لمكان مرئي داخل `Crack the Code` وقت التضمين.
  3. في `src/features/platform-shell/GameShowcase.tsx:69`: جعل الضغط على البطاقات المقفولة (8 من 9) يفتح modal تعريفي باللعبة أو يوجه لصفحة الخطط/التسجيل بدل التجاهل الصامت؛ وإظهار روابط `الألعاب` و`الخطط` في قائمة موبايل بدل `hidden sm:inline` في `Landing.tsx:53`، وتصحيح عبارة `"الألعاب الست"` في `PlanChoice.tsx:36`.
  4. في `GameCoverCard.tsx` و`discovery.css`: نقل شارة `"مجانية"` لأسفل أو زاوية غير مغطية للوجه، واستخدام `eager` لأول بطاقتين في الشريط لمنع قَص الصورة على الموبايل، وضبط الـ hero على `800x360` landscape.
- **Files affected:**
  - `src/features/team-performance/TeamPerformanceGame.tsx`
  - `public/crack-the-code/style.css`
  - `src/features/platform-shell/GameShowcase.tsx`
  - `src/features/platform-shell/GameCoverCard.tsx`
  - `src/styles/discovery.css`
  - `src/components/auth/Landing.tsx`
  - `src/pages/PlanChoice.tsx`
- **Risk:** Low (تحسينات Layout وUI).
- **How to test:**
  - التقاط Screenshots بـ Playwright على viewports: `360x800`, `800x360`, `768x1024`, `1280x800` لـ `/`, `/team-performance`, `/crack-the-code/index.html`, `/plans` والتحقق بصرياً من عدم وجود تداخل أو قص.

---

## 4. Performance

### Batch P-1 — تقليص الأصول الضخمة (137.9 MB) وإزالة ملفات الـ `source/` الخام من `public/`
- **IDs المعالجة:** `T-06` (جزئي للأصول والـ LCP)
- **Scope:**
  1. نقل أو استبعاد مجلدات المصدر الخام مثل `public/assets/behind-dots/v6/source/` من النشر في `public/` (عشان متتنسخش في `dist/` وتضخمه لـ `160 MB`).
  2. ضغط وتحويل الصور الضخمة (مثل `market-v5.png` `2.49 MB` و`rd-a08-sherif-final-directions-P.png` `2.08 MB` وصور الـ covers) إلى `WebP`/`AVIF` بأحجام عرض مناسبة مع الحفاظ على fallback.
  3. ضغط ملف `bgm.mp3` (`6.5 MB`) بمعدل بت مناسب للويب (96–128 kbps) أو تحميله lazy بعد التفاعل الأول فقط.
  4. فحص كل مسارات الصور في JS/CSS/HTML قبل أي حذف أو تغيير امتداد التزاماً بقاعدة المشروع (`AGENTS.md`).
- **Files affected:**
  - ملفات داخل `public/assets/**`
  - الإشارات المرجعية في `src/features/**/assets.ts`, `src/features/discovery/catalog.ts`, وCSS/HTML المعنية.
- **Risk:** Medium (أي تغيير في اسم/امتداد أصل جوا `public/` لازم يطابق جميع string references في الألعاب وخصوصاً iframe games).
- **How to test:**
  - بحث `rg` على كل اسم ملف معدل قبل وبعد التعديل.
  - قياس حجم `dist/` بعد `npm run build` وإعادة تشغيل Lighthouse Mobile (هدف: تنزيل Mobile LCP من `9.7s` ووزن الصفحة من `5,696 KiB`).

---

### Batch P-2 — تقسيم الحزمة (`Code Splitting`) وإيقاف التحديث اللحظي 100ms في `TrainingEvaluation`
- **IDs المعالجة:** `T-06` (حجم الباندل `1,127.54 kB`), `T-10`, `T-15` (Google Fonts)
- **Scope:**
  1. تطبيق `React.lazy` + `<Suspense>` في `src/App.tsx` لكل الصفحات والألعاب الثقيلة (`Index`, `TrainingEvaluationRoute`, `RewardDecisionGame`, `BehindTheDotsGame`, `TeamPerformanceGame`, `ProfitParadoxGame`, `AdminEventArena`, `AdminStats`, `AdminBoard`) وفصل مكتبات مثل `exceljs` و`recharts` و`framer-motion` عبر dynamic imports أو `manualChunks`.
  2. إصلاح `src/features/training-evaluation/runtime.tsx:20-24,83-88`: فصل مؤقت العرض (display timer tick) عن serialization الثقيلة (`JSON.stringify` + `localStorage.setItem`) بحيث الحفظ يحصل فقط عند تغير الحالة أو كل 2–5 ثواني مع debounce وعند `visibilitychange`/`pagehide`.
  3. استبدال رابط Google Fonts الخارجي في `public/crack-the-code/index.html:2` بخطوط محلية موحدة (`self-hosted`) عشان اللعب Offline والأداء يشتغلوا بدون الاعتماد على شبكة خارجية.
- **Files affected:**
  - `src/App.tsx`
  - `vite.config.ts`
  - `src/features/training-evaluation/runtime.tsx`
  - `public/crack-the-code/index.html`
- **Risk:** Medium (يجب اختبار إن `training-evaluation` بيحفظ آخر ثانية صح عند عمل refresh مفاجئ أثناء اللعب).
- **How to test:**
  - `npm run build` ومراقبة أحجام الـ chunks (الهدف: تنزيل main chunk لأقل من `300 kB` raw بدون تحذير >500 kB من Vite).
  - تشغيل Lighthouse Desktop + Mobile ومراقبة تحسن TBT وLCP.
  - تجربة `training-evaluation` مع refresh في منتصف المشهد والتحقق من استرجاع الحالة.

---

## 5. Refactoring

### Batch R-1 — تصفير أخطاء Lint (12 error + 35 warnings) وتعزيز Type Safety
- **IDs المعالجة:** `T-11` (Lint errors), `T-14` (جزئي لـ `no-explicit-any` والـ types)
- **Scope:**
  1. إصلاح الـ `12 errors` الحالية في `npm run lint` أولاً (بدون تعطيل القواعد) ثم معالجة الـ `35 warnings`.
  2. تقليل `eslint-disable @typescript-eslint/no-explicit-any` وإحلال types صريحة مكان `any` في وحدات الألعاب والـ APIs.
  3. توحيد التسمية وعدّ الألعاب الحقيقي (9 ألعاب) بين `docs/GAME_REGISTRY.md`, `README.md`, `src/features/discovery/catalog.ts`, و`PlanChoice.tsx`.
- **Files affected:**
  - الملفات الظاهرة في خرج `npm run lint` (مثل `AdminBoard.tsx`, `AdminStats.tsx`, `AuthContext.tsx`, `pf-pause.ts`, `VoucherBadge.tsx`, إلخ).
  - `docs/GAME_REGISTRY.md`, `README.md`
- **Risk:** Low–Medium (تعديلات type safety وممكن تكشف nullability edge cases).
- **How to test:**
  - `npm run lint` يرجع `0 errors` (وإما 0 warnings أو موثق).
  - `npx tsc -p tsconfig.app.json --noEmit` و`npx tsc -p tsconfig.node.json --noEmit` يمروا بنجاح.

---

### Batch R-2 — تفكيك الملفات الضخمة واستخلاص طبقة Game Shell & Persistence موحدة
- **IDs المعالجة:** `T-14`, `U-05`
- **Scope:**
  1. تقسيم الملفات الضخمة تدريجياً بدون كسر: `ActiveGame` في `src/features/training-evaluation/Game.tsx` (610 سطر)، `BehindTheDotsGame.tsx` (583 سطر)، `src/pages/Index.tsx`, `public/decision-matrix/app.js` (1077 سطر)، و`public/investigation-file/js/investigation.mjs` (656 سطر) إلى وحدات (state / UI screens / audio / persistence).
  2. بناء Shared `GameShell` و`useGameSound` و`ConfirmDialog` + `LocalSaveAdapter` مشترك للألعاب الداخلية لتسهيل إضافة أي لعبة جديدة عبر عقد موحد (`GameDefinition` + entry + save key + analytics adapter) بدل 6 أنماط متفرقة.
  3. استبدال `<a href="/">` في `src/pages/NotFound.tsx:16` بـ `<Link to="/">` من `react-router-dom`.
- **Files affected:**
  - `src/features/training-evaluation/Game.tsx`
  - `src/features/behind-the-dots/BehindTheDotsGame.tsx`
  - `src/pages/Index.tsx`
  - `src/pages/NotFound.tsx`
  - `src/components/game/*` (Shared shell & dialog)
  - `public/decision-matrix/app.js`, `public/investigation-file/js/investigation.mjs`
- **Risk:** High (إعادة هيكلة في قلب الألعاب؛ لازم تتعمل لعبة بلعبة مع تثبيت behavior snapshots قبل التعديل).
- **How to test:**
  - تشغيل كل الـ unit/integration tests + Playwright smoke playthrough لكل لعبة بعد تفكيكها.

---

### Batch R-3 — إضافة CI/CD Pipeline وتحديث الحزم ذات الثغرات (`npm audit`)
- **IDs المعالجة:** `T-11` (CI/CD), `T-15` (`npm audit`)
- **Scope:**
  1. إنشاء GitHub Actions workflow في `.github/workflows/ci.yml` يشغل على كل PR وpush لـ `main`: `tsc`, `eslint`, `vite build`, `npm test`, واختبارات الألعاب.
  2. تحديث الحزم القابلة للترقية بأمان عبر `npm audit fix` (بدون كسر breaking changes إلا بعد التحقق) لمعالجة ثغرات `15` / `34` وتوليد/اعتماد lockfile واضح لتثبيت البناء.
- **Files affected:**
  - `.github/workflows/ci.yml` (جديد)
  - `package.json` (وعند الموافقة `package-lock.json`)
- **Risk:** Medium (ترقية dependencies ممكن تغير سلوك مكتبة في `vite` أو `playwright`/`recharts`).
- **How to test:**
  - تشغيل `npm audit`, `npm run lint`, `npm run build`, وكل اختبارات Node/Bun محلياً بعد التحديث.

---

## 6. Nice-to-haves

### Batch N-1 — تحسين SEO لكل مسار وSitemap ديناميكي/مكتمل
- **IDs المعالجة:** `S-01`
- **Scope:**
  1. إضافة `<title>` و`<meta name="description">` وCanonical ديناميكي لكل مسار (landing, games, plans, login, privacy, terms, event, كل لعبة) عبر helper/hook داخل `BrowserRouter`.
  2. إضافة `og:image` فعلية بمقاس `1200x630` في `index.html` وتحديث `public/sitemap.xml` لتغطية جميع المسارات العامة القابلة للفهرسة (بدل 4 URLs فقط).
- **Files affected:**
  - `index.html`
  - `src/components/analytics/CanonicalLink.tsx` (أو مكوّن metadata جديد)
  - `public/sitemap.xml`
- **Risk:** Low.
- **How to test:**
  - فحص `<title>` و`<meta>` عبر Playwright على كل مسار + Lighthouse SEO audit.

---

### Batch N-2 — لوحة متابعة للتقدم، Cloud Save موحد، وإعدادات إتاحة (صوت/صعوبة/لغة)
- **IDs المعالجة:** `S-02`
- **Scope:**
  1. توسيع `track_round_event` (أو RPC مخصص) وCloud Save ليشمل الـ 9 ألعاب كلها مع تحقق server-side قدر الإمكان، وعرض شاشة "تقدمي / سجل التعلم" للمتعلم (وللمعلم/ولي الأمر لو فُعّل مسار الطلاب).
  2. إضافة شريط إعدادات موحد داخل المنصة (مستوى الصوت/كتم الصوت، حجم الخط، وضع بدون مؤقت للتدريب، واختيار اللغة AR/EN للألعاب الداعمة).
- **Files affected:**
  - `drizzle/migrations/*` (بعد الموافقة الصريحة)
  - `src/lib/analytics/rounds.ts`
  - `src/features/discovery/progress.ts`
  - `src/pages/Games.tsx` ومكونات الـ settings الجديدة
- **Risk:** High (يحتاج تصميم DB schema + migration وموافقة صريحة قبل تعديل أي backend/Supabase).
- **How to test:**
  - اختبار المزامنة بين متصفحين لنفس الحساب وحفظ الإعدادات محلياً وفي السحابة، مع التحقق من RLS policies.

---

## ملخص ترتيب التنفيذ المقترح

| الأولوية | الـ Batch | التركيز الرئيسي | مستوى الخطورة |
| :--- | :--- | :--- | :--- |
| 1 | `C-1` | إصلاح `sw.js` PWA في `dist/` | Low–Medium |
| 2 | `C-2` | تأمين بوابة الألعاب وحل تعارض التقدم + `training-evaluation` | High |
| 3 | `C-3` | أمان `phone-auth` + `AdminEventArena` Excel + `AdminLogin` | Critical |
| 4 | `C-4` | حسم `PAYMENT_UI_ENABLED` وإصلاح اختبارات ونتائج `RewardDecision`/`ResultScreen` | Medium–High |
| 5 | `C-5` | إغلاق تسريب `pf-pause.ts` والصوتيات و`VoucherBadge` و`window.confirm` | Medium |
| 6 | `AC-1` | بوابة العمر + الموافقة قبل GA4/Meta Pixel (COPPA/GDPR-K) | Medium–High |
| 7 | `AC-2` | إصلاح WCAG 2.5.3 وLandmarks و`focus-visible` و`<meta charset>` | Low |
| 8 | `AC-3` | تكبير كل Touch Targets لـ `>= 44px` | Low–Medium |
| 9 | `UX-1` | تنقيح العربي ومراجعة مشهد السايس في `TrainingEvaluation` | Medium |
| 10 | `UX-2` | تحسين التغذية الراجعة والـ Hints وحاسبة `DecisionMatrix` ووضع بدون مؤقت | Medium |
| 11 | `UX-3` | إصلاح تداخل 360px في `TeamPerformance` و`CrackTheCode` و`GameShowcase` | Low |
| 12 | `P-1` | ضغط الأصول (`137.9 MB`) واستبعاد مجلدات `source/` من `public/` | Medium |
| 13 | `P-2` | Code Splitting لـ `1.1 MB` bundle + تقليل كتابة `localStorage` من `100ms` | Medium |
| 14 | `R-1` | تصفير `12` Lint errors وتوحيد عداد 9 ألعاب | Low–Medium |
| 15 | `R-2` | تفكيك الملفات الضخمة وبناء Shared Game Shell + إصلاح `NotFound` | High |
| 16 | `R-3` | إضافة GitHub Actions CI ومعالجة `npm audit` | Medium |
| 17 | `N-1` | SEO ديناميكي + `og:image` + `sitemap.xml` | Low |
| 18 | `N-2` | لوحة التقدم الشاملة + Cloud Save للـ 9 ألعاب + إعدادات الإتاحة | High |
