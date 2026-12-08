# Changelog

All notable changes to **FolioMD** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/NK2552003/FolioMD/compare/v1.1.1...HEAD
[v1.1.1]: https://github.com/NK2552003/FolioMD/compare/v1.1.0...v1.1.1
[v1.1.0]: https://github.com/NK2552003/FolioMD/compare/v1.0.0...v1.1.0
