# Pedagogy, UI/UX, Accessibility & Product Audit — Part 2 (`AUDIT_PART2.md`)

> **Scope & Ground Rules:** المراجعة دي **Read-Only** وتكمل الجزء الأول ([AUDIT_PART1.md](file:///c:/Users/Kimo/Desktop/The%20analyst/AUDIT_PART1.md)) بدون تكرار نتائجه التقنية، مع الإشارة لها برقم التعريف (`T-xx`) عند التأثير على التجربة.
> **ملاحظة جوهرية عن الجمهور:** المراجعة تفترض منصة تعليمية للطلبة/الأطفال والمدرسين وأولياء الأمور، لكن المحتوى الفعلي للمنصة مصمم لـ **بالغين وموظفي شركات (HR, L&D, Marketing, Finance)** في سياق مهني (عقد تدريب، ميزانية إعلانات، CRM، تقييم موظفين). تم تقييم التوافق العمري والتربوي في هذا الضوء.

---

## 1. Findings Table (`P-xx` Pedagogy, `U-xx` UX, `A-xx` Accessibility, `S-xx` SEO/Product)

| ID | Area | Severity | Description | Evidence (`file:line` / Repro) | Impact on Users | Suggested Fix | Effort |
|---|---|---|---|---|---|---|---|
| **P-01** | Pedagogy / Age-Fit | **Critical** | محتوى 6 من 9 ألعاب مهني معقد ومليء بمصطلحات أعمال (CRM، هامش الربح، تكلفة العميل، ميزانية تدريب، فسخ تعاقد) وغير ملائم لطلاب المرحلة الابتدائية/الإعدادية، بالإضافة لقصة "السايس" والرشوة/الإكرامية (`ادفعله 50 جنيه` عشان يغششك) والشتم/التوبيخ الحاد (`لبستنا في الحيط`, `يا فهلوي`, `روح ذاكر تاني`) في `training-evaluation`. | `src/features/training-evaluation/content.ts:182, 189, 208-243, 253-260`, `public/decision-matrix/data.js:12-63`, `src/features/profit-paradox/ProfitParadoxGame.tsx:17-52` | الأطفال/الطلبة الصغيرون هيفقدوا الاهتمام أو يصابوا بالإحباط من لغة غير مناسبة وسيناريوهات إدارية، وقصة الرشوة في `training-evaluation` تعطي رسالة قيمية سلبية للأطفال. | تقسيم المسارات حسب العمر/الفئة (مسار مدرسي مبسط للألعاب المناسبة مثل `crack-the-code` و`behind-the-dots`، ومسار مهني للبالغين)، وتخفيف نبرة التوبيخ وحذف تلميح الرشوة/السايس من النسخ الطلابية. | L |
| **P-02** | Pedagogy / Feedback | **High** | التغذية الراجعة للخطأ في `behind-the-dots` متطابقة وجامدة لكل الحالات (`آه! الإجابة دي مش صح… جليتش قرّب خطوة`) ولا تشرح سبب خطأ اختيار الطالب، ونفس الشيء في الموت الفوري عند نفاد الـ 3 قلوب (`hearts === 0` ينهي اللعبة فوراً دون إكمال باقي الرسوم أو خطة الغد). | `src/features/behind-the-dots/data/dialogue.ts:32-35`, `src/features/behind-the-dots/engine/gameState.ts:147` | المتعلم لا يعرف *لماذا* اعتبر إجابته غلط (مثلاً خلط الطردي بالعكسي أو تشتت النقط) ولا يكمل تجربة ربط الأدلة بالقرار. | تخصيص رسالة خطأ تشخيصية لكل اختيار غلط لكل حالة (C1–C4)، وتحويل فقدان القلوب لوضع تدريبي بدون عقوبة بدلاً من الطرد الفوري أو إتاحة إظهار خط الاتجاه بعد الخطأ. | M |
| **P-03** | Pedagogy / Arabic Copy | **High** | أخطاء إملائية ونحوية وخلط لغة في النصوص العربية، أبرزها في `training-evaluation`: `"تقيمها"` بدل `"تقييمها"`، غياب الهمزات (`"الادارة"`, `"الاولى"`, `"الاخيرة"`, `"اعادة"`, `"لايمكنني"`), `"اللذين"` بدل `"الذين"`, `"الي"` بدل `"اللي"`, `"ده خليك"` بدل `"ده خلاك"`, مسافة قبل `%` (`78 %`), عدم تطابق تذكير وتأنيث (`"تعاقد ممتازة"`), وخلط عنوان إنجليزي `"Training Evaluation"` و`"Start now"` داخل واجهة عربية (`تقييم التدريب`). | `src/features/training-evaluation/content.ts:44, 62, 126, 169, 254-260`, `src/features/training-evaluation/Game.tsx:151-178`, `src/features/feedback/feedbackConfig.ts:14` | يضعف المصداقية التعليمية للمنصة عند المعلمين وأولياء الأمور، ويربك الطلاب/متعلمي العربية بسبب خلط الفصحى بالعامية المكسورة والإملاء الخاطئ. | مراجعة لغوية موحدة لكل نصوص `training-evaluation` و`behind-the-dots` (`بتدعيك` → `بتدعوك`) وتوحيد عنوان اللعبة العربي في الواجهة والـ HUD. | S |
| **P-04** | Pedagogy / Scaffolding | **High** | غياب التلميحات المتدرجة (Scaffolding/Hints) وصعوبة الاستكشاف الحر في `problem-framing` و`reward-decision` و`team-performance` و`profit-paradox`؛ وفي `problem-framing` بمجرد دخول مسار خاطئ (`A/C/D`) يتقفل الاختيار الصحيح تماماً على `FramingBoard` بدون تنبيه تعليمي أثناء الحوار، وفي `reward-decision` و`team-performance` درجة الصعوبة ثابتة ولا يوجد مستوى ثاني متاح فعلياً في UI. | `src/lib/pf-case/framing-board.ts:6-9`, `src/features/reward-decision/RewardDecisionGame.tsx:178-182` (`evaluateLevel1Decision` فقط), `src/features/team-performance/TeamPerformanceGame.tsx:173-188` | الطالب اللي بيتعثر في خطوة أولى بيفقد القدرة على التصحيح أثناء الجولة، والمتعلم المتميز ملوش مستويات أصعب باستثناء `crack-the-code`. | إضافة زر تلميح سياقي في `problem-framing` و`team-performance`، وتوضيح أثر المسار الخاطئ في مراجعة النتيجة، وتفعيل المستوى الثاني المتاح بالفعل في `reward-decision/deduction.ts`. | M |
| **P-05** | Pedagogy / Cognitive Load | **High** | حمل قرائي وحسابي عالي بدون أدوات مساعدة: `decision-matrix` تطلب حسابات ذهنية كبيرة (`60 × 1,400 − 25,000` و`24,000 ÷ 300`) في قضية 2 بدون آلة حاسبة مدمجة أو تمثيل بياني، ومؤقتات `20 ثانية` (`behind-the-dots`) و`120 ثانية` (`training-evaluation`) ضاغطة جداً لصغار السن أو بطيئي القراءة، بينما النصوص طويلة ولا توجد قراءة صوتية لكل الألعاب (`profit-paradox`, `team-performance`, `investigation-file` صامتة من حيث السرد الصوتي). | `public/decision-matrix/data.js:55, 77`, `src/features/behind-the-dots/engine/gameState.ts:36` (`ROUND_SECONDS = 20`), `src/features/training-evaluation/engine.ts:10` (`DEADLINE_SECONDS = 120`), `src/features/profit-paradox/ProfitParadoxGame.tsx` | المتعلمين الصغار أو من لديهم صعوبات قراءة (أو حساب ذهني) بيتعطلوا في الحسابات والوقت الضيق بدل التركيز على مفهوم التحليل نفسه. | إضافة وضع "بدون مؤقت / وقت ممتد" كإعداد في ألعاب الوقت، وتوفير آلة حاسبة مصغرة أو عرض ناتج الضرب/القسمة خطوة بخطوة في `decision-matrix`. | M |
| **P-06** | Pedagogy / Motivation & Scores | **Medium** | نظام النقاط غير متسق ومضلل في بعض الألعاب: `reward-decision` يعرض `0%` في النتيجة رغم `data-score="35"` عند الخسارة، و`problem-framing` يحفظ سجل الإنجاز في `completed_players` بشرط وجود `last_name` — واللي مش مطلوب بقى في التسجيل الفردي (`Single name allowed`), يعني أصحاب الاسم الواحد لا تُحفظ نتائجهم في السيرفر! | `src/features/reward-decision/components/GameResults.tsx:41, 50`, `src/features/reward-decision/engine/deduction.ts:22`, `src/components/game/screens/ResultScreen.tsx:110` | تناقض بين التغذية الراجعة والدرجة، وفقدان حفظ إنجاز المستخدمين ذوي الاسم الواحد في `problem-framing` (مع التداخل مع `T-08` في Hub). | إصلاح شرط `ResultScreen.tsx:110` ليقبل `first_name` فقط دون `last_name`، وتوحيد عرض الدرجات والنجوم مع شرح واضح للمعيار. | S |
| **U-01** | UX / Responsive & Overlap | **High** | تداخل في الموبايل `360px` داخل `TeamPerformanceGame`: الشريط العلوي يحجز `pl-[164px]` فقط لأزرار `PlatformGameControls` اللي عرضها الفعلي `~212px` (4 أزرار × 44px + فجوات)، مما يسبب تداخل زر التقييم الرابع مع شارة النقاط، وفي `crack-the-code` embedded، شاشة الهاتف `360px` تعرض الخزنة كاملة وتدفع "الأدلة" لأسفل التمرير كما تخفي `.platform-embedded .header-controls` زر اللغة `EN` وزر `طريقة اللعب` من الهيدر. | `src/features/team-performance/TeamPerformanceGame.tsx:199`, `src/components/game/PlatformGameControls.tsx:17`, `public/crack-the-code/style.css:2089`, screenshot `vp__crack_the_code_index_html_mobile360.png` | على شاشات الهواتف الصغيرة، الأزرار تتداخل في `TeamPerformance`، وتختفي أزرار اللغة/المساعدة السريعة في `crack-the-code` وتبتعد الأدلة عن لوحة الإدخال. | زيادة هامش الأمان في `TeamPerformanceGame` أو وضع شريط المنصة في صف علوي مخصص، وإبقاء زر `طريقة اللعب` ظاهر في وضع `platform-embedded` بـ `crack-the-code` مع وضع تبويب الأدلة/الخزنة على الموبايل. | M |
| **U-02** | UX / Touch Targets | **High** | أزرار وروابط متعددة أصغر من الحد الأدنى الموصى به (`44×44px`) وفق Playwright في viewports `360px`, `768px`, `800×360`, `1280px`: على `/` أزرار الهيدر (`36px`–`40px`)، وزر اختيار الدولة (`103×42px`)، وروابط الفوتر (`16px` ارتفاع)؛ وفي `/plans` رابط الشروط (`26px`)؛ وفي `crack-the-code` 30 عنصر تفاعلي (`36×36px`, `43×33px`, `65×27px` أزرار `تراجع` و`فضّي`). | Playwright `PART2_CHECKS_JSON` report (`smallTargets` على `/`, `/plans`, `/crack-the-code/index.html`) | صعوبة النقر باللمس للأطفال والهواتف الصغيرة (خاصة أزرار `تراجع` و`فضّي` بارتفاع `27px` في `crack-the-code`). | رفع `min-height: 44px; min-width: 44px` لكل الأزرار والروابط التفاعلية في `Landing`, `AuthUI`, `PlanChoice`, و`crack-the-code/style.css`. | S |
| **U-03** | UX / Discoverability & Lock Confusion | **High** | زوار الهبوط وعلى `/app` يرون 9 ألعاب في الكتالوج، لكن **8 من 9 مقفولة** كـ `Coming Soon` لغير الأدمن، ورسالة الكارت على `/` لا توضح أنها مقفولة في التجربة بل تسمح بالنقر على الكارت الأول فقط وتغلق الباقي بصمت (بدون click handler لغير الأدمن في `GameShowcase.tsx:69`!)، كما أن قائمة الهبوط تخفي روابط `الألعاب` و`الخطط` تحت `640px` (`hidden sm:inline`), و`PlanChoice.tsx:36` ما زالت تقول `"الألعاب الست"`! | `src/features/platform-shell/GameShowcase.tsx:69`, `src/components/auth/Landing.tsx:53`, `src/pages/PlanChoice.tsx:36`, `src/features/discovery/catalog.ts:7-15` | إحباط للمستخدم الجديد اللي بيدوس على 8 ألعاب في `GameShowcase` ومابيحصلش أي رد فعل، وتضارب في الأعداد (`6` مقابل `8` مقابل `9`) + امتداد لـ `T-08`. | إما تفعيل رسالة واضحة عند النقر على الألعاب المقفولة في `GameShowcase` أو إظهار الألعاب المتاحة فقط، وتصحيح النص في `PlanChoice.tsx`، وإظهار رابط `/plans` في قائمة الموبايل. | S |
| **U-04** | UX / Visual Polish & Lazy Strip | **Medium** | في شريط عرض الألعاب `GameShowcase` على الموبايل (`vp___mobile360.png`), شارة `"مجانية"` تغطي وجه الشخصية في صورة كارت «اسأل صح»؛ وبسبب `loading="lazy"` داخل شريط تمرير أفقي، الكارت المجاور يظهر مقتطعاً قبل تحميل صورته، وفي الوضع الأفقي `800×360` (`vp___landscape800x360.png`) القسم الثاني من الـ Hero يُقطع عند أسفل الشاشة. | Screenshots `vp___mobile360.png`, `vp___landscape800x360.png`, `src/features/platform-shell/GameCoverCard.tsx:25-26` | مظهر غير مصقول للكروت على الموبايل ومشاكل قص في الشاشات الأفقية القصيرة. | وضع شارة الحالة أسفل الصورة أو في زاوية آمنة لا تغطي الوجوه، وإلغاء `loading="lazy"` للكروت الأولى الظاهرة أفقياً، وتحسين media query لارتفاع الشاشة (`max-height: 450px`). | S |
| **U-05** | UX / Inconsistency & Native Dialogs | **Medium** | مخالفة مبدأ التناسق (Nielsen #4 — Consistency & Standards): المنصة مكونة من 6 واجهات وتصميمات متباينة تماماً بين الألعاب (منصة حديثة كحلية/حمراء في `/app` مقابل كارتون برتقالي في `TeamPerformance` مقابل داكن في `Crack the Code` مقابل ورقي في `ProfitParadox`)، واستخدام `window.confirm()` البدائي في 3 أماكن رغم وجود Radix `AlertDialog` في `package.json`. | `src/features/team-performance/TeamPerformanceGame.tsx:190`, `src/features/reward-decision/RewardDecisionGame.tsx:232`, `src/features/event/EventArena.tsx:45`, `src/features/behind-the-dots/BehindTheDotsGame.tsx:376` | تشتيت بصرية للمستخدم عند التنقل بين الألعاب، وتجربة تأكيد مزعجة وغير قابلة للتخصيص أو قراءة RTL سليمة مع `window.confirm`. | استبدال كل `window.confirm` بمكون `ConfirmDialog` موحد من Radix UI (`AlertDialog`)، وتوحيد شريط الـ HUD العلوي. | M |
| **A-01** | Accessibility (WCAG 2.2) | **High** | **فشل آلي في Lighthouse Accessibility (`label-content-name-mismatch` - WCAG 2.5.3):** `aria-label` على كل كروت `GameCoverCard` (`Coming Soon: تقييم التدريب`) وزر كود الدولة (`اختيار الدولة` مقابل النص الظاهر `+20`) لا يطابق النص المرئي داخل الزر. | Lighthouse Mobile & Desktop `label-content-name-mismatch` (9 عناصر), `src/features/platform-shell/GameCoverCard.tsx:19`, `src/components/auth/AuthUI.tsx:75` | مستخدمو التحكم الصوتي (Voice Control) يجدون صعوبة في تفعيل الأزرار بنطق اسمها الظاهر، وقارئات الشاشة تسمع تسمية مختلفة عن المرئي. | إزالة `aria-label` من `GameCoverCard` والاعتماد على محتواه المرئي المرتب دلالياً (أو جعله يبدأ بالنص المرئي)، وجعل زر الهاتف يقرأ `رمز الدولة +20` أو `aria-labelledby`. | S |
| **A-02** | Accessibility (Landmarks & Headings) | **Medium** | **فشل آلي في Lighthouse (`landmark-one-main`):** الصفحة الرئيسية `/` و`/crack-the-code` تفتقدان عنصر `<main>` دلالي؛ بينما `investigation-file` تحتوي 4 عناصر `<h1>` في نفس الوثيقة (واحد لكل `.scene`). وكمان `TeamPerformanceGame` و`ProfitParadoxGame` يستخدمان `aria-hidden` أو يتجاهلان تحديث `<h1>` واحد لكل شاشة. | Lighthouse `landmark-one-main`, Playwright `PART2_CHECKS_JSON` (`hasMain: false` on `/` and `crack-the-code`, `h1Count: 4` on `investigation-file`), `src/components/auth/Landing.tsx:49` | صعوبة تنقل مستخدمي قارئات الشاشة عبر الـ Landmarks والـ Headings (Shortcut `H` أو Skip to main). | لف محتوى `Landing.tsx` الرئيسي داخل `<main>`، وإضافة `<main>` في `crack-the-code`، واستخدام `<h2>` للعناوين غير الرئيسية أو تغييرها ديناميكياً في `investigation-file`. | S |
| **A-03** | Accessibility (Focus & Live Regions) | **Medium** | قواعد CSS تعطل حلقة التركيز الافتراضية (`outline: none`) في `.gf-star:focus-visible` و`.gf-endflow-skip:focus-visible` بدون بديل عالي التباين، وبعض ردود الفعل الفورية (`TeamPerformance` feedback أو إعلانات `crack-the-code` `#feedback` عند نجاح/فشل بسيط، أو تلميحات الخطة) تحتاج توحيد `aria-live="polite"`, بالإضافة لغياب خيار كبر الخط أو خط مناسب لعسر القراءة (Dyslexia) وغياب نص مرئي بديل لتنبيه الصفارة فقط (`sayes whistle` قبل ظهور النص). | `src/index.css:395, 408`, `src/features/training-evaluation/Game.tsx:227`, `src/features/team-performance/TeamPerformanceGame.tsx:299` | مستخدمو لوحة المفاتيح يفقدون مؤشر التركيز داخل شاشة تقييم النجوم (`PostGameRating`)، وضعاف السمع يفقدون الإشارات الصوتية غير المصحوبة بنص. | إعادة `outline: 3px solid` واضح لـ `.gf-star:focus-visible` و`.gf-endflow-skip:focus-visible`، وإضافة مؤشر بصري لصافرة/أصوات اللعب، ومراجعة `aria-live` لكل تنبيهات الإجابات. | S |
| **S-01** | SEO / Content & Metadata | **Medium** | رغم حصول `/` على SEO `100` في Lighthouse، إلا أن كل الصفحات العامة الأخرى (`/plans`, `/privacy`, `/terms`, `/login`, `/signup`) تشارك نفس `<title>` و`<meta name="description">` الثابتة من `index.html` دون تحديث ديناميكي لكل مسار؛ كما أن `sitemap.xml` يحوي 4 مسارات فقط، واللعبة الـ9 (`training-evaluation`) ليست في `GAME_REGISTRY.md` أو `sitemap`, و`og:image` غير موجود في `index.html`. | `index.html:54-63`, `public/sitemap.xml:1-23`, `src/components/analytics/CanonicalLink.tsx:7-17` | ضعف المشاركة على السوشيال ميديا (لا توجد صورة `og:image` في `index.html`) وتكرار عناوين وأوصاف الصفحات لمحركات البحث. | إضافة `og:image` في `index.html`، وتحديث `document.title` و`<meta name="description">` في `CanonicalLink` (أو hook مخصص) لكل مسار عام. | S |
| **S-02** | Product / Educational Features | **High** | غياب ركائز أساسية لموقع تعليمي (طلاب/أولياء أمور/معلمين): (1) لا توجد لوحة متابعة للأهل أو المعلم لمتابعة تقدم الطالب، (2) لا يوجد Cloud Save (الحفظ في `localStorage` يضيع لو غيرت الجهاز — `T-05/T-08`), (3) الإحصائيات (`track_round_event`) تغطي لعبتين فقط من أصل 9، فلا يوجد قياس موحد لمعدلات التعلم أو الأخطاء الشائعة عبر الـ 7 ألعاب الأخرى، (4) غياب مستويات الصعوبة والتخصيص اللغوي عبر المنصة (العربية فقط في 8 ألعاب). | `drizzle/migrations/0006_round_start_order_fix.sql:9`, `src/features/discovery/progress.ts:100-114`, `src/contexts/AuthContext.tsx` | أولياء الأمور والمدرسون لا يملكون أي رؤية على تعلم الطلاب، والطلاب يفقدون تقدمهم بين الهاتف والكمبيوتر، وفريق المنتج أعمى عن أداء 7 ألعاب. | توسيع `track_round_event` ليشمل الـ 9 ألعاب (بعد تأمينها)، إضافة مزامنة سحابية خفيفة للتقدم (`player_progress` table)، وبناء Parent/Teacher View مستقبلاً إذا استُهدفت المدارس. | L |

---

## 2. Per-Game Pedagogical & UX Review

### 1) اسأل صح (`problem-framing`)
- **Strengths:** سيناريو تحقيق واقعي ومحبوك يعلم مهارة «صياغة المشكلة قبل القفز للحل» (عدم المقارنة بسنة استثنائية). دعم كامل للتذكير والتأنيث (`genderText`)، تسجيل صوتي مصاحب للنص، وملف ملاحظات تفاعلي (`PFNotebook`).
- **Problems:**
  - إذا دخل المتعلم أحد المسارات الخاطئة (`A/C/D`) مبكراً، تمنعه اللوحة من رؤية خيار الحل الصحيح (`framing-board.ts:6-9`) دون تنبيه سياقي في لحظة الخطأ.
  - عدم وجود نظام تلميحات (Hints) مساعدة أثناء التحقيق، ومؤقت الـ 7 دقائق قد يضغط بطيئي القراءة.
  - حفظ الإكمال في `completed_players` يفشل بصمت لأصحاب الاسم الواحد (`ResultScreen.tsx:110` يشترط `last_name`)، مع `T-09` (تأثير `pf-pause.ts` العالمي).
- **Improvement Ideas:** إضافة تلميح متدرج عند استهلاك نصف الأسئلة في مسار خاطئ؛ السماح بالمحاولة بدون مؤقت للطلبة؛ إصلاح شرط حفظ الاسم الواحد.

### 2) تقييم التدريب (`training-evaluation`)
- **Strengths:** فكرة ممتازة لتعليم تحيّز الاختيار/البقاء (`Selection / Survivorship Bias` — غياب تقييمات المنسحبين الـ 40%). مؤثرات بصرية ومشاهد سينمائية سلسة، وحوار صوتي متزامن مع الكتابة.
- **Problems:**
  - أخطاء إملائية عربية متعددة (`content.ts:62, 126, 169, 254-260`) + عنوان وزر إنجليزيان في واجهة عربية (`Training Evaluation`, `Start now`).
  - قصة «السايس» وطلب الإكرامية/الرشوة (`10` أو `50 جنيه`) ثم المكالمات الساخرة/التوبيخية (`يا فهلوي`, `لبستنا في الحيط`) تشتت الانتباه عن الهدف التعليمي وغير ملائمة للأطفال/الطلاب (`P-01`).
  - ضغط الـ 120 ثانية فقط للتحليل + تحديث واجهة كل 100ms (`T-10`).
- **Improvement Ideas:** تصحيح الإملاء وتعريب العنوان، إزالة مسار الرشوة وتخفيف حدة التوبيخ لنسخة الطلاب، وإتاحة خيار إيقاف المؤقت للتعلم الموجه.

### 3) قرار التكريم (`reward-decision`)
- **Strengths:** يعرض فرق جوهري واضح بين المتوسط (`Mean`) والوسيط (`Median`) وتأثير القيم الشاذة (`149%` عند مروان). تصميم بصري ثري (غرفة تحليل ورسوم تكرارية تفاعلية للموظفين، ملف قضية منظم).
- **Problems:**
  - المستوى الأول ينتهي بقرار واحد فقط (`defer` / `marwan` / `mahmoud`) ولا يكمل للمستوى الثاني (`evaluateDeduction` موجود في الكود لكنه غير متصل باللعب الحالي).
  - عند الخسارة يعرض `0%` مع `data-score="35"` (`GameResults.tsx:41, 50`)، ولا توجد تلميحات مساعدة إذا احتار المتعلم، مع استخدام `window.confirm()` لإعادة البدء (`U-05`).
- **Improvement Ideas:** ربط المستوى الثاني في الرحلة التعليمية، عرض درجة واضحة ومبررة، وإضافة مقارنة بصرية موجهة بين التشتت والوسيط مع تلميحات اختيارية.

### 4) ورا النقط (`behind-the-dots`)
- **Strengths:** **أكثر لعبة ملائمة لسن الطلاب (+11)** بصرياً وتربوياً! شخصية «ليلى» وعربية الآيس كريم ومطاردة «جليتش» لـ «دوتّي» تجعل قراءة Scatter Plots ممتعة، مع تدريب عملي من خطوتين قبل بدء التحديات الزمنية.
- **Problems:**
  - التغذية الراجعة للخطأ موحدة وعامة لا تشرح سبب الخطأ في كل شارت (`dialogue.ts:32-35`)؛ وفقدان 3 قلوب ينهي اللعبة فوراً ويحرم المتعلم من باقي الحالات (`gameState.ts:147`).
  - خطأ لغوي بسيط (`دوتّي بتدعيك` في `dialogue.ts:3,8`)، وضيق مدة الـ 20 ثانية لكل تحدي للقارئ الصغير.
- **Improvement Ideas:** كتابة تعليق تربوي مخصص لكل اختيار خطأ في C1–C4؛ إتاحة وضع "تدريب بلا مؤقت" بعد خطأ أو كخيار؛ وتعديل `"بتدعيك"` إلى `"بتدعوك"`.

### 5) الشفرة الأخيرة (`crack-the-code`)
- **Strengths:** **أفضل نموذج Scaffolding وتصميم تعليمي في المنصة!** تدرج ممتاز لـ 3 مستويات (سهل جداً ← متوسط ← صعب)، تدريب تفاعلي إجباري قابل للتخطي، 3 تلميحات متدرجة لكل خزنة، أداة فحص التناسق مع الأدلة (`Check consistency`), ومراجعة منطقية للحل بعد الفوز، مع دعم العربية والإنجليزية.
- **Problems:**
  - أكثر من 25 زر بمساحة لمس أقل من `44px` (خصوصاً `تراجع` و`فضّي` بارتفاع `27px`)، وفي الموبايل `360px` الأدلة بتنزل تحت الطية (`vp__crack_the_code_index_html_mobile360.png`).
  - عند تشغيلها جوه `IframeGameShell`، تختفي أزرار اللغة و"طريقة اللعب" من الشريط العلوي (`style.css:2089`).
  - تتاح مباشرة بدون مصادقة عبر `/crack-the-code/index.html` (`T-01`)، وخطأ 404 مبدئي في التحميل (`T-15` / Google Fonts).
- **Improvement Ideas:** تكبير أزرار التفاعل لـ ≥44px، عمل تخطيط مزدوج مدمج للموبايل (الأدلة + الخزنة أو تبويب سريع)، وإعادة إظهار زر اللغة و"طريقة اللعب" في وضع `platform-embedded`.

### 6) مصفوفة القرار (`decision-matrix`)
- **Strengths:** سيناريو تحليلي ممتاز يدرّب ربط الشهادات الشفهية بالبيانات الناقصة وحساب كفاءة الإنفاق (`CAC` والربحية بعد الإعلان)، مع 3 تلميحات متدرجة وردود فريق توضح سبب فشل القرار غير المبني على أرقام.
- **Problems:**
  - عبء حسابي ومعرفي مرتفع (عمليات مثل `60 × 1,400 − 25,000`) بدون آلة حاسبة داخلية أو جدول نتائج تفاعلي يحسب تلقائياً عند التوصيل.
  - مظهر ثابت في إطار `iframe`، وزر إعدادات `34×34px` في الوضع المستقل، مع `T-01`.
- **Improvement Ideas:** إضافة حاسبة سريعة/معاينة ناتج القسمة والربح داخل بطاقة كل صف بعد ربطه الصحيح؛ وتخفيف كثافة النصوص في المقدمة.

### 7) ملف تحت التحقيق (`investigation-file`)
- **Strengths:** معمل المحاكاة التفاعلي بـ 20 موظف يتحركون حياً لتوضيح **مفارقة سمبسون** عبقري تعليمياً (`renderPopulation`)، مع شخصية «فِلفِل» المساعدة وتبويب واضح بين لوحة الأدلة والمعمل.
- **Problems:**
  - لا يوجد شرح صوتي أو تعريف مبسط لفكرة "الخلطة/الوزن النسبي" للطلاب الأصغر سناً قبل دخول المعمل.
  - تكرار 4 وسوم `<h1>` في DOM، وحجم صور PNG ضخم لـ `felfel` (`T-06`)، والوصول المباشر بدون Gate (`T-01`).
- **Improvement Ideas:** إضافة مثال مصغر مرئي (2 خطوات) لآلية تغير المتوسط المرجّح، وتصحيح تدرج العناوين لـ `<h1>` واحد فقط.

### 8) أداء الفريق (`team-performance`)
- **Strengths:** أسرع وأوضح شرح مبسط لمفارقة سمبسون (مقارنة المهام السهلة والصعبة بين فريق أ وفريق ب) بواجهة كارتونية جذابة وجدول أرقام واضح.
- **Problems:**
  - تداخل مؤكد في الموبايل `360px` بين `PlatformGameControls` (`212px`) وهامش الهيدر (`pl-[164px]`) (`U-01`).
  - جولة واحدة فقط بأرقام ثابتة لا تتغير عند الإعادة، بدون تلميحات، مع السماح بالعبور للمرحلة التالية بعد الإجابة الخاطئة دون تصحيح الفهم (`TeamPerformanceGame.tsx:173-178`).
  - عدم تتبع التقدم في `/app` (`T-08`)، واعتماد `window.confirm()` وأصوات لا تتوقف عند الـ pause (`T-13`).
- **Improvement Ideas:** إصلاح تداخل الهيدر، إضافة سيناريوهات/أرقام متجددة عند الإعادة (مثلاً 3 تحديات متدرجة)، وإضافة تلميح عند الخطأ.

### 9) مفارقة الربح (`profit-paradox`)
- **Strengths:** تفكيك عملي خطوة بخطوة للمتوسط المرجّح (`Weighted Margin`) عبر اختيار خلايا الإيرادات وبناء شريط الحصة السوقية، مع مراجعة شخصية لكل قرار من الـ 3 أسئلة والخروج بـ 5 دروس مركزة.
- **Problems:**
  - الأسئلة (`q1`, `q2`) تقفل الاختيار بعد ضغطة واحدة دون تغذية راجعة فورية في المرحلة نفسها (التغذية الراجعة لـ `q1` مؤجلة حتى النهاية، ولـ `q2` مؤجلة للمستوى 3!).
  - غياب السرد الصوتي تماماً (نغمات بسيطة فقط) وغياب التلميحات، وعدم ظهور حالتها في Hub (`T-08`).
- **Improvement Ideas:** إظهار تغذية راجعة تربوية فورية عقب `q1` و`q2`، وإضافة مستوى ثاني بحالة بيانات جديدة.

---

## 3. Health Scores (Part 2 Dimensions, 0–10)

| Dimension | Score | Justification |
|---|---|---|
| **Pedagogy** | **6.5 / 10** | الأفكار التحليلية والمحاكاة الواقعية (مفارقة سمبسون، تحيز العينة، صياغة المشكلة، المنطق الرياضي في الخزائن) ممتازة ودقيقة حسابياً، لكن غياب التوافق العمري للأطفال، القصة/الأخطاء اللغوية في `training-evaluation`، وضعف تغذية الخطأ الراجعة في عدة ألعاب يخصم من الدرجة. |
| **UI / UX** | **6.0 / 10** | الهوية البصرية لبعض الألعاب (`investigation-file`, `decision-matrix`, `behind-the-dots`) جذابة ومميزة، لكن غياب التناسق بين 6 واجهات، إخفاء/قفل 8 من 9 ألعاب، أزرار أصغر من `44px` في `crack-the-code` و`/`، وتداخل الموبايل في `TeamPerformance` يضعف التجربة. |
| **Accessibility** | **6.5 / 10** | Lighthouse Accessibility سجّل `98` مع احترام `prefers-reduced-motion` و`:focus-visible` في أغلب المكونات وRTL سليم، لكن وجود 9 أخطاء `label-content-name-mismatch`، غياب `<main>` في `/` و`crack-the-code`، `4 h1` في `investigation-file`، وتعطيل `outline` على `.gf-star` وغياب دعم عسر القراءة/الكبر يحتاج معالجة. |
| **SEO & Product** | **5.5 / 10** | Lighthouse SEO `100` ووجود `sitemap.xml` و`robots.txt` وJSON-LD ممتاز، لكن غياب `og:image`، وتكرار title/description لكل المسارات، وغياب Cloud Save، ولوحة ولي الأمر/المعلم، وتغطية 2 من 9 ألعاب فقط في analytics السيرفر يحد من نضج المنتج. |

---

## 4. Combined Executive Summary (Parts 1 + 2)

### All 7 Health Scores (0–10)
| Pillar | Score | Source |
|---|---|---|
| **Functionality** | **6.0 / 10** | Part 1 |
| **Pedagogy** | **6.5 / 10** | Part 2 |
| **UI / UX** | **6.0 / 10** | Part 2 |
| **Accessibility** | **6.5 / 10** | Part 2 |
| **Performance** | **4.5 / 10** | Part 1 |
| **Security** | **5.5 / 10** | Part 1 |
| **Code Quality** | **5.5 / 10** | Part 1 |
| **Overall Average** | **5.79 / 10** | **Parts 1 & 2** |

### Overall Top 10 Critical Issues Across Both Parts
1. **[T-06] تضخم الأصول وبطء التحميل (`160 MB` dist / Mobile LCP `9.7s`):** باندل رئيسي `1.13 MB` وصور غير مضغوطة (منها `2.5 MB` في الهبوط).
2. **[T-01] ثغرة تجاوز الحماية لألعاب الـ iframe (`public/`):** ألعاب `crack-the-code` و`decision-matrix` و`investigation-file` متاحة مباشرة بدون auth أو `GameGate`.
3. **[P-01] عدم ملاءمة المحتوى للأطفال + قصة الرشوة (`training-evaluation`):** مصطلحات شركات متقدمة وقصة السايس (50 جنيه) والتوبيخ القاسي غير مناسبة لو المستهدف طلبة/أطفال.
4. **[T-02 & T-03] ثغرة `signup_fallback` (45 ثانية بدون OTP) + غياب ضوابط COPPA/GDPR-K وConsent لـ GA4:** إمكانية تأكيد أرقام الغير، وجمع بيانات شخصية مع تتبع إعلاني وتحليلي بدون age gate أو موافقة مسبقة.
5. **[T-07] تعطل الـ Service Worker (`sw.js`) في `dist/`:** يطلق خطأ console `text/html MIME` على كل مسارات الإنتاج ويلغي الـ Offline PWA.
6. **[T-04 & T-05] ثغرة Excel Formula Injection في `AdminEventArena` + تفعيل `PAYMENT_UI_ENABLED = true` عكس التوثيق + ثقة السيرفر في client scoring.**
7. **[T-08 & P-06] عدم حفظ تقدم 3 ألعاب في Hub (`progress.ts`) + ضياع سجل الفوز لأصحاب الاسم الواحد في `problem-framing` (`ResultScreen.tsx:110`).**
8. **[U-01 & U-02] مشاكل اللمس والـ Responsive:** تداخل HUD في `TeamPerformance` على `360px`، و30 عنصر `<44px` في `crack-the-code`، وأزرار/روابط `<44px` على `/` و`/plans`.
9. **[A-01 & A-02] أخطاء WCAG 2.2 (Label in Name + Landmarks):** 9 أخطاء `label-content-name-mismatch` على `/` وغياب `<main>` في `/` و`crack-the-code` وتكرار 4 `<h1>` في `investigation-file`.
10. **[T-11 & S-02] فشل Lint (12 error) و18 فشل في الاختبارات + غياب CI/CD + غياب Cloud Save وتغطية Analytics لـ 7 ألعاب.**

---

## 5. Quick Wins vs. Long-Term Improvements (Parts 1 & 2)

### Quick Wins (High Impact, Low Effort — `S`)
1. إصلاح `vite.config.ts` (`swDest`) لإنتاج `sw.js` داخل `dist/` وحذف الخطأ المتكرر في console (`T-07`).
2. تطبيق `safeText()` و`URL.revokeObjectURL` في `AdminEventArena.tsx` لإغلاق ثغرة Excel Injection (`T-04`).
3. إضافة `training-evaluation`, `team-performance`, `profit-paradox` إلى `progress.ts` + لف `/games/training-evaluation` بـ `GameGate` + إصلاح شرط `last_name` في `ResultScreen.tsx:110` (`T-08`, `P-06`).
4. إصلاح أخطاء Accessibility الآلية: إضافة `<main>` في `Landing.tsx` و`crack-the-code`، تعديل `aria-label` في `GameCoverCard` و`AuthUI` (`label-content-name-mismatch`)، وإعادة `outline` واضح لـ `.gf-star:focus-visible` (`A-01`, `A-02`, `A-03`).
5. تصحيح الأخطاء الإملائية العربية في `training-evaluation/content.ts` و`behind-the-dots/dialogue.ts`، وتحديث عدد الألعاب في `PlanChoice.tsx` (`P-03`, `U-03`).
6. تكبير أهداف اللمس لـ `>= 44px` في `Landing`, `AuthUI`, `PlanChoice`, و`crack-the-code`, وإصلاح padding الشريط العلوي في `TeamPerformanceGame` (`U-01`, `U-02`).
7. نقل `<meta charset="UTF-8">` لأول سطر في `index.html` وإضافة `og:image` وتحديث `title`/`description` لكل مسار (`T-15`, `S-01`).
8. حسم وضع `PAYMENT_UI_ENABLED` في `paymentApi.ts` ليتطابق مع حالة الإطلاق الموثقة (`T-05`) وإزالة زر Sign Up من `/admin/login` (`T-12`).

### Long-Term Improvements (`M` / `L`)
1. ضغط الأصول (`public/` 138 MB → < 25 MB بتحويل PNG/WAV لـ WebP/OPUS، حذف مجلدات `source/` من `public/`) وتقسيم `index-*.js` (`1.13 MB`) بـ `manualChunks` لخفض Mobile LCP من `9.7s` لأقل من `2.5s` (`T-06`).
2. تأمين ألعاب الـ iframe (`T-01`) أو دمجها كـ Vite routes محمية، وتوفير Cloud Save + لوحة تقدم للمتعلمين/المعلمين/أولياء الأمور + تتبع موحد للـ 9 ألعاب (`S-02`).
3. إنشاء `<GameShell>` و`useGameSession` موحد لإنهاء التشتت المعماري وتكرار الـ 6 محركات، وإزالة monkey-patching في `pf-pause.ts` وتحسين مؤقت 100ms في `training-evaluation` (`T-09`, `T-10`, `T-14`).
4. إعادة هيكلة المحتوى لمسار طلابي خالٍ من قصص الرشوة/التوبيخ وتخصيص تغذية الخطأ الراجعة + أوضاع بدون مؤقت (`P-01`, `P-02`, `P-04`, `P-05`).
5. إعداد GitHub Actions CI/CD وإصلاح أخطاء ESLint والـ 18 اختبار الفاشل (`T-11`).

---

## 6. What's Already Good (Must Preserve!)
- **الالتزام بالـ Reduced Motion:** معظم الألعاب والمنصة تدعم `@media (prefers-reduced-motion: reduce)` واختيار إيقاف الحركة في الإعدادات.
- **مكون `PostGameRating` و`FeedbackButton` الموحد:** تجربة تقييم لطيفة ومصممة بشكل جيد في نهاية كل الألعاب التسع بدون حجب لنتيجة اللعب.
- **الدقة الرياضية للمحتوى:** كل الأرقام والحسابات في `profit-paradox`, `investigation-file`, `decision-matrix`, `reward-decision`, `team-performance`, و`crack-the-code` سليمة 100% ومختبرة رياضياً.
- **عزل `IframeGameShell` عبر `postMessage` و`:focus-visible`:** معالجة آمنة للرسائل بين النوافذ، ووجود `:focus-visible` واضح في أغلب عناصر المنصة و`AdminStats`.
- **حفظ الجلسات ضد الـ corruption وتعدد التابات** في الألعاب الرئيسية، وحماية `Meta Pixel` بـ fail-closed geo-gate، ودفاعات `paymob-*` و`analytics/export.ts`.

---

## 7. Coverage Note
- **تم مراجعته وتجربته فعلياً:** كل الـ 9 ألعاب (كود اللوجيك + النصوص + CSS)، Landing، Plans، Auth، Admin UI/Exports، فحص Playwright عبر 4 مقاسات (`360px`, `800×360`, `768px`, `1280px`) على `/` و`/plans` و3 ألعاب iframe + اختبار لعب فعلي لـ `crack-the-code`, `decision-matrix`, `investigation-file` + فحص screenshots بصرية + Lighthouse Mobile & Desktop.
- **لم يتم تجربته مباشرة بالمتصفح (مغطى بمراجعة الكود فقط):** الشاشات الداخلية للألعاب المحمية بتسجيل الدخول (`problem-framing`, `training-evaluation`, `reward-decision`, `behind-the-dots`, `team-performance`, `profit-paradox`, `/app`, `/admin/stats`) لتجنب التفاعل مع Live Supabase بدون بيئة test معزولة.
