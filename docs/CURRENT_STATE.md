# Current state — 2026-11-10

Short, current status only. Detailed history lives in Git and in [THE_ANALYST_PROJECT_CONTEXT_AR.md](THE_ANALYST_PROJECT_CONTEXT_AR.md).

## Investigation File
- The approved Egyptian Arabic opening, responsive evidence/lab/decision layouts, two tab-specific Felfel hints, and six-step explanation are now on `main`. Felfel now roams safely between fixed screen positions, runs into and out of a hint, and has new run/jump poses; HR and CFO switch to contextual presenting poses. Reduced-motion preferences are respected. Case data, verdict rules, scoring, saves, and platform behavior are unchanged.

## Games (10 in source)
All are in source and in the shared catalog; details in [GAME_REGISTRY.md](GAME_REGISTRY.md).
اسأل صح (free) · مين طفّى المدينة؟ (free) · تقييم التدريب (free) · قرار التكريم · ورا النقط · الشفرة الأخيرة · مصفوفة القرار · ملف تحت التحقيق · أداء الفريق · مفارقة الربح.

## Platform
- Phone/password sign-up with WhatsApp OTP (`phone-auth`); admin via `user_roles`.
- Player setup (character, department, industry), branded arcade hub, public landing showcase, `/plans`.
- Catalog-driven admin statistics (`/admin/stats`) through protected `admin_*` RPCs; CSV/XLSX export.
- Analytics: owner-bound visit/round RPCs, GA4 (one page_view per route), Meta Pixel incl. `CompleteRegistration`.
- SEO: `sitemap.xml`, `robots.txt`, per-route canonical/OG, Organization/WebSite JSON-LD.
- Optional PWA (worker disabled in dev/preview).

## Source, GitHub, publication
- **Source / GitHub:** `main` is synced with Lovable through the `lovable-sync` branch (owner merged; Lovable reported "In sync").
- **Published:** owner reported publishing the version including «أداء الفريق» to theanalystedu.com. Later edits (repository cleanup) are not published until Publish is clicked.

## Payments
Paymob foundation exists (DB tables/RPCs and server functions reported deployed) but the payment button is gated off, sandbox testing waits for credentials, and **no paid entitlement is enforced**. See [PAYMOB_IMPLEMENTATION_STATUS.md](PAYMOB_IMPLEMENTATION_STATUS.md).

## Saves and limitations
- Training Evaluation now saves its reducer, dialogue/subscreen position and active timers per account in the browser; reload opens a resume layer, backgrounding stops sound and timers, and browser Back asks before leaving. Server event elapsed-time/ranking remains unchanged. No cross-device synchronization.
- Training Evaluation downloads every voice, sound and scene image in full (`assetLoader.ts`, retry with backoff, progress shown on Start/Resume) before play, so dialogue never waits on the network; voices are 27 MP3s (80 kbps, the original WAVs were removed from the working tree and remain in Git history) played from in-memory blobs, repeat visits are served from the PWA `analyst-game-audio` cache. Start stays disabled until ready, so server event timing begins after loading. Not published; real weak-network test on a phone still pending.
- Problem Decomposition prefetches its voice lines into memory (retries a stalled line up to 3 times before text-only), confirms in an in-page dialog instead of `window.confirm`, and the iframe host shows a loading layer with a retry after 15 s. Problem Framing shows a compact stage pill on phones. Not published.
- Training Evaluation's session context is isolated from refreshable components so preview updates retain provider/consumer identity without resetting saved progress.
- Game progress is browser localStorage per user (does not sync across devices). Problem Framing also submits completion to the backend.
- The shared feedback button now stays available in every game HUD and keeps category suggestions only, tailored to each game; idea/development feedback requires a written explanation without exposing a character-count rule. After the player acknowledges a result with «إنهاء الجولة», all eight games use the same high-contrast, optional five-star step before replay/exit actions; iframe games reserve a small completion dock instead of covering their result screen. Existing rating storage is unchanged.
- Profit Paradox is implemented in source as a five-level React game with full-viewport office scenes, floating controls, word-by-word character dialogue, automatic focus shifts, shuffled choice cards, interactive margin and revenue-mix charts, win/loss decision endings, a personal three-choice learning review, and a local per-user checkpoint. Four expression sprites were edited from the supplied cartoon characters; the original six poses remain available. No backend changes; it is not published.
- Server evaluators trust client-submitted evidence.
- Problem Framing now uses compact shared Home/Pause/Settings controls, game-only settings, and explicit handling when its saved checkpoint and timer cannot be reconciled. The office replay action was removed. Its existing per-user save keys remain unchanged.
- Problem Framing scene checkpoints now retain dialogue phase and line for the Mansour briefing, VELARO arrival, and ending call. The scene-progress record reads the prior single-scene format; older saves that never recorded a line can only resume at that scene's start.
- Reward Decision Level 1 limits analysis to mean and median, uses a sticky boardroom handoff, a five-turn meeting with line-specific visuals, a three-card decision, two short calls, and a three-star win/loss result; its existing run controller, exact-position save, HUD sound, and restart settings remain in place. Behind the Dots keeps its own timed reducer and audio buses, with a compact settings entry and confirmed restart. Team Performance now saves its per-user round phase, selected answer, score, outcome, and option order locally.
- Crack the Code, Decision Matrix, and Investigation File remain iframe games. `IframeGameShell` exposes only commands acknowledged by the same-origin game. Crack the Code and Decision Matrix pause their actual timers and narration; Investigation File has no round timer and pauses interactions/animations/audio. The external 3rem return strips were removed from Decision Matrix and Investigation File.
- Investigation File now stores an optional owner-scoped checkpoint (scene, dialogue position, selections, hints, mix controls, and verdict choices) alongside the prior v1 progress record. Older in-progress records without a checkpoint still open at the introduction; completed outcomes remain intact.

## Known risks / pending
- Staged, not applied: `docs/pending-sql/0023_event_begin_once.sql` (the HR Café play clock starts once per round). `phone-auth` `recovery_start` now answers cooldown/rate-limit like an unknown number; it is source only until the function is deployed. The live `profiles` policy was read on 2026-12-17: `WITH CHECK` and column-level UPDATE grants keep `phone`, `user_id` and roles non-writable by players.
- `npm run lint` has pre-existing errors.
- Unused shadcn UI packages remain installed (kept to avoid breaking generated UI components).
- Root `sw.js` / `workbox-*.js` are PWA build outputs written by `vite.config.ts` (`swDest`); kept until the PWA output path is reviewed.
- Search Console not connected; public `/games` page deferred.

## The HR Café event (2026-11-25)
- Training Evaluation camera layers now separate crossfade, rig movement, dialogue focus and image drift. Car entry pushes in, driving adds restrained shake/pan/speed edges, parking maneuvers then settles, office scenes drift slowly, and endings use a brief punch with outcome-colored edges. Location changes dip to dark; same-location art dissolves. Motion pauses with the existing game lifecycle and respects reduced motion; gameplay, audio and save timing are unchanged. Not published.
- First three games: «اسأل صح», «مين طفّى المدينة؟», «تقييم التدريب», open to signed-in players. Remaining games retain Coming Soon locks for ordinary players (including host-route navigation), with admin preview access. Payment settings/enforcement are unchanged.
- Problem Decomposition was imported in full from its project with all 19 scoped media assets re-uploaded, isolated per-user graph snapshots and platform Home/Pause/Settings/Restart/final-rating controls; no source project changes, Cloud writes or publication. 19 targeted tests passed; isolated mobile challenge through city and sales to final victory/rating, active-timer reload, settings/pause and ordinary-player/admin availability checked; desktop entry and all 19 media responses checked. Full guided tutorial and physical-device audio remain unverified.
- Training Evaluation uses one settings control for pause, resume, games navigation and confirmed local restart; the same options appear on the offer/confirmation page. Mobile analysis time sits on the top HUD row. Restart does not reset server event results.
- Training Evaluation briefing, parking, training meeting and ending calls use audio-led auto-advance with guarded Next/Back; scene-entry actions are separate screens. Parking choices are mandatory and outside the dialogue; repeated clicks cannot cross phases or change a committed payment. Existing owner saves, scoring and server timing are retained. The supplied street ambience loops from car entry until Tarek's meeting, and the supplied whistle sounds only on the attendant's first parking appearance and first email-popup appearance, never on subsequent replies; both follow saved pause/mute lifecycle.
- Event signup now collects email, removes sector, and limits department to L&D, HR & People, Others. The event Excel export includes profile email. Recommendation sending has a saved success confirmation before a pausable incoming-call phone with Seif or «السايس»; answers retain existing ending dialogue/scoring. Real-account signup/export not verified; frontend not published.
- Live screen `/event/arena`: admin starts, then a 5-minute countdown; ranking is by each player's server-measured play time and stays hidden until the admin presses "إعلان النتائج" (migration 0017 applied). Vouchers were retired (2026-12): the voucher badge, card, download and the arena release button are removed from the frontend; old `event_*` voucher SQL stays unused and unchanged. Game ending: Seif call (win) or attendant call (loss/timeout), then a Booth card that redirects to `/event/offer` after 5 s. Install prompt restored. Frontend publication is separate.
- phone-auth: event-scale 5,000 signups/code requests per hour per IP, 30s resend; leaked-password check off. A pending signup can enter with the same phone/password after 45 seconds without OTP, or immediately after a server-recorded WhatsApp provider failure (including an 8-second provider timeout). Registration details are verified as saved before either path; failed profile saves remove the incomplete auth account. Deployed to the live backend.

- 2026-11-26 HR Café: sign-up details (email/company/department) were silently rejected by old profile department rules — rules removed, verified saving. Single name allowed; password = any 8+ chars (leaked-password check off by owner decision). Character/work-details screens removed (/setup, /profile/work redirect to /app). Arena hides counts/title; admin controls behind a gear. Dashboard keeps per-round rankings across resets (`event_admin_history`).
