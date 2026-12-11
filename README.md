<div align="center">
  <img src="public/pwa-192x192.png" alt="FolioMD App Icon" width="96" height="96" />
  <h1>FolioMD</h1>
  <p><strong>Offline-First Markdown Studio, Notion-Style Workspace, Knowledge Graph &amp; Student Command Center for Android &amp; Web</strong></p>

  <p>
    <a href="https://github.com/NK2552003/FolioMD/actions/workflows/build-android-apk.yml">
      <img src="https://github.com/NK2552003/FolioMD/actions/workflows/build-android-apk.yml/badge.svg" alt="Build Android APK" />
    </a>
    <a href="https://github.com/NK2552003/FolioMD/releases/latest">
      <img src="https://img.shields.io/github/v/release/NK2552003/FolioMD?color=1D4ED8&label=release" alt="Latest Release" />
    </a>
    <a href="https://github.com/NK2552003/FolioMD/issues">
      <img src="https://img.shields.io/github/issues/NK2552003/FolioMD?color=2563EB" alt="GitHub Issues" />
    </a>
    <img src="https://img.shields.io/badge/Android-com.nk2552003.foliomd-16A34A?logo=android&logoColor=white" alt="Android Package ID" />
  </p>

  <p>
    <a href="https://github.com/NK2552003/FolioMD/releases/latest">Download Android APK</a> ·
    <a href="#10-native-android-home-screen-widgets">Android Widgets</a> ·
    <a href="#run-locally">Run Locally</a> ·
    <a href="#build-the-android-apk-locally">Build APK</a> ·
    <a href="https://github.com/NK2552003/FolioMD/issues/new/choose">Report an Issue</a> ·
    <a href="CHANGELOG.md">Changelog</a>
  </p>
</div>

---

## Overview

**FolioMD** is a fast, privacy-first Markdown note studio and personal knowledge management (PKM) suite built for **Android** (`com.nk2552003.foliomd`) and **Web / PWA** by [**nk2552003**](https://github.com/NK2552003). Everything lives offline on your device with zero accounts, zero telemetry, and zero cloud lock-in.

Fresh installs start clean with **zero hardcoded sample clutter** — only a root `Welcome to FolioMD.md` note and an interactive `How to Setup & Guide/` folder containing 5 step-by-step `.md` guides covering setup, Markdown/math syntax, Notion blocks & databases, Android home-screen widgets & notifications, and study/backup workflows.

---

## Key Features

### Markdown Studio & Academic Rendering
- **Multi-Mode Editing**: Instant switching between **Live Inline Mode** (zero Markdown knowledge required — tap to edit equations, trees, flows, timelines, graphs, and tables visually with live inline rendering), **Raw Markdown Source**, **Notion-Style Block Editor**, **Live Preview**, and desktop **Split View**.
- **Keyboard-Docked Toolbar & Visual Insert Studio**: Formatting controls, Undo/Redo, smart contextual suggestions, and a searchable 25+ visual block gallery dock directly above the opened mobile keyboard without crowding the top header.
- **Rich Academic Syntax**: KaTeX math (`$...$`, `$$...$$`), safe interactive math function plots (` ```plot ` via recursive-descent parser), Mermaid diagrams (` ```mermaid ` in strict security mode), syntax-highlighted code blocks (26 core languages), callouts, footnotes, tables, task lists, `<kbd>`, `<mark>`, and audio/image/file embeds.
- **Zero Horizontal Overflow**: Strict responsive typography and URL wrapping across mobile Preview, Blocks, Editor, and AI Capture modals.
- **Note Linking & Transclusion**: Wikilinks (`[[Note]]`, `[[Note#Section]]`, `[[Note|Alias]]`), relative `.md` links, `@[Page]` mentions, live note transclusions (`![[Note]]`), backlinks panel, and interactive **Knowledge Graph**.

### Smart Remote `.md` Link Importer & AI Chat Capture
- **Automatic `.md` Content Fetching**: Share (Android Share Sheet / PWA Share Target), paste, or click any remote Markdown URL — **GitHub** (`blob` or `raw`), **GitLab** (`/-/blob/`), **Bitbucket** (`/src/`), **Gist**, or direct `.md` / `.markdown` / `.mdx` / `.txt` URLs — and FolioMD automatically fetches the **actual Markdown document content** (via a CORS-free native Android HTTP bridge with web `fetch` fallback) and saves it to your vault under its real filename instead of saving a raw link.
- **AI Chat Capture**: Auto-detects shared or copied conversations from **ChatGPT, Gemini, Claude, Perplexity, DeepSeek, Copilot, and Grok**, separating prompts and responses into clean structured notes.
- **Open `.md` Files from Android**: Native `ACTION_VIEW` & `ACTION_SEND` handlers let you open `.md` / `.txt` files directly in FolioMD from any file manager or browser.

### Notion-Style Databases & Blocks
- **Multi-View Databases**: Table, Kanban Board, Gallery, Calendar, and List views with custom property schemas, filtering, sorting, and 1-tap starter blueprints (Coursework Tracker, Reading List, Project Sprint, Habit Tracker, or Blank Database).
- **Block Workspace**: Slash commands (`/`), page icons & covers, custom page properties, synced blocks, sub-pages, page lock mode, and snapshot **Version History**.

### Student Command Center
- **Spaced-Repetition Flashcards (SM-2)**: Auto-parsed inline flashcards from notes (`Q::A` / `flashcard` blocks) or manual cards with adaptive review scheduling.
- **Pomodoro Focus Timer**: Persistent floating timer with Focus / Short Break / Long Break modes, session history logging, and background Android completion alarms.
- **Study Timeline & Calendar**: Automatically detects due dates (`due: YYYY-MM-DD`), `@remind(YYYY-MM-DD HH:MM)`, exams, assignments, and milestones across all notes.
- **GPA Calculator, Citation Manager & Step Pedometer**: Weighted course GPA tracking, BibTeX/APA/IEEE/MLA citation library, and accelerometer-powered daily step counter with configurable step goals.

### Native Android Export, Backup & Privacy
- **Native `MediaStore` Export**: Saves `.md`, `.html`, `.json`, `.png`, and full vault `.zip` archives directly into `Downloads/FolioMD/` on Android.
- **Native Vector PDF Export**: Prints crisp, paginated vector PDFs directly through Android `PrintManager` (and browser Print on desktop).
- **100% Local Storage**: No backend required; export or restore full vault snapshots anytime from **Settings → Vault & Backup**.

---

## 10 Native Android Home-Screen Widgets

Pin any widget directly from **Settings → Widgets & Alerts** (one-tap Android `requestPinAppWidget`) or from your Android launcher's widget picker. All 10 widgets sync live from your vault and open straight to the matching screen via `foliomd://` deep-links:

| # | Widget | Grid Size | Live Data & Tap Actions |
|:-:|:---|:---:|:---|
| 1 | **Quick Capture** | `4×1` | 1-tap buttons for New Note, New Task, AI Capture, and Search |
| 2 | **Recent Notes** | `4×2` | Top 3 pinned/recently updated notes with word counts — tap any row to open |
| 3 | **Pomodoro Focus** | `2×2` | Focus minutes logged today + instant 1-tap **Start 25m Focus** button |
| 4 | **Upcoming Deadlines** | `4×2` | Next 3 incomplete tasks/exams with due badges (`Today`, `Overdue`, date) |
| 5 | **Flashcard Review** | `4×2` | Cards due / mastered count plus a quick-study card preview |
| 6 | **Daily Steps** | `2×2` | Live today step count, goal progress percentage, and active minutes |
| 7 | **Vault Stats** | `4×1` | Compact 4-column bar: Notes, Words, Tags, and Open Tasks |
| 8 | **Study Launcher** | `4×1` | 4-tile Liquid Glass dock: Notes, Tables, Graph, and Study Suite |
| 9 | **Pinned Note** | `4×2` | Pinned/starred note title and live text excerpt — tap to jump into Reader |
| 10 | **GPA Tracker** | `2×2` | Cumulative GPA, total credits, and course count |

---

## 3-Channel Scheduled Background Notifications

FolioMD registers 3 independent Android notification channels backed by `AlarmManager` and `RECEIVE_BOOT_COMPLETED` reboot restoration:

1. **Reminders & Deadlines (`foliomd_reminders`)**: Automatically schedules native alarms for every upcoming `@remind(YYYY-MM-DD HH:MM)` entry written anywhere in your notes (tapping opens that exact note).
2. **Pomodoro Focus Timer (`foliomd_pomodoro`)**: Fires on time when a focus or break timer completes — even if the app is backgrounded or the screen is locked.
3. **Study & Wellness Alerts (`foliomd_study`)**: Daily step-goal celebration alerts and study notifications.

Manage channel toggles, test alerts, view scheduled reminders, or jump to Android system notification settings inside **Settings → Widgets & Alerts**.

---

## Performance Architecture

Engineered for fast cold start and smooth scrolling on mid-range Android devices:
- **Lazy Route & Modal Code Splitting**: Databases, Knowledge Graph, Study Timeline, Student Toolkit, Settings Hub, Export Modal, AI Capture Modal, Command Palette, Onboarding, Notion Block Editor, and Version History load on demand (`~63%` smaller initial JS bundle).
- **On-Demand Heavy Libraries**: `mermaid` and `jszip` are dynamically imported only when rendered or exporting; `highlight.js/lib/core` registers only 26 core languages.
- **Zero-Jank Typing & Rendering**: `WeakMap` per-file analytics caching, `350ms` debounced persistence with page-exit flush, `React.memo` across heavy Editor/Preview/Explorer components, demand-driven Knowledge Graph animation loop with DPR cap (`<= 2`), and hardware-accelerated Android WebView tuning.

---

## Install on Android

1. Download the latest APK from [**GitHub Releases**](https://github.com/NK2552003/FolioMD/releases/latest) (verify integrity with the attached `SHA256SUMS.txt` if desired).
2. Install the APK on Android (allow installing from your browser/files app when prompted).
3. Complete the quick onboarding to enable Notifications, Motion/Pedometer, or Media permissions as needed, and pin your favorite widgets from **Settings → Widgets & Alerts**.

> **Upgrading from v1.1.x?** Starting in `v1.1.1e1`, the Android package ID is `com.nk2552003.foliomd` (previously `com.foliomd.studio`). Export a backup from the old app if needed and uninstall the older `com.foliomd.studio` install to avoid duplicate icons.

---

## Run Locally

### Prerequisites
- **Node.js 22+** (CI uses Node.js 24) and **npm**

```bash
# 1. Clone the repository
git clone https://github.com/NK2552003/FolioMD.git
cd FolioMD

# 2. Install dependencies
npm install

# 3. Start the development server (http://localhost:3000)
npm run dev
```

### Useful Scripts

| Command | Description |
|:---|:---|
| `npm run dev` | Start Vite dev server on port `3000` |
| `npm run lint` | Run TypeScript typecheck (`tsc --noEmit`) |
| `npm run build` | Build production web & PWA bundle into `dist/` |
| `npm run preview` | Preview the production `dist/` bundle locally |
| `npm run icons:generate` | Regenerate PWA PNG icons from FolioMD artwork |
| `npm run android:configure` | Configure `android/` manifest, icons, native plugin, notifications & 10 widgets |
| `npm run release:preview` | Dry-run dynamic SemVer tag & release notes from `CHANGELOG.md` + git history |

---

## Build the Android APK Locally

### Additional Prerequisites
- **Java 21+** (JDK 21 or Android Studio JBR)
- **Android SDK** (`ANDROID_HOME` configured)

```bash
# 1. Build the production web bundle
npm run lint
APP_VERSION="1.3.0" npm run build

# 2. Add Capacitor Android platform (generated cleanly on demand; not committed)
npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
npx cap add android

# 3. Generate native bridge, adaptive icons, 3-channel notifications & 10 home widgets
APP_VERSION="1.3.0" node scripts/configure-android.mjs
npx cap sync android

# 4. Compile the Android APK
cd android
./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

---

## Automated CI/CD & Zero-Hardcoding Releases

Every push to `main` runs [`.github/workflows/build-android-apk.yml`](.github/workflows/build-android-apk.yml):
1. Computes the next SemVer version dynamically from `CHANGELOG.md` (`## [Unreleased]`) and Conventional Commits via [`scripts/release-changelog.mjs`](scripts/release-changelog.mjs).
2. Runs `npm run lint` and `npm run build` with the computed `APP_VERSION`.
3. Builds the full native Android APK (`com.nk2552003.foliomd`) with all 10 widgets, adaptive/monochrome icons, and notification receivers.
4. Promotes `CHANGELOG.md` and `package.json`, pushes the new git tag (`vX.Y.Z`), and publishes a GitHub Release with the versioned APK + `SHA256SUMS.txt` automatically.

---

## Project Structure

```text
FolioMD/
├── .github/
│   ├── ISSUE_TEMPLATE/        # Bug report, Feature request & Docs issue forms
│   ├── workflows/             # Automated Android APK build & release CI
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── release.yml
├── public/                    # App icons (SVG + PWA PNGs)
├── scripts/
│   ├── android-widgets-gen.mjs # Generates 10 Android AppWidgets, layouts & notifications
│   ├── configure-android.mjs   # Manifest, adaptive icons, native bridge & WebView setup
│   └── release-changelog.mjs   # Dynamic SemVer bump, CHANGELOG promoter & release notes
├── src/
│   ├── components/
│   │   ├── database/          # Notion-style relational database views
│   │   ├── editor/            # Markdown editor, Notion block editor, export & history
│   │   ├── explorer/          # Vault file tree & folder management
│   │   ├── graph/             # Interactive Knowledge Graph canvas
│   │   ├── onboarding/        # First-run welcome & Android permission wizard
│   │   ├── preview/           # Markdown, KaTeX, Mermaid, Plots & Code rendering
│   │   ├── settings/          # Vault, Permissions, Widgets & Alerts, Issues & About
│   │   ├── student/           # Flashcards, Pomodoro, Timeline, Citations, GPA, Pedometer
│   │   └── widgets/           # Floating Pomodoro, AI Chat Capture, Command Palette, PWA
│   ├── data/                  # Clean welcome & 5-guide starter vault, templates, blueprints
│   ├── hooks/                 # Debounced vault store & state management
│   ├── types/                 # TypeScript domain models
│   └── utils/                 # Native bridge, remote .md fetcher, analytics, export, math
├── capacitor.config.ts        # Capacitor Android config (com.nk2552003.foliomd)
├── CHANGELOG.md
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
└── SECURITY.md
```

---

## Tech Stack

- **UI & Core**: React 19, TypeScript 7, Tailwind CSS v4, Vite 8, Motion, Lucide Icons
- **Android Native**: Capacitor 9, Custom `FolioMDNativePlugin`, Android `AppWidgetProvider` (×10), `AlarmManager`, `NotificationCompat`, `MediaStore`, `PrintManager`
- **Academic & PKM**: KaTeX, Mermaid (lazy), Highlight.js Core (26 languages), JSZip (lazy), Custom Safe Recursive-Descent Math Parser, Vite PWA

---

## Contributing, Issues & Community

- **Found a bug or want a feature?** Open an issue on [**GitHub Issues**](https://github.com/NK2552003/FolioMD/issues/new/choose) (or submit directly with pre-filled diagnostics from **Settings → Issues & Help** inside FolioMD).
- **Want to contribute?** Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
- **Security vulnerability?** See [SECURITY.md](SECURITY.md).
- **Release history**: Track every change in [CHANGELOG.md](CHANGELOG.md).

---

<div align="center">
  <sub>Built with care by <a href="https://github.com/NK2552003"><strong>nk2552003</strong></a> · Android Package <code>com.nk2552003.foliomd</code></sub>
</div>
