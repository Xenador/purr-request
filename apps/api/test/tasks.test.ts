import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { TaskSchema } from '@purr/shared';
import { app, createTask, login, newId, resetDb } from './helpers.js';

beforeEach(resetDb);

describe('POST /api/tasks', () => {
  it('creates a task with the client id (201) and is idempotent (200)', async () => {
    const { agent, bootstrap } = await login('a');
    const id = newId();
    const body = { id, title: '  ship it  ', order: 'a0', tags: ['CI'], priority: 'high' };
    const first = await agent.post('/api/tasks').send(body).expect(201);
    const task = TaskSchema.parse(first.body);
    expect(task).toMatchObject({ id, title: 'ship it', tags: ['ci'], ownerId: bootstrap.me.id });
    const again = await agent.post('/api/tasks').send(body).expect(200);
    expect(again.body.id).toBe(id);
    const boot = await agent.get('/api/bootstrap').expect(200);
    expect(boot.body.tasks.mine).toHaveLength(1);
  });

  it('rejects invalid payloads with field-level errors', async () => {
    const { agent } = await login('a');
    const res = await agent
      .post('/api/tasks')
      .send({ id: newId(), title: '', order: 'a0' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.title).toBeDefined();
    await agent
      .post('/api/tasks')
      .send({ id: newId(), title: 'x', order: 'a0', ownerId: 'x' })
      .expect(400);
  });

  it('requires auth', async () => {
    await request(app)
      .post('/api/tasks')
      .send({ id: newId(), title: 'x', order: 'a0' })
      .expect(401);
  });

  it('refuses to "create" over the partner\'s task id', async () => {
    const a = await login('a');
    const b = await login('b');
    const t = await createTask(b.agent);
    await a.agent.post('/api/tasks').send({ id: t.id, title: 'mine now', order: 'a0' }).expect(403);
  });

  it('sets completedAt when created done', async () => {
    const { agent } = await login('a');
    const t = await createTask(agent, { status: 'done' });
    expect(t.completedAt).not.toBeNull();
  });
});

describe('PATCH /api/tasks/:id', () => {
  it('updates fields and manages completedAt', async () => {
    const { agent } = await login('a');
    const t = await createTask(agent);
    const done = await agent.patch(`/api/tasks/${t.id}`).send({ status: 'done' }).expect(200);
    expect(done.body.status).toBe('done');
    expect(done.body.completedAt).not.toBeNull();
    expect(Date.parse(done.body.updatedAt)).toBeGreaterThanOrEqual(Date.parse(t.updatedAt));
    const reopened = await agent
      .patch(`/api/tasks/${t.id}`)
      .send({ status: 'todo', title: 'renamed', dueAt: '2026-12-01', baseUpdatedAt: t.updatedAt })
      .expect(200);
    expect(reopened.body).toMatchObject({
      status: 'todo',
      completedAt: null,
      title: 'renamed',
      dueAt: '2026-12-01',
    });
  });

  it('reorder sends only order', async () => {
    const { agent } = await login('a');
    const t = await createTask(agent);
    const res = await agent.patch(`/api/tasks/${t.id}`).send({ order: 'Zz' }).expect(200);
    expect(res.body.order).toBe('Zz');
    expect(res.body.title).toBe(t.title);
  });

  it('validates', async () => {
    const { agent } = await login('a');
    const t = await createTask(agent);
    await agent.patch(`/api/tasks/${t.id}`).send({}).expect(400);
    await agent.patch(`/api/tasks/${t.id}`).send({ priority: 'meh' }).expect(400);
    await agent.patch('/api/tasks/not-a-uuid').send({ title: 'x' }).expect(400);
  });

  it('404 for unknown, 401 without session', async () => {
    const { agent } = await login('a');
    await agent.patch(`/api/tasks/${newId()}`).send({ title: 'x' }).expect(404);
    await request(app).patch(`/api/tasks/${newId()}`).send({ title: 'x' }).expect(401);
  });
});

describe('DELETE + restore', () => {
  it('soft-deletes, hides from lists, is idempotent, and restores', async () => {
    const a = await login('a');
    const b = await login('b');
    const t = await createTask(a.agent);
    const del = await a.agent.delete(`/api/tasks/${t.id}`).expect(200);
    expect(del.body).toEqual({ id: t.id, deletedAt: expect.any(String) });
    await a.agent.delete(`/api/tasks/${t.id}`).expect(200);
    expect((await a.agent.get('/api/bootstrap')).body.tasks.mine).toHaveLength(0);
    expect((await b.agent.get('/api/bootstrap')).body.tasks.partner).toHaveLength(0);
    // Editing a deleted task is a 404.
    await a.agent.patch(`/api/tasks/${t.id}`).send({ title: 'x' }).expect(404);
    const restored = await a.agent.post(`/api/tasks/${t.id}/restore`).expect(200);
    expect(restored.body.deletedAt).toBeNull();
    expect((await a.agent.get('/api/bootstrap')).body.tasks.mine).toHaveLength(1);
  });

  it('404 for unknown ids', async () => {
    const { agent } = await login('a');
    await agent.delete(`/api/tasks/${newId()}`).expect(404);
    await agent.post(`/api/tasks/${newId()}/restore`).expect(404);
  });
});

describe('partner is read-only (PART-01 AC3, NFR-SEC-02)', () => {
  it("returns 403 on every mutation of the partner's task and changes nothing", async () => {
    const a = await login('a');
    const b = await login('b');
    const t = await createTask(b.agent, { title: 'hers' });

    const patch = await a.agent.patch(`/api/tasks/${t.id}`).send({ title: 'hacked' }).expect(403);
    expect(patch.body.error.code).toBe('FORBIDDEN');
    await a.agent.delete(`/api/tasks/${t.id}`).expect(403);
    await a.agent.post(`/api/tasks/${t.id}/restore`).expect(403);

    const boot = (await b.agent.get('/api/bootstrap')).body;
    expect(boot.tasks.mine).toEqual([t]);
    // ...and A sees it read-only in the partner list.
    const aBoot = (await a.agent.get('/api/bootstrap')).body;
    expect(aBoot.tasks.partner.map((x: { title: string }) => x.title)).toEqual(['hers']);
  });
});

describe('PATCH /api/me/preferences', () => {
  it('updates theme and preferences', async () => {
    const { agent } = await login('a');
    const res = await agent
      .patch('/api/me/preferences')
      .send({ themeId: 'mochi', preferences: { sound: true } })
      .expect(200);
    expect(res.body.themeId).toBe('mochi');
    expect(res.body.preferences).toEqual({
      sound: true,
      wallpaperMotion: 'auto',
      reducedMotion: 'system',
    });
    const boot = (await agent.get('/api/bootstrap')).body;
    expect(boot.me.themeId).toBe('mochi');
  });

  it('validates and requires auth', async () => {
    const { agent } = await login('a');
    await agent.patch('/api/me/preferences').send({ themeId: 'neon' }).expect(400);
    await request(app).patch('/api/me/preferences').send({ themeId: 'void' }).expect(401);
  });
});

describe('misc', () => {
  it('health', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toEqual({ ok: true, db: true });
  });
  it('bad JSON is a 400', async () => {
    const { agent } = await login('a');
    await agent.post('/api/tasks').set('Content-Type', 'application/json').send('{bad').expect(400);
  });
  it('unknown api route is a 404 in the error format', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
