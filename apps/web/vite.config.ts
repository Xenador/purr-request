/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { sha256Base64, themeBootScript } from './boot/theme-boot.ts';

/**
 * Injects the theme-boot script into index.html and, on build, emits a `_headers`
 * file (Cloudflare Pages / Netlify format) with a CSP that allows exactly that
 * inline script by hash (architecture.md §4).
 */
function themeBoot(): Plugin {
  const script = themeBootScript();
  const hash = sha256Base64(script);
  return {
    name: 'purr-theme-boot',
    transformIndexHtml: (html) => html.replace('<!--theme-boot-->', `<script>${script}</script>`),
    generateBundle() {
      const wallpaperOrigin =
        process.env.VITE_WALLPAPER_BASE_URL?.match(/^https?:\/\/[^/]+/)?.[0] ?? '';
      const csp = [
        "default-src 'self'",
        `script-src 'self' 'sha256-${hash}'`,
        "style-src 'self' 'unsafe-inline'",
        `img-src 'self' data: blob: ${wallpaperOrigin}`.trim(),
        `media-src 'self' blob: ${wallpaperOrigin}`.trim(),
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "object-src 'none'",
      ].join('; ');
      // Read by the API (apps/api/src/web.ts) to allow exactly this inline script.
      this.emitFile({
        type: 'asset',
        fileName: 'csp.json',
        source: JSON.stringify({ scriptHashes: [`sha256-${hash}`] }),
      });
      this.emitFile({
        type: 'asset',
        fileName: '_headers',
        source: [
          '/*',
          `  Content-Security-Policy: ${csp}`,
          '  X-Content-Type-Options: nosniff',
          '  Referrer-Policy: same-origin',
          '/assets/*',
          '  Cache-Control: public, max-age=31536000, immutable',
          '/wallpapers/*',
          '  Cache-Control: public, max-age=86400',
          '',
        ].join('\n'),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), themeBoot()],
  // One .env at the repo root serves api, scripts and web.
  envDir: '../..',
  resolve: {
    // Bundle the shared package from source (no separate build step for the web).
    alias: {
      '@purr/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: false } },
  },
  preview: {
    proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: false } },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    // Never inline fonts as data: URLs; the CSP only allows font-src 'self'.
    assetsInlineLimit: (file: string) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    include: ['test/**/*.test.{ts,tsx}'],
    css: false,
  },
});
