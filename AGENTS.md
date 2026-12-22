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

## ExamLab V2 ambient video
V2 adds optimized Google Flow ambient MP4 backgrounds (`assets/media/hero-ambient.mp4` ~0.63 MB and `assets/media/celebration-bg.mp4` ~1.08 MB, H.264 `yuv420p`, `-an`, `+faststart`, 720p) with instant JPEG posters (`hero-poster.jpg`, `celebration-poster.jpg`). The Hero video fades in on `canplay` with Light/Dark calibrated directional scrims; the celebration bokeh video only activates inside `.score-panel` when score >= 8.0/10 alongside confetti and count-up, pausing on exit. No video runs inside `#exam-page`. Playback pauses via `IntersectionObserver` and `visibilitychange`, and disables cleanly under `prefers-reduced-motion: reduce` or `navigator.connection?.saveData`. `sw.js` uses isolated cache prefix `examlab-v2-` (`examlab-v2-cache-2`) and bypasses video/range requests (`206`). `manifest.json` uses `short_name: "ExamLab V2"` and relative `./` paths for side-by-side deployment at `/ExamLab-V2/`.

## Active question banks (249 questions)
- `data/questions/Thue_99_cau_loc_trung_ExamLab.json` (`thue-99-cau-loc-trung`, `Thuế`, 99 câu, 60 phút).
- `data/questions/Lich_su_Dang_69_cau_ExamLab.json` (`lich-su-dang-69`, `Lịch sử Đảng`, 69 câu, 65 phút).
- `data/questions/Lich_su_Dang_cuoi_ki_81_cau_thu_tu_goc_ExamLab.json` (`lich-su-dang-cuoi-ki-81-thu-tu-goc`, `Lịch sử Đảng`, 81 câu, 40 phút).
Orphaned drafts referencing removed exam IDs and malformed draft/history records are pruned or skipped safely by `js/storage.js` and `js/app.js`.
