import { Types } from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BootstrapSchema,
  FocusSessionSchema,
  addDayKeys,
  dayKeyAt,
  focusExpireAt,
  type FocusSession,
} from '@purr/shared';
import { FocusSessionModel } from '../src/db/models/focusSession.js';
import { app, login, newId, resetDb } from './helpers.js';

const MIN = 60_000;
type Agent = ReturnType<typeof request.agent>;

beforeEach(resetDb);

const today = () => dayKeyAt(Date.now());
const isoAgo = (min: number) => new Date(Date.now() - min * MIN).toISOString();

async function start(agent: Agent, over: Record<string, unknown> = {}) {
  const body = { id: newId(), day: today(), presetMin: 30, startedAt: isoAgo(10), ...over };
  const res = await agent.post('/api/focus/sessions').send(body).expect(201);
  return FocusSessionSchema.parse(res.body);
}

const act = (agent: Agent, id: string, action: string, at = new Date().toISOString()) =>
  agent.patch(`/api/focus/sessions/${id}`).send({ action, at });

describe('POST /api/focus/sessions (FOCUS-01)', () => {
  it('starts a session, is idempotent, and shows up in bootstrap', async () => {
    const { agent } = await login('a');
    const s = await start(agent);
    expect(s).toMatchObject({ status: 'running', presetMin: 30, pausedMs: 0, endedAt: null });

    const again = await agent
      .post('/api/focus/sessions')
      .send({ id: s.id, day: s.day, presetMin: 30, startedAt: s.startedAt })
      .expect(200);
    expect(again.body.id).toBe(s.id);

    const boot = BootstrapSchema.parse((await agent.get('/api/bootstrap')).body);
    expect(boot.focus.mine.map((x) => x.id)).toEqual([s.id]);
    expect(boot.me.focusTargetMin).toBe(240);
  });

  it('stores expireAt = IST midnight of day + 7 with a TTL index', async () => {
    const { agent } = await login('a');
    const s = await start(agent);
    const doc = await FocusSessionModel.findById(s.id).lean();
    expect(doc?.expireAt.toISOString()).toBe(focusExpireAt(s.day).toISOString());

    const indexes = await FocusSessionModel.collection.indexes();
    const ttl = indexes.find((i) => i.key.expireAt === 1);
    expect(ttl?.expireAfterSeconds).toBe(0);
  });

  it('stops the previous active session when a new one starts', async () => {
    const { agent } = await login('a');
    const first = await start(agent, { startedAt: isoAgo(20) });
    const second = await start(agent, { startedAt: isoAgo(5) });
    const boot = (await agent.get('/api/bootstrap')).body as { focus: { mine: FocusSession[] } };
    const byId = new Map(boot.focus.mine.map((x) => [x.id, x]));
    expect(byId.get(first.id)?.status).toBe('stopped');
    expect(byId.get(first.id)?.endedAt).toBe(second.startedAt);
    expect(byId.get(second.id)?.status).toBe('running');
  });

  it('rejects bad presets, far-off days and unauthenticated calls', async () => {
    const { agent } = await login('a');
    const bad = await agent
      .post('/api/focus/sessions')
      .send({ id: newId(), day: today(), presetMin: 45, startedAt: isoAgo(1) })
      .expect(400);
    expect(bad.body.error.details.presetMin).toBeDefined();
    await agent
      .post('/api/focus/sessions')
      .send({ id: newId(), day: addDayKeys(today(), -3), presetMin: 30, startedAt: isoAgo(1) })
      .expect(400);
    await request(app).post('/api/focus/sessions').send({}).expect(401);
  });
});

describe('PATCH /api/focus/sessions/:id (FOCUS-02, FOCUS-03)', () => {
  it('pause → resume → stop counts only focused minutes', async () => {
    const { agent } = await login('a');
    const s = await start(agent, { startedAt: isoAgo(20) });

    const paused = (await act(agent, s.id, 'pause', isoAgo(15)).expect(200)).body as FocusSession;
    expect(paused).toMatchObject({ status: 'paused' });
    // replay is a no-op
    await act(agent, s.id, 'pause', isoAgo(14)).expect(200);

    const resumed = (await act(agent, s.id, 'resume', isoAgo(5)).expect(200)).body as FocusSession;
    expect(resumed.status).toBe('running');
    expect(Math.round(resumed.pausedMs / MIN)).toBe(10);

    const stopped = (await act(agent, s.id, 'stop').expect(200)).body as FocusSession;
    expect(stopped.status).toBe('stopped');
    const focused = Date.parse(stopped.endedAt!) - Date.parse(stopped.startedAt) - stopped.pausedMs;
    expect(Math.round(focused / MIN)).toBe(10);
  });

  it('completes at the natural end and clamps future timestamps', async () => {
    const { agent } = await login('a');
    const s = await start(agent, { startedAt: isoAgo(40) });
    const done = (
      await act(agent, s.id, 'complete', new Date(Date.now() + 99 * MIN).toISOString()).expect(200)
    ).body as FocusSession;
    expect(done.status).toBe('completed');
    expect(Date.parse(done.endedAt!) - Date.parse(done.startedAt)).toBe(30 * MIN);
  });

  it('409s on invalid transitions', async () => {
    const { agent } = await login('a');
    const s = await start(agent);
    const res = await act(agent, s.id, 'resume');
    expect(res.status).toBe(200); // running already → replay no-op
    await act(agent, s.id, 'stop').expect(200);
    const conflict = await act(agent, s.id, 'pause').expect(409);
    expect(conflict.body.error.code).toBe('CONFLICT');
  });

  it("partner gets 403 and can't change anything; unknown id is 404", async () => {
    const { agent: a } = await login('a');
    const { agent: b } = await login('b');
    const s = await start(a);
    await act(b, s.id, 'pause').expect(403);
    await b
      .post('/api/focus/sessions')
      .send({ id: s.id, day: s.day, presetMin: 30, startedAt: s.startedAt })
      .expect(403);
    await act(a, newId(), 'pause').expect(404);
    const boot = BootstrapSchema.parse((await b.get('/api/bootstrap')).body);
    expect(boot.focus.partner.map((x) => x.status)).toEqual(['running']);
  });
});

describe('PUT /api/focus/target (FOCUS-05)', () => {
  it('sets my target, which the partner sees', async () => {
    const { agent: a } = await login('a');
    const { agent: b } = await login('b');
    const me = (await a.put('/api/focus/target').send({ targetMin: 300 }).expect(200)).body;
    expect(me.focusTargetMin).toBe(300);
    const boot = BootstrapSchema.parse((await b.get('/api/bootstrap')).body);
    expect(boot.partner.focusTargetMin).toBe(300);
    await a.put('/api/focus/target').send({ targetMin: 5 }).expect(400);
  });
});

describe('7-day window (FOCUS-06)', () => {
  it('bootstrap only returns the last 7 IST days', async () => {
    const { agent, bootstrap } = await login('a');
    const ownerId = new Types.ObjectId(bootstrap.me.id);
    const mk = (day: string) => ({
      _id: newId(),
      ownerId,
      day,
      presetMin: 30 as const,
      startedAt: new Date(`${day}T06:00:00Z`),
      endedAt: new Date(`${day}T06:30:00Z`),
      status: 'completed' as const,
      expireAt: focusExpireAt(day),
    });
    await FocusSessionModel.create([
      mk(addDayKeys(today(), -6)),
      mk(addDayKeys(today(), -7)), // the 8th day: past retention, awaiting the TTL reaper
    ]);
    const boot = BootstrapSchema.parse((await agent.get('/api/bootstrap')).body);
    expect(boot.focus.mine.map((s) => s.day)).toEqual([addDayKeys(today(), -6)]);
  });
});
