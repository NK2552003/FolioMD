import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

function resolveDynamicAppVersion(): string {
  if (process.env.APP_VERSION && process.env.APP_VERSION.trim()) {
    return process.env.APP_VERSION.trim().replace(/^v/, '');
  }
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(ROOT_DIR, 'package.json'), 'utf8'));
    if (pkg.version && pkg.version !== '0.0.0') {
      return String(pkg.version).replace(/^v/, '');
    }
  } catch {
    // ignore
  }
  try {
    const tag = execSync('git describe --tags --abbrev=0', {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    if (tag) return tag.replace(/^v/, '');
  } catch {
    // ignore when repo has no tags yet
  }
  return '1.3.0-dev';
}

function resolveDynamicRepoUrl(): string {
  if (process.env.GITHUB_REPOSITORY) {
    return `https://github.com/${process.env.GITHUB_REPOSITORY}`;
  }
  try {
    const remote = execSync('git remote get-url origin', {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
    const sshMatch = remote.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/i);
    if (sshMatch) return `https://github.com/${sshMatch[1]}`;
  } catch {
    // ignore
  }
  return 'https://github.com/NK2552003/FolioMD';
}

export default defineConfig(() => {
  const appVersion = resolveDynamicAppVersion();
  const repoUrl = resolveDynamicRepoUrl();

  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      __REPO_URL__: JSON.stringify(repoUrl),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // Registered conditionally in src/main.tsx so Capacitor native APK never double-caches via SW
        injectRegister: null,
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'notification-badge.png',
          'splash-logo.png',
        ],
        manifest: {
          id: '/',
          name: 'FolioMD — Student Markdown Studio',
          short_name: 'FolioMD',
          description:
            'Offline-first Android-ready Markdown reader, Obsidian-style editor, 100+ syntax previewer, knowledge graph, and student toolkit.',
          theme_color: '#FFFFFF',
          background_color: '#0B0D10',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          categories: ['education', 'productivity', 'utilities'],
          file_handlers: [
            {
              action: '/',
              accept: {
                'text/markdown': ['.md', '.markdown', '.mdx'],
                'text/plain': ['.txt', '.tex', '.csv', '.json'],
              },
            },
          ],
          share_target: {
            action: '/',
            method: 'GET',
            params: {
              title: 'share_title',
              text: 'share_text',
              url: 'share_url',
            },
          },
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/notification-badge.png',
              sizes: '96x96',
              type: 'image/png',
              purpose: 'monochrome',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." still resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    build: {
      target: 'es2022',
      cssMinify: true,
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
