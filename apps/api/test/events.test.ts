import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ServerEventSchema, dayKeyAt, type ServerEvent } from '@purr/shared';
import { app, createTask, login, newId, resetDb } from './helpers.js';

let server: http.Server;
let port: number;

beforeAll(async () => {
  server = http.createServer(app);
  await new Promise<void>((r) => server.listen(0, r));
  port = (server.address() as AddressInfo).port;
});
afterAll(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
});
beforeEach(resetDb);

/** Open an SSE stream with the given cookie; collect parsed events. */
function openStream(cookie: string) {
  const events: ServerEvent[] = [];
  let raw = '';
  let req: http.ClientRequest | undefined;
  const ready = new Promise<http.IncomingMessage>((resolve, reject) => {
    req = http.get({ port, path: '/api/events', headers: { Cookie: cookie } }, (res) => {
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => {
        raw += chunk;
        for (const line of chunk.split('\n')) {
          if (line.startsWith('data: '))
            events.push(ServerEventSchema.parse(JSON.parse(line.slice(6))));
        }
      });
      resolve(res);
    });
    req.on('error', reject);
  });
  return { events, ready, raw: () => raw, close: () => req?.destroy() };
}

const until = async (cond: () => boolean, ms = 2000) => {
  const start = Date.now();
  while (!cond()) {
    if (Date.now() - start > ms) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 10));
  }
};

describe('GET /api/events', () => {
  it("streams the partner's changes only, with SSE headers and heartbeats", async () => {
    const a = await login('a');
    const { agent: b } = await login('b');

    const stream = openStream(a.cookie);
    const res = await stream.ready;
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/event-stream/);
    expect(res.headers['content-encoding']).toBeUndefined();

    const mine = await createTask(a.agent, { title: 'mine' }); // own change: not forwarded
    const theirs = await createTask(b, { title: 'theirs' });
    await b.patch(`/api/tasks/${theirs.id}`).send({ status: 'done' });
    await b.delete(`/api/tasks/${theirs.id}`);

    await until(() => stream.events.length >= 3);
    expect(stream.events.map((e) => e.type)).toEqual([
      'task.upserted',
      'task.upserted',
      'task.deleted',
    ]);
    expect(stream.events.every((e) => e.ownerId !== mine.ownerId)).toBe(true);

    await until(() => stream.raw().includes(': ping'));
    stream.close();
  });

  it("streams the partner's focus sessions and target (FOCUS-07)", async () => {
    const a = await login('a');
    const { agent: b } = await login('b');
    const stream = openStream(a.cookie);
    await stream.ready;

    const id = newId();
    await b
      .post('/api/focus/sessions')
      .send({ id, day: dayKeyAt(Date.now()), presetMin: 50, startedAt: new Date().toISOString() })
      .expect(201);
    await b
      .patch(`/api/focus/sessions/${id}`)
      .send({ action: 'pause', at: new Date().toISOString() })
      .expect(200);
    await b.put('/api/focus/target').send({ targetMin: 180 }).expect(200);

    await until(() => stream.events.length >= 3);
    const [started, paused, target] = stream.events;
    expect(started).toMatchObject({ type: 'focus.session.upserted', session: { id } });
    expect(paused).toMatchObject({ session: { status: 'paused' } });
    expect(target).toMatchObject({ type: 'focus.target.updated', targetMin: 180 });
    stream.close();
  });

  it('requires auth', async () => {
    const stream = openStream('');
    const res = await stream.ready;
    expect(res.statusCode).toBe(401);
    stream.close();
  });
});
