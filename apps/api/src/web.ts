import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express } from 'express';
import helmet from 'helmet';

/**
 * Serve the built SPA (apps/web/dist) from the API so web + API share one origin
 * (architecture.md §1: first-party cookie, no CORS, SSE without a proxy). Used
 * in production; harmless in dev (Vite serves the app there).
 */
const here = path.dirname(fileURLToPath(import.meta.url));
// Works from both apps/api/src (tsx) and apps/api/dist (node).
export const webDist = () => process.env.WEB_DIST ?? path.resolve(here, '../../web/dist');

export const hasWebBuild = () => existsSync(path.join(webDist(), 'index.html'));

/** Script hashes the web build allows inline (the theme-boot script), from dist/csp.json. */
function inlineScriptHashes(): string[] {
  try {
    const json = JSON.parse(readFileSync(path.join(webDist(), 'csp.json'), 'utf8')) as {
      scriptHashes?: string[];
    };
    return (json.scriptHashes ?? []).map((h) => `'${h}'`);
  } catch {
    return [];
  }
}

/** Helmet with a CSP that fits the SPA (architecture.md §4). */
export function securityHeaders() {
  const mediaOrigin = process.env.WALLPAPER_ORIGIN ? [process.env.WALLPAPER_ORIGIN] : [];
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", ...inlineScriptHashes()],
        styleSrc: ["'self'", "'unsafe-inline'"], // Motion sets inline transforms
        imgSrc: ["'self'", 'data:', 'blob:', ...mediaOrigin],
        mediaSrc: ["'self'", 'blob:', ...mediaOrigin],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        workerSrc: ["'self'", 'blob:'],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        objectSrc: ["'none'"],
        formAction: ["'self'"],
      },
    },
    referrerPolicy: { policy: 'same-origin' },
  });
}

/** Static files + SPA fallback. Must be mounted after the /api routes. */
export function mountWeb(app: Express) {
  if (!hasWebBuild()) return false;
  const WEB_DIST = webDist();
  const immutable = 'public, max-age=31536000, immutable';
  app.use(
    express.static(WEB_DIST, {
      index: false,
      setHeaders: (res, file) => {
        const rel = path.relative(WEB_DIST, file).replace(/\\/g, '/');
        // Hashed filenames → cache forever. Everything else revalidates.
        if (rel.startsWith('assets/') || rel.startsWith('wallpapers/'))
          res.setHeader('Cache-Control', immutable);
        else res.setHeader('Cache-Control', 'public, max-age=3600');
      },
    }),
  );
  const index = path.join(WEB_DIST, 'index.html');
  // Client-side routes (/, /login, 404 page). Unknown /api paths still get the JSON 404.
  app.get(/^(?!\/api(?:\/|$)).*/, (req, res, next) => {
    if (path.extname(req.path)) return next(); // a missing file, not a route
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
  return true;
}
