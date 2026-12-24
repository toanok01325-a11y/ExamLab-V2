# ExamLab

Static mobile-first PWA built with semantic HTML, CSS and vanilla JavaScript. No runtime or build dependencies.

## Architecture
- `index.html`: SPA shell, dialogs, accessible controls and script loading order.
- `css/style.css`: mobile-first light/dark design, safe-area handling and desktop layout.
- `js/storage.js`: versioned, guarded LocalStorage access for history, drafts, custom exams and theme.
- `js/parser.js`: validates exam schema and parses the documented Vietnamese plain-text format.
- `js/exam-engine.js`: pure exam ordering, option remapping, timestamp timer, scoring and topic analytics.
- `js/charts.js`: responsive canvas score and progress charts.
- `js/app.js`: state, rendering and interaction orchestration.
- `sw.js`: versioned, relative-path Service Worker; network-first navigation/data and cache-first static assets.
- `assets/icon.svg`, `assets/icon-192.png`, `assets/icon-512.png`: app installation icons.
- `data/exams.json`: catalog; question files are in `data/questions/`.
- `tests/acceptance.mjs`: dependency-free end-to-end acceptance run (static server + headless Chrome over CDP).

## Exam schema
An exam has a unique `id`, `title`, `category`, difficulty (`Cơ bản`, `Trung bình`, `Nâng cao`), positive `durationMinutes`, and a non-empty `questions` array. Each question has unique `id`, `topic`, `text`, exactly four string `options`, integer `answerIndex` from 0–3 and `explanation`.

## Run
Serve the workspace root (do not open as `file://`): `python3 -m http.server 8000`, then visit `http://localhost:8000`. This works on GitHub Pages as well.

## Test
`node tests/acceptance.mjs` (Node 18+, needs a local Chrome). It serves the workspace itself, drives headless Chrome over the DevTools protocol with real mouse/keyboard events at 1280x800 and 390x844, and prints a pass/fail table. Set `CHROME_PATH` if Chrome is not at the default location, and `QA_SHOT_DIR=<folder>` to also dump PNG screenshots of the key screens.

## Status
Phase 3 production polish is implemented. Desktop and mobile question filters share one state; the hero total follows the current library; both question legends use the same four state classes. The Service Worker uses relative URLs, a network-first strategy for navigation and question data, a cache-first strategy for static files, and removes outdated ExamLab caches. Manifest includes SVG and 192/512 PNG icons.

Charts retain their data and redraw at device-pixel ratio on theme changes, resize, and orientation changes. The parser accepts Vietnamese numbered stems (`Câu 1:`, `Câu 1.`, or `1.`), upper/lowercase A–D option markers, multiline stems and `Đáp án đúng`; explanations are optional. Swipe switching requires a strongly horizontal gesture, ignores touches starting on answer buttons, handles cancellation and scrolls the new question into view. Timestamp-based session state preserves shuffled options and the displayed correct index across draft resume and wrong-answer retry.

Question font scale is persisted locally. Backup export/import includes exam history and custom exams; restore validates exam schemas, deduplicates history, and merges without replacing existing custom exams on ID collision. Dynamic content is rendered as text rather than injected HTML. Validation is `node --check` plus JSON parsing for the sources, and `node tests/acceptance.mjs` for the end-to-end behaviour.

The exam room has a keyboard shortcut layer (ArrowLeft/ArrowRight to change question, `f` to flag, `Escape` to close dialogs, `1`-`4`/`A`-`D` to answer) that is ignored while a dialog is open or while focus sits in an input, textarea, select or contenteditable node. Desktop shows its own prev/next/flag row above the question chips; both sizes share one state and one set of handlers. Charts never measure while hidden (`display: none`), always re-render at the current device-pixel ratio, and the top bar height is a single `--topbar-h` token so the exam page never scrolls a few pixels.

The app remains 100% static with no runtime libraries. Serve from a secure web origin (or localhost) for Service Worker installation; GitHub Pages is supported. First visit requires network access, with cached core files available after the Service Worker install completes.

## Visual refresh
The 2026 visual pass refines the light/dark token palette, adds Vietnamese-capable Be Vietnam Pro and JetBrains Mono with system fallbacks, inline SVG statistic/theme icons, layered surfaces and GPU-friendly hover, ripple, reveal, swipe-feedback and theme-transition motion. A score celebration uses a temporary pointer-transparent canvas. `js/motion.js` is included in the Service Worker core cache. Core exam logic, storage and DOM ids remain unchanged; verify the acceptance suite before release.

## ExamLab V2 ambient media
V2 keeps the optimized Google Flow bokeh MP4 (`assets/media/celebration-bg.mp4` ~1.08 MB, H.264 `yuv420p`, `-an`, `+faststart`, 720p) with instant poster (`celebration-poster.jpg`). It activates only inside `.score-panel` when `score >= 8.0/10` alongside confetti and count-up, pausing on exit. No video runs on Dashboard or inside `#exam-page`; the legacy Hero video (`hero-ambient.mp4`, `hero-poster.jpg`) was removed. Playback pauses via `visibilitychange` and disables cleanly under `prefers-reduced-motion: reduce` or `navigator.connection?.saveData`. `sw.js` uses isolated cache prefix `examlab-v2-` (currently `examlab-v2-cache-10`) and bypasses video/range requests (`206`). `manifest.json` uses relative `./` paths for deployment at `/ExamLab-V2/`.

## Active question banks (243 questions)
- `data/questions/Thue_99_cau_loc_trung_ExamLab.json` (`thue-99-cau-loc-trung`, `Thuế`, 99 câu, 60 phút).
- `data/questions/Lich_su_Dang_69_cau_ExamLab.json` (`lich-su-dang-69`, `Lịch sử Đảng`, 63 câu sau khi lọc trùng, 65 phút).
- `data/questions/Lich_su_Dang_cuoi_ki_81_cau_thu_tu_goc_ExamLab.json` (`lich-su-dang-cuoi-ki-81-thu-tu-goc`, `Lịch sử Đảng`, 81 câu, 40 phút).
Orphaned drafts referencing removed exam IDs and malformed draft/history records are pruned or skipped safely by `js/storage.js` and `js/app.js`.

## Session 1/4 progress (data & parser)
- Cleaned all 3 question banks and synced `questionCount` in `data/exams.json` (total 243 questions; 6 identical shuffled duplicates removed from `lich-su-dang-69`, 5 shared generic stems differentiated in `thue-99-cau-loc-trung`).
- Replaced truncated/garbage `options[3]` in `thue-065` and `thue-087`, fixed duplicate options in `thue-037`, `lsd-48`, `lsd-52`, completed truncated option A in `lsd-25`, and moved internal audit notes (`Azota`/`đề gốc`/`ảnh chụp`/`Excel`) out of `explanation` into non-rendered `reviewNote`.
- Added `tools/validate-data.mjs` to validate JSON integrity, required fields, `questionCount`, unique options, garbage/internal notes, and duplicate stems.
- Updated `js/parser.js` (and import preview/toast in `js/app.js`) to generate positional IDs (`q1`, `q2`, …), report skipped questions with reasons, preserve numeric ratios like `500 / 1.000`, support single-line questions, and allow optional `explanation` in `validateExam`.

## Session 2/4 progress (state, dialogs & features)
- Added centralized `openDialog` / `closeDialog` in `js/app.js` across all modals (`setup-modal`, `import-modal`, `confirm-modal`, `action-modal`, `expired-modal`) and `#question-sheet`, with `#app` `inert`, Tab/Shift+Tab focus trap, and focus restoration. Replaced all native `confirm()` calls with `#action-modal`.
- Hardened draft & session lifecycle: `stopClock()` + `session = null` on discard/exit, `saveDraft` gated to active `#exam-page` (preventing `pagehide` resurrection), practice mode never auto-submits, expired exam drafts open 3-choice `#expired-modal` (Nộp bài / Làm lại / Xem lại) without clearing draft, and `js/storage.js` surfaces `QuotaExceededError` via `onError`.
- Added `examlab.v1.lastResults` and `examlab.v1.wrongBook` (plus `clearAll` keeping theme/fontSize), full history records (`examId`, `mode`, `blank`), `#history-page` (with clear-all confirmation), `#wrong-book-page` (auto-collected wrong items, direct retry, per-item delete), debounced diacritic-insensitive Vietnamese search (`normalizeVi`), and `pushState`/`popstate` navigation.

## Session 3/4 progress (Study Desk UI, A11y & CSS consolidation)
- Rewrote `css/style.css` into one unified Study Desk token system (Light `#F6F7FB`/`#FFFFFF`/`#EFF2F9`/`#4A57E8`, Dark `#0E1120`/`#161A2B`/`#1E2337`/`#8E9BFF`, focus `#1F2ACB`/`#C9D0FF`, spacing `4–64`, radius `10/14/18/24/999`, 3 elevations, motion `140/200/320ms`, type `11–44px` with `tabular-nums`), removed duplicate `.hero`/`.legend-*` overrides and global `overflow-wrap: anywhere`, and dropped external Google Fonts CDN links.
- Added inline pre-paint theme script in `index.html` respecting `examlab.v1.theme` and `prefers-color-scheme`, skip link, exam `<h1>`, `role="radiogroup"`/`role="radio"`/`aria-checked` with focus retention, removed `aria-live` from `#timer`, added `aria-pressed` on filter chips, and dynamic canvas `aria-label` text alternatives.
- Upgraded Dashboard (gradient Hero + `88px` ring + 3 real stats, no Hero video; 1-row stat cards with deltas; area chart with dots/dates/tooltip + `160px` empty CTA; sticky search, counts & clear-filters, colored category chips, `"Gần nhất X/10 · N lượt"`, `48px` CTA, skeletons), Exam Room (hidden topbar, `56px` header with mode badge & progress, `≥56px` 5-state options, solid bottom bar, segmented sheet + `44px` grid + flag dot + `12px` legend), Results (`160px` ring + grade pill, `56px` metric pills, `"Tên — thanh — 2/3 (67%)"` with `<50%` warning, collapsible `<details>` explanations + `"Làm lại câu này"`, sticky mobile actions), Dialogs (stepper + `10/20/40/Tất cả` presets), pill Toast, and personal footer (`≥44px` pills + heart Easter egg). Bumped `sw.js` cache to `examlab-v2-cache-4`.

## Session 4/4 progress (perf, PWA, SEO & V2 deploy)
- Removed remaining `hero-poster.jpg` reference from `sw.js` and `JetBrains Mono` from `css/style.css`; zero external CDN fonts.
- Implemented true lazy-loading of question banks: dashboard only fetches `data/exams.json` (~1.4 KB), saving ~219.4 KB until an exam is actually started (`ensureExamLoaded`).
- Updated `sw.js` to `examlab-v2-cache-5` with `Promise.allSettled` precaching and `SKIP_WAITING` messaging, paired with the `"Có bản mới"` reload toast (`#sw-update-toast`) in `index.html` / `js/app.js`.
- Added `canonical`, `og:`, `twitter:` meta tags, favicon links, `robots.txt`, `sitemap.xml`, `404.html`, and updated `manifest.json` (`id: "/ExamLab-V2/"`, no `"V2"` in `name`/`short_name`, `orientation: "any"`, `shortcuts`, real `screenshots` in `assets/screenshots/`).
- Verified 9/9 scenarios, 0 console errors, 0 JS exceptions, 0 overflow (`320/390/1280`), 0 tap-target violations (`≥44px`), `CLS=0`, and 25/25 WCAG contrast pairs in headless Chrome (`_audit/shots/after/`).

## WOW Factor UI/Motion pass (local, not pushed yet)
- Added GPU-composited Aurora Mesh Hero (`::before` `transform` drift), tactile glassmorphism hairline highlights (`--el-glass`), rAF-throttled desktop spotlight (`--mouse-x`/`--mouse-y`) + ±3.5° 3D tilt (fine pointer only), sliding pill indicator for `.tab-list` and `.sheet-filter.segmented`, SVG gradient Hero ring (`#heroRingGrad`) with count-up, gradient glowing Results score ring (`js/charts.js`), directional question slide (`.slide-next`/`.slide-prev`), practice emerald glow / `±4px` shake, progress track shimmer, confetti+stars celebration at `>=70%` (`score10 >= 7`, 3s auto-cleanup), and frosted `.egg-toast` with shimmering footer hairline.
- Fixed verified mobile P1 bug from QA screenshot (`_audit/shots/wow/exam-dark.png`): `.exam-top` wrapped cleanly into 2 spacious rows at `≤520px` so the exam title & `"Ôn tập"` badge no longer truncate to `"N."` (verified `0` overflow even at `320px`). Bumped `sw.js` to `examlab-v2-cache-6`. Full QA findings & next 3 prompts saved in `_audit/next-upgrade-plan.md`.

## Polish, Print & Chart A11y pass (local, not pushed yet)
- Merged the trailing `Phase 1 WOW Layer` block in `css/style.css` into its original sections, removing duplicate `.hero`, `.stat-card`, `.exam-card`, `.modal`, `.egg-toast`, `.score-panel`, `.site-footer`, `.footer-pill`, and `.tab-list` blocks while preserving Aurora, glassmorphism, spotlight, 3D tilt, sliding pill, shake, shimmer, and reduced-motion rules.
- Added subtle Light/Dark scrollbar styles (`scrollbar-width: thin` + `::-webkit-scrollbar*`), `.sr-only` utility, canvas `:focus-visible`, `.chart-tooltip.is-below`, and a clean `@media print` stylesheet for `#results-page` and `#wrong-book-page` (hiding topbar/footer/buttons/modals/video/confetti and keeping cards unsplit). CSS size: `60,758 B` → `60,135 B` before `@media print` (`-623 B`), `62,975 B` total including `@media print` (`+2,834 B`).
- Upgraded `js/charts.js` with keyboard inspection (`tabIndex=0`, `ArrowLeft`/`ArrowRight`/`Home`/`End`/`Escape`, active halo ring), `.sr-only` summary list (`#chart-sr-list`) + `aria-live="polite"` readout (`#chart-sr-live`), edge-safe tooltip clamping/flipping (`.is-below`), and word-boundary title truncation (`…`).
- Cleaned up active `.confetti-layer` immediately when leaving `#results-page` in `js/motion.js` so confetti never bleeds onto `#history-page` or `#dashboard`.
- Deleted unused `assets/media/hero-ambient.mp4` (`664,039 B`) and `assets/media/hero-poster.jpg` (`28,044 B`) after confirming `0` references, and bumped `sw.js` cache to `examlab-v2-cache-7`.
- Verified in headless Chrome CDP: CSS `{}` `depth=0`/`minDepth=0`, `0` `innerHTML`/`confirm()`, `0` lazy-load question JSON requests on Dashboard, `0` JS/log errors, `0` overflow (`320/390/1280`), keyboard tooltip clamped inside panel on both `Home` and `10.0` top-edge points, `@media print` hiding chrome on both `#results-page` and `#wrong-book-page`, and saved/inspected screenshots in `_audit/shots/polish/` (`chart-keyboard-tooltip.png`, `exam-grid.png`, `setup-modal.png`, `results-confetti.png`, `history-page.png`, `wrong-book-page.png`).

## Study Goal, Streak & Keyboard Shortcuts pass (local, not pushed yet)
- Added `examlab.v1.studyGoal` (`{ dailyTarget, dailyDone, streak, lastActiveDate }`) in `js/storage.js` with local `YYYY-MM-DD` date helpers (`getLocalDateKey`, `shiftLocalDateKey`), validation/pruning (120 most recent dates), `QuotaExceededError` handling, `clearAll()` removal (preserving `theme`/`fontSize`), and `backup` export/restore merge in `js/app.js`.
- Auto-tracks progress on first answer per question (no double-count when switching options) and ensures streak updates on exam completion when `answeredCount > 0`.
- Added Dashboard `#study-goal-strip` directly beneath `.stats-grid` (`X / Y câu hôm nay`, gradient progress track, `🔥 N ngày` pill with WCAG AA Light/Dark contrast, `Mục tiêu` button) and `#goal-modal` (`10/20/40/60` presets) using `openDialog`/`closeDialog`.
- Added exam room `#shortcuts-modal` (`←`/`→`, `1–4`/`A–D`, `F`, `?`, `Esc`) triggered via `?` key (toggles open/close outside form inputs) or `#open-shortcuts` inside `#desktop-question-nav`. Bumped `sw.js` cache to `examlab-v2-cache-8`.
- Verified in headless Chrome CDP (`_audit/shots/goal-shortcuts/`): yesterday streak `3 → 4` on answering 2 questions (switching Q1 option did not double-count), `?` opens `#shortcuts-modal` with `#app.inert=true` & focus trap, `Escape` closes cleanly, `clearAll()` removes `studyGoal` while keeping `theme`, `0` JS/log errors, `0` `innerHTML`/`confirm()`, `0` overflow (`320/390/1280`), all new tap targets `=44px`, and CSS `{}` `depth=0`.

## Wrong Book 3D Flashcard (Leitner) & Release pass
- Upgraded `#wrong-book-page` with sliding-pill mode switch (`Danh sách` / `Thẻ ghi nhớ`), GPU 3D flip (`rotateY(180deg)` with `prefers-reduced-motion` cross-fade fallback), Grid overlay faces (`inert` toggled on hidden face), Leitner box badges (`Hộp 0/1/2`), `Chưa nhớ` (`box → 0`, `wrongCount++`), `Đã thuộc` (`box: 0→1→2`, `nextReviewAt` +1d/+3d, removal prompt via `#action-modal` at `box >= 2`), key-tracked deck advancement (re-sorting never jumps back to the just-reviewed card), and `Space`/`Enter`/`ArrowLeft`/`ArrowRight` shortcuts (ignored when a dialog or form input is active).
- Added backward-compatible `box` and `nextReviewAt` normalization plus `updateWrongQuestion()` in `js/storage.js` (missing fields default to `box: 0, nextReviewAt: 0`; answering wrong again resets `box: 0`).
- Bumped `sw.js` cache to `examlab-v2-cache-9` and registered `.wrong-mode-switch` in `js/motion.js` for the sliding pill.
- Verified in headless Chrome CDP (`_audit/shots/flashcard/`): `0` JS/log/404 errors, `0` lazy-load question JSON requests on Dashboard, `0` overflow (`1280/390/320`), all tap targets `≥44px` (`48px` on flip/action buttons), Light/Dark contrast `5.38–16.71:1` (`≥4.5:1`), `prefers-reduced-motion` `transform: none`, Space/Enter flip & dialog guard, `box 0→1→2` modal, and `Chưa nhớ` reset `box 1→0`.
- Published web runtime files to `toanok01325-a11y/ExamLab-V2` (`main`) and removed unused `assets/media/hero-ambient.mp4` & `assets/media/hero-poster.jpg` from remote (excluding `_audit/`, `tests/`, `tools/`).

## Peak UX, Smart Filters, Topic Drill, Print/Undo & CI pass
- Added Dashboard due-review badge (`Sổ tay (N đến hạn)`) on `#open-wrong-book`, live online/offline topbar pill (`#connection-pill`, amber `.is-offline` on `offline`), and softer outer focus halos on `#progress-chart` and `.flashcard-stage`.
- Upgraded `#wrong-book-page` with shared Leitner/due filter chips (`Tất cả`, `Đến hạn`, `Hộp 0/1/2`) + topic dropdown (`#wrong-topic-filter`) filtering both List & Flashcard modes, Undo action toast (`notify` + `restoreWrongQuestion`), **`Sao chép`** buttons (Exam Room, Wrong Book list, Flashcard back), **`In sổ tay`** & `beforeprint`/`afterprint` fallback so `Ctrl+P` prints neatly even from Flashcard mode, and horizontal touch swipe on `#flashcard-stage` (left → next, right → prev).
- Upgraded `#results-page` with aligned 4-column topic bars (`Luyện ngay` one-tap Practice drill for `<100%` topics, `✓ Vững` for `100%`), **`In kết quả`** button, and `Enter` key advancing answered questions in Practice mode (`#shortcuts-modal` updated).
- Added `.github/workflows/ci.yml` checking JS syntax (`node --check`), JSON catalog & `questionCount` sync, CSS `{}` balance, and security hygiene (`innerHTML`/`confirm()`/stale media refs) on every push/PR to `main`. Bumped `sw.js` cache to `examlab-v2-cache-10`.
- Verified in headless Chrome CDP (`_audit/shots/peak/`): `0` JS/log/404 errors, `0` lazy-load question JSON requests on Dashboard, `0` overflow (`1280/390/320`), all new tap targets `=44px`, contrast `5.5–7.75:1` across Light/Dark new components, Undo restores exact item (`box: 2`), Flashcard print fallback displays all cards while hiding chrome, swipe `1/3 → 2/3`, topic drill launches Practice & `Enter` advances `1/4 → 2/4`, and CSS `{}` `depth=0` (`73,781 B`).

## Google Sheets Webhook & Author Mailbox pass (local, ready to push)
- Created `ExamLab-Logs` Google Sheet (`1zKlUM5ITfENrxjhzI_YZYdg4gKZybfCnyDNq-FxX8Ns`) and deployed bound Apps Script Web app (`ExamLab Logs v1`, `Execute as: Me`, `Who has access: Anyone`) at `/exec`.
- Added `js/telemetry.js` (`ExamTelemetry.sendExamResult`, `sendFeedback`) posting `text/plain;charset=utf-8` JSON payloads with `mode: 'no-cors'` (no CORS preflight, silent offline skip, `keepalive: true` on `exam_result`) to the `/exec` webhook.
- Added `examlab.v1.userName` in `js/storage.js` (included in `clearAll()` while keeping `theme`/`fontSize`), optional `#setup-user-name` input in `#setup-modal`, footer pill **`Nhắn gửi tác giả`** (`#open-feedback`), and `#feedback-modal` (`Nhắn nhủ`/`Góp ý`/`Báo lỗi đề`/`Động viên` mood chips, optional sender, required 1000-char textarea, live counter & inline validation) via `openDialog`/`closeDialog`.
- Updated `sw.js` to `examlab-v2-cache-11` precaching `./js/telemetry.js` and `index.html` script order. Verified real POSTs return `HTTP 200 {"ok":true}`, Chrome CDP QA passed (`0` errors/404/overflow, all tap targets `=44px`, `_audit/shots/sheets/`).

## Audit Round 1 bug-fix pass
- **JS/Logic (`js/app.js`, `js/motion.js`, `js/telemetry.js`, `js/parser.js`)**: guarded Practice `Enter` with `closest('button,a')`; added `e.repeat` guards on arrows/`1–4`/`A–D` and ignored flashcard arrows when `items.length <= 1`; moved focus to `#flashcard-stage` before marking hidden face `inert`; unified `#question-card` & `motion.js` swipe thresholds (`ExamSwipeConfig`: `minDx: 56, ratio: 1.4, maxDt: 800`, multi-touch cancel, `changedTouches.length`, boundary no-op); added `fcJustSwiped` (`320ms`) and `touch-action: pan-y` on `#flashcard-stage`; guarded `nodeType === 1` before `.closest()` and reset spotlight/tilt `activeCard` on `pointerleave`/`blur`/`visibilitychange`/`reduced-motion`/card mutations.
- **State/Dialogs/Telemetry**: guarded `start-exam` race condition after `await ensureExamLoaded`; separated `sourceExam`/`sourceExamId` across Topic Drill, Wrong Book, and retry-one so `retry-all` always opens the original exam; synced `#retry-wrong-book` label & behavior to filtered list (`Ôn lại (N câu)`); ran `actionCancelHandler` on any non-confirm close (`×`, backdrop, `Escape`, `Hủy`) and deferred `box = 2` update until confirmation in `handleFlashcardKnown`; reset `pendingFeedbackMood` on send success, cleared `#import-message` on backup file selection, validated `lastResults` & numeric `history` fields during `restoreBackup`, and clamped `currentIndex` on resume; added 10s `AbortController` timeout + CORS status check in `js/telemetry.js` (with neutral fallback text on unverified `no-cors` exam results and explicit timeout/offline/network messages); cleaned technical English text (`QuotaExceededError`, `HTTP server`, `ExamLab backup`, `validateExam` labels).
- **CSS/UI (`css/style.css`)**: capped `.desktop-question-nav` height with internal `#desktop-question-grid` scroll; fixed `.bottom-sheet` `@keyframes sheet-in` horizontal jump at `600–899px` via `--sheet-x`; fixed `320px` overflow/wrapping (`.question-grid` 5 cols in `.bottom-sheet`, `.preset-row` 2 cols under `400px` + `.preset-chip` padding/nowrap, 2-row `.exam-top` in Practice mode, unclipped 2-row `.result-actions`); lifted `.sw-update-toast`/`.egg-toast` above mobile sticky bars (`82px` / `128px` at `≤360px` results); enlarged `.footer-heart`/`.footer-author` to `≥44px`; scoped card/option/control `:hover` to `@media (hover: hover) and (pointer: fine)`; raised contrast on `--toast-action-*`, `--muted` over Aurora, `::placeholder`, and `--track-bg` (`.goal-track`); overrode dark tokens to dark-on-light and disabled transitions inside `@media print`; deduplicated `.topic-row`.
- **PWA & Routing**: added `"form_factor": "narrow"` for `mobile-light.png` in `manifest.json`; read `location.hash` on startup for `#history-page` and `#wrong-book-page`; switched `404.html` links/assets to `/ExamLab-V2/`; bumped `sw.js` to `examlab-v2-cache-12`. Left `assets/icon-192.png`, `assets/icon-512.png`, and `data/questions/Thue_99_cau_loc_trung_ExamLab.json` untouched (`thue-028`, `thue-060`, `thue-086` pending user review).
- Verified `node --check` on all JS + `sw.js`, JSON catalog/243 questions, `manifest.json`, CSS `{}` balance (`77,883 B`, `depth=0`), zero `innerHTML`/`confirm()`/stale media refs, and `19/19` headless Chrome CDP assertions (`0` console/JS errors, `0` overflow).

