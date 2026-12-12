# Changelog

All notable changes to **FolioMD** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [v1.4.1] - 2026-12-12

### CI & Maintenance

- **build**: update gradle cache and optimize webview rendering ([f5eb144](https://github.com/NK2552003/FolioMD/commit/f5eb14451f9e7836dbcbc86eb16ae2c0f776176b))

## [v1.4.0] - 2026-12-11

### Added

- **ui**: add boot splash screen and improve mobile components ([0f263da](https://github.com/NK2552003/FolioMD/commit/0f263da94f9715a8db7d75e1651a5194404b26bd))

## [v1.3.0] - 2026-12-11

### Added

- **Notion-Style Full-Content Preview Editing**: Upgraded `Live` and `Blocks` editing modes so full note content remains visible and directly editable inline without cramped clipping or truncated editors, with smooth auto-growing editors, rich inline blocks, and reliable synchronization back to standard `.md`.

### Fixed

- **Horizontally Scrollable & Readable Tables**: Fixed Markdown, Preview, Live Inline, and Notion database tables so wide tables scroll cleanly left-to-right inside responsive containers while keeping cell text readable and preventing page overflow.
- **Android Play Protect & Release APK Packaging**: Switched automated Android CI builds from debuggable APKs to signed, non-debuggable Release APKs (`assembleRelease`), removed unused high-risk Android permissions (`READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `READ_MEDIA_*`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `SYSTEM_ALERT_WINDOW`), and cleaned up unused server dependencies from `package.json`.
- **Vault & Editor Reliability Loopholes**: Hardened vault state persistence, remote Markdown importing, note locking, and media upload validation to eliminate edge-case glitches and invalid file handling.

### Security

- Enforced HTTPS-only network security configuration on Android, hardened `MainActivity` WebView settings and incoming share/view intent validation, tightened `FolioMDNativePlugin` file and URL checks, and restricted rich media uploads to safe image, audio, video, and document MIME types.

## [v1.2.1] - 2026-12-08

### Fixed

- **Keyboard-Only Auto-Hide for Bottom Editor Bar**: Updated `KeyboardEditorBar` (and Android `adjustResize` / `visualViewport` keyboard dismiss detection in `App.tsx`) so on mobile the bottom editor formatting bar appears exclusively above the opened soft keyboard and automatically hides as soon as the keyboard closes.
- **Restored v1.1.1 Sculpted Center-Cut Floating Dock with Real Glass Blur**: Restored the exact `v1.1.1` rounded-shoulder concave cradle floating dock and elevated center `+` orb using dynamic CSS `clip-path: path(...)` (`ResizeObserver`) instead of `mask-image`, preserving both the signature notched dock silhouette and live macOS frosted `backdrop-filter` blur on Android WebView.
- **Secondary Header Icon Overflow in Editing Modes**: Fixed the editor secondary header icons overflowing horizontally on narrow mobile screens in `Live` and `Source` modes by keeping redundant mobile insert actions (`Image`, `Link`, `Insert Studio`) in the keyboard-docked toolbar (`hidden sm:inline-flex` in top sub-header), aligning sub-header width cleanly (`inset-x-3`), compacting mobile button touch sizing (`32px`), and adding a non-clipping `min-w-0 overflow-x-auto no-scrollbar` safeguard.

## [v1.2.0] - 2026-12-08

### Added

- **Live Inline Editor Mode (Zero-Markdown-Needed Visual Studio)**: Added a dedicated `Live` editor mode (`LiveInlineEditor`) where headings, rich text, checklists, callouts, flashcards, interactive spreadsheet tables, KaTeX math equations, Mermaid trees/flowcharts/mindmaps/timelines/sequence/Gantt/state/pie diagrams, and interactive math function graphs/bar charts render **live inline** right inside the document. Tapping any block opens its built-in no-code visual builder (20-key math formula pad, guided `+ Add Step` / `+ Add Branch` / `+ Add Event` diagram builder, curve presets, editable table cells) alongside live contextual smart suggestions — all saved losslessly as standard `.md`.
- **Keyboard-Docked Editor Toolbar & Visual Insert Studio**: Moved the editor formatting row from the top chrome to a macOS frosted-glass toolbar docked directly above the opened soft keyboard (via `window.visualViewport` + focus preservation) with Undo/Redo, contextual smart suggestion chips, keyboard dismiss, and a searchable 25+ block **Visual Insert Studio** drawer.
- **iOS 26/27 Liquid Glass Widget Overhaul & Library Previews**: Redesigned all 10 native Android home-screen widgets with adaptive Day/Night translucent Liquid Glass surfaces, system-inherited Android typography (`TextAppearance.DeviceDefault`, zero hardcoded irregular font sizes), Android 12+ system corner radii, compact zero-waste layouts (`4×1`, `2×2`, `4×2`), and custom Widget Library `previewImage` PNGs + `previewLayout` XML previews so every Android launcher displays crisp widget previews.

### Fixed

- **Android Monochrome Notification Bar Icon**: Generated pure white alpha-only monochrome status-bar notification icons (`ic_stat_foliomd` vector + `mdpi`–`xxxhdpi` PNGs, Cobalt notification badge tint, default manifest icon metadata, and `/notification-badge.png` PWA badge) so Android status bar and notification shade icons render crisply across all OEMs.
- **macOS-Style Frosted Glass Blur on Header, Sub-Headers & Floating Dock**: Removed the `mask-image` / parent-opacity compositor barrier on the mobile dock that disabled `backdrop-filter` in Android WebView, and upgraded the header, sub-headers, status-bar scrim, and floating dock to translucent macOS vibrancy glass (`blur(28px) saturate(200%)` with luminous top specular rim).

## [v1.1.1e1] - 2026-12-08

### Added

- **10 Native Android Home-Screen Widgets**: Added 10 Android AppWidgets (`Quick Capture`, `Recent Notes`, `Pomodoro Focus`, `Tasks & Deadlines`, `Daily Flashcard`, `Daily Steps`, `Vault Overview`, `Study Launcher`, `Pinned Note`, and `GPA Tracker`) with live debounced state syncing, `foliomd://` deep-links, and one-tap **Pin to Home Screen** (`requestPinAppWidget`) inside **Settings → Widgets & Alerts**.
- **3-Channel Scheduled Background Android Notifications**: Added native Android `AlarmManager` scheduling with `RECEIVE_BOOT_COMPLETED` reboot restoration across 3 dedicated notification channels (`Reminders & Deadlines`, `Pomodoro Focus Timer`, and `Study & Wellness Alerts`), automatically scheduling `@remind(YYYY-MM-DD HH:MM)` note entries, background Pomodoro timer completion alerts, and daily step-goal notifications with deep-link tap navigation.
- **Automatic Remote `.md` Link Content Importer**: Sharing, pasting, or clicking any remote Markdown link (GitHub `blob`/`raw`, GitLab `/-/blob/`, Bitbucket `/src/`, Gist, or direct `.md`/`.markdown`/`.mdx`/`.txt` URLs) now fetches the actual Markdown document content (via a CORS-free native Android HTTP bridge with web `fetch` fallback) and saves it into the vault under its real filename instead of storing a raw URL.
- **Clean Welcome & Complete Guide Vault**: Replaced all hardcoded sample courses, fake flashcards, fake deadlines, fake databases, fake citations, fake GPA records, and fake step counts with a clean root `Welcome to FolioMD.md` plus a structured `How to Setup & Guide` folder containing 5 comprehensive `.md` documentation files covering permissions, Markdown/math/diagrams, Notion blocks/databases, Android widgets/notifications, and study/backup workflows.
- **GitHub Issue & Creator Integration**: Updated creator attribution to `nk2552003`, linked bug reports, feature requests, documentation issues, and pre-filled diagnostic issue submission directly to `https://github.com/NK2552003/FolioMD/issues` inside Settings and `package.json`.

### Changed

- **Android Package ID**: Updated the Android application package ID from `com.foliomd.studio` to `com.nk2552003.foliomd` dynamically across `capacitor.config.ts`, `scripts/configure-android.mjs`, `AndroidManifest.xml`, and all generated native Java providers/plugins.
- **Android & Web Performance Architecture**: Dramatically reduced startup bundle weight and runtime jank via `React.lazy` route/modal code-splitting, on-demand dynamic `mermaid` and `jszip` imports, lean `highlight.js/lib/core` language registration (26 core languages), `WeakMap` file analytics caching, debounced `localStorage` persistence with page-exit flush, `React.memo` across heavy editor/preview/explorer components, demand-driven Knowledge Graph animation with DPR capping, and Android hardware-accelerated WebView + manifest tuning.
- **Clean Empty States & On-Demand Blueprints**: Upgraded Databases, Flashcards, Pomodoro, Citations, GPA, Timeline, and Pedometer views with clean empty states and optional 1-tap starter blueprints.

### Fixed

- **Horizontal Link & Text Overflow Everywhere**: Fixed long URLs, unbroken titles, code tokens, headings, and bare links overflowing horizontally off mobile Preview, Blocks, Editor, and AI Capture views via strict `min-w-0`, `overflow-x-hidden`, and `overflow-wrap: anywhere`, plus auto-linked bare URLs rendered cleanly (with `.md` URLs displaying as clickable filename import chips).
- **Shared Non-AI Links Misclassified as AI Chats**: Fixed Android `ACTION_SEND` and PWA Share Target no longer forcing non-AI URLs (such as GitHub `.md` links) into fake `"AI Assistant — ..."` notes.
- **Local Date Consistency & Vite 8 Build Cleanliness**: Fixed remaining UTC date bugs in `NotionDatabaseView` and `templates.ts`, and replaced `__dirname` in `vite.config.ts` with `fileURLToPath(import.meta.url)`.

## [v1.1.1] - 2026-12-08

### Fixed

- **Preview & Layout Rendering Gaps**: Eliminated excess top/bottom whitespace and overlap gaps across Preview, Blocks, Editor, Export PDF Preview, Knowledge Graph, Settings, Databases, Timeline, and Study views (calibrated exact safe-area top offsets for all header/ribbon/tab layers & editor overlays, removed double top padding, compacted mobile `NotionPageHeader` actions into a single strip, removed excess `.katex-display` card margins, stripped blank-line gaps in note transclusions/callouts/blockquotes and first/last markdown blocks, removed redundant nested margins in `NotionBlockEditor`, and removed mobile dock bottom padding inside `ExportNoteModal`), and fixed broken inline wrapping/centering on multi-word wikilinks (`[[Note#Section]]`), relative `.md` links, `@[Page]` mentions, citations, tags, `<mark>`/`<kbd>`, reminder/date chips, and frontmatter tag rows.

### Changed

- improve layout and spacing in NotionBlockEditor, NotionPageHeader, and MarkdownPreview components ([a593ef1](https://github.com/NK2552003/FolioMD/commit/a593ef127a7a605a9a88cbfcfaa4a7a36d2bab06))

## [v1.1.0] - 2026-12-08

### Added

- **Android Native Bridge (`FolioMDNativePlugin` + `MainActivity`)**: Native Android runtime permissions (`POST_NOTIFICATIONS`, `ACTIVITY_RECOGNITION`, storage), system App Settings shortcut, Android notification channel, `MediaStore` file export to `Downloads/FolioMD/`, native Android `PrintManager` Vector PDF export, external browser URL handling, hardware Back button stack with double-tap-to-exit, and native Android `ACTION_VIEW` (Open `.md`/`.txt` with FolioMD) & `ACTION_SEND` (Share to FolioMD) intent handlers.
- **Android Adaptive & Themed Launcher Icons**: Generated FolioMD adaptive vector icons (`ic_launcher_foreground`, Android 13+ `ic_launcher_monochrome`), all mipmap density PNGs (`mdpi`–`xxxhdpi`), Android 12+ splash screen configuration, and crisp regenerated PWA icons via `scripts/configure-android.mjs`.
- **Automated Changelog & Zero-Hardcoding Release Pipeline**: Added `scripts/release-changelog.mjs` to auto-detect Conventional Commits & `CHANGELOG.md` entries, compute SemVer tags dynamically, update `CHANGELOG.md` & `package.json`, attach versioned APKs + `SHA256SUMS.txt`, and publish GitHub Releases automatically.
- **Community & Governance Files**: Added `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.github/release.yml`, PR template, and structured GitHub Issue Forms (`bug_report`, `feature_request`, `documentation`).
- **Crash Recovery**: Added a top-level React `AppErrorBoundary` and an empty-vault fallback view in the editor.
- add release changelog script for automated versioning and changelog updates ([e4afc0d](https://github.com/NK2552003/FolioMD/commit/e4afc0d92306c7dd669b25c99b8d331e14c80fee))

### Fixed

- **Android Launcher Icon Missing**: Replaced Capacitor's placeholder launcher icons and splash screens with FolioMD's adaptive icon, monochrome icon, mipmap PNGs, and branded dark splash screen.
- **Status Bar & Navigation Bar Overlaps**: Configured Capacitor 9 `SystemBars` (`insetsHandling: 'css'`, `initialViewportFitValueHint: 'cover'`), added a status-bar scrim, unified `--sat`/`--sab`/`--sal`/`--sar` safe-area offsets across every floating header, sub-header, mobile dock, FAB, toast, popover, side-peek drawer, modal, and fullscreen viewer, synced native status/navigation bar contrast icons with Light/Dark theme, and auto-hid the mobile dock while the soft keyboard is open.
- **Permissions Not Enabling on Android**: Declared all required Android permissions in `AndroidManifest.xml`, bridged Onboarding, Settings, Pedometer, and Pomodoro alerts to real Android runtime permission prompts, and added direct "Open Android Settings" fallbacks for denied permissions.
- **React Rules of Hooks Crashes**: Moved `useMemo` hooks before early returns in `MarkdownPreview` and `MathPlotBlock`.
- **Android WebView Exports & Notifications**: Fixed silent `<a download>` and `window.print()` no-ops on Android WebView via native `MediaStore` saves and `PrintManager` PDF export, and replaced direct `new Notification()` calls (which throw on Android Chrome/WebView) with `showSafeNotification`.
- **Editor & Study Suite Bugs**: Fixed `NotionBlockEditor` overwriting external edits (Version Restore / AI Chat Append), enforced `file.locked` across block & header controls, fixed consecutive numbered list counts, fixed Pomodoro timer resetting while typing, switched Pedometer/Timeline/Vault dates from UTC to local dates, added `'milestone'` filter and scrollable calendar in `StudyTimeline`, fixed Command Palette command filtering, fixed AI Chat Capture title clearing & ChatGPT/Claude JSON parsing, fixed transparent PNG-to-JPEG black backgrounds, fixed `localStorage` quota error surfacing, and stopped registering the Service Worker inside the native Android APK so APK updates never serve stale cached bundles.
- **CI/CD Dependencies & Toolchains**: Removed the conflicting unused `esbuild@^0.25.0` devDependency and upgraded CI to Node.js 24 and Java 21 for Capacitor 9 + Gradle 9.8.

### Security

- Replaced `new Function(...)` in `MathPlotBlock` with a safe recursive-descent math expression parser (`src/utils/safeMathParser.ts`).
- Switched Mermaid rendering from `securityLevel: 'loose'` to `securityLevel: 'strict'` with `suppressErrorRendering: true`.
- Added strict URL protocol sanitization (`http:`, `https:`, `mailto:`, `tel:`) across Markdown links, bookmarks, database URL cells, and rich media embeds, and escaped raw KaTeX fallback output with `trust: false`.
- Removed `allow-same-origin` from untrusted embedded iframes and set `allowMixedContent: false` in `capacitor.config.ts`.

[Unreleased]: https://github.com/NK2552003/FolioMD/compare/v1.4.1...HEAD
[v1.4.1]: https://github.com/NK2552003/FolioMD/compare/v1.4.0...v1.4.1
[v1.4.0]: https://github.com/NK2552003/FolioMD/compare/v1.3.0...v1.4.0
[v1.3.0]: https://github.com/NK2552003/FolioMD/compare/v1.2.1...v1.3.0
[v1.2.1]: https://github.com/NK2552003/FolioMD/compare/v1.2.0...v1.2.1
[v1.2.0]: https://github.com/NK2552003/FolioMD/compare/v1.1.1e1...v1.2.0
[v1.1.1e1]: https://github.com/NK2552003/FolioMD/compare/v1.1.1...v1.1.1e1
[v1.1.1]: https://github.com/NK2552003/FolioMD/compare/v1.1.0...v1.1.1
[v1.1.0]: https://github.com/NK2552003/FolioMD/compare/v1.0.0...v1.1.0
