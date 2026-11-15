import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

let dir: string;
let app: ReturnType<typeof createApp>;

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'purr-web-'));
  mkdirSync(path.join(dir, 'assets'));
  writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>purr</title>');
  writeFileSync(path.join(dir, 'assets', 'index-abc123.js'), 'console.log(1)');
  writeFileSync(path.join(dir, 'favicon.svg'), '<svg/>');
  writeFileSync(path.join(dir, 'csp.json'), JSON.stringify({ scriptHashes: ['sha256-TESTHASH'] }));
  process.env.WEB_DIST = dir;
  app = createApp({ serveWeb: true });
});
afterAll(() => {
  delete process.env.WEB_DIST;
  rmSync(dir, { recursive: true, force: true });
});

describe('serving the web build (single origin)', () => {
  it.each(['/', '/login', '/signup'])('%s → index.html, not cached', async (p) => {
    const res = await request(app).get(p).expect(200);
    expect(res.text).toContain('<title>purr</title>');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('hashed assets are immutable', async () => {
    const res = await request(app).get('/assets/index-abc123.js').expect(200);
    expect(res.headers['cache-control']).toContain('immutable');
  });

  it('other static files revalidate hourly', async () => {
    const res = await request(app).get('/favicon.svg').expect(200);
    expect(res.headers['cache-control']).toBe('public, max-age=3600');
  });

  it('a missing file is a 404, not the SPA', async () => {
    await request(app).get('/sounds/void/complete.mp3').expect(404);
  });

  it('unknown API routes keep the JSON 404', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('CSP allows exactly the theme-boot script hash', async () => {
    const res = await request(app).get('/').expect(200);
    const csp = String(res.headers['content-security-policy']);
    expect(csp).toContain("script-src 'self' 'sha256-TESTHASH'");
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
