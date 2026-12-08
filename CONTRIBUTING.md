# Contributing to FolioMD

Thank you for your interest in contributing to **FolioMD**! Whether you are fixing a bug, adding a new Markdown/student feature, improving documentation, or testing the Android APK build, your help is welcome.

Please read our [Code of Conduct](CODE_OF_CONDUCT.md) before participating.

---

## Ways to Contribute

- **Report bugs** using the [Bug Report](https://github.com/NK2552003/FolioMD/issues/new?template=bug_report.yml) template.
- **Suggest features** using the [Feature Request](https://github.com/NK2552003/FolioMD/issues/new?template=feature_request.yml) template.
- **Improve documentation or starter templates** using the [Documentation](https://github.com/NK2552003/FolioMD/issues/new?template=documentation.yml) template.
- **Submit pull requests** for bug fixes, features, performance improvements, or tests.

For security vulnerabilities, please follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

---

## Prerequisites

- **Node.js 24+** (LTS) and **npm**
- **Git**
- **Java 21 (Temurin/OpenJDK)** and **Android SDK** *(only required if building the Android APK locally)*

---

## Local Development Setup

1. **Fork and clone the repository:**
   ```bash
   git clone https://github.com/<your-username>/FolioMD.git
   cd FolioMD
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables (optional):**
   Copy `.env.example` to `.env.local` if you want to configure `GEMINI_API_KEY` or `APP_URL`:
   ```bash
   cp .env.example .env.local
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   The app runs on `http://localhost:3000`.

5. **Type-check and build before committing:**
   ```bash
   npm run lint
   npm run build
   ```

### Building the Android APK Locally (Optional)

```bash
npm run build
npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npm run android:configure
npx cap sync android
cd android && ./gradlew assembleDebug
```

The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Project Structure

```text
FolioMD/
├── .github/
│   ├── ISSUE_TEMPLATE/         # Bug, feature, and docs issue forms
│   ├── workflows/              # CI/CD build, auto-tag, and release workflow
│   ├── pull_request_template.md
│   └── release.yml             # Release notes categorization
├── public/                     # Static icons & PWA assets
├── src/
│   ├── components/
│   │   ├── database/           # Notion-style database views
│   │   ├── editor/             # Markdown & block editors, export, version history
│   │   ├── explorer/           # Vault file explorer
│   │   ├── graph/              # Interactive knowledge graph
│   │   ├── onboarding/         # First-run onboarding modal
│   │   ├── preview/            # 100+ syntax Markdown, KaTeX, Mermaid & math plotters
│   │   ├── settings/           # Settings hub & APK packaging guide
│   │   ├── student/            # Study timeline, pedometer, student toolkit
│   │   ├── ui/                 # Shared UI controls
│   │   └── widgets/            # Command palette, Pomodoro, PWA & AI capture widgets
│   ├── data/                   # Starter vault, templates, and demo datasets
│   ├── hooks/                  # Vault store & PWA install hooks
│   ├── types/                  # TypeScript interfaces
│   └── utils/                  # Formula engine, exporters, auto-detectors, compression
├── capacitor.config.ts         # Capacitor Android configuration
├── vite.config.ts              # Vite + Tailwind v4 + VitePWA configuration
└── package.json
```

---

## Coding Guidelines

- Write clean, strongly typed **TypeScript** (React 19 + Tailwind CSS v4).
- Ensure `npm run lint` (`tsc --noEmit`) and `npm run build` both pass with zero errors.
- Test UI changes across **light and dark themes** as well as mobile/narrow viewports.
- Keep pull requests focused on a single bug fix or feature.

---

## Commit Messages & Automated Releases

FolioMD uses [Conventional Commits](https://www.conventionalcommits.org/) because pushes to `main` automatically calculate the next Semantic Version tag (`vMAJOR.MINOR.PATCH`), build the versioned Android APK, and publish a GitHub Release:

| Commit Prefix | Example | SemVer Bump |
| --- | --- | --- |
| `fix:` | `fix(preview): handle empty KaTeX block` | Patch (`v1.0.x`) |
| `docs:`, `chore:`, `refactor:`, `style:`, `perf:`, `ci:` | `chore(ci): update setup-node` | Patch (`v1.0.x`) |
| `feat:` | `feat(graph): add tag filter toggle` | Minor (`v1.x.0`) |
| `feat!:` / `fix!:` or `BREAKING CHANGE:` in footer | `feat!: migrate vault storage schema` | Major (`vX.0.0`) |

---

## Pull Request Process

1. Create a feature branch from `main`:
   ```bash
   git checkout -b feat/my-feature
   ```
2. Make your changes and verify with `npm run lint` and `npm run build`.
3. Commit your changes using Conventional Commits and push to your fork.
4. Open a pull request against `main` and fill out the PR template completely (include screenshots for UI updates).
5. Respond to review feedback cleanly; once approved and merged, CI will build and publish the new release automatically.

---

## License

By contributing to FolioMD, you agree that your contributions will be licensed under the [MIT License](LICENSE).
