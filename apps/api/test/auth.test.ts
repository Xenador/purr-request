import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { BootstrapSchema, PublicUsersSchema } from '@purr/shared';
import { UserModel } from '../src/db/models/user.js';
import { clearUserCache } from '../src/services/users.service.js';
import { app, createTask, login, resetDb } from './helpers.js';

beforeEach(resetDb);

describe('POST /api/auth/login', () => {
  it('returns the full bootstrap and an httpOnly cookie in one round trip', async () => {
    const { agent } = await login('a');
    await createTask(agent, { title: 'mine' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'USER-A', password: 'pw-a' })
      .expect(200);
    const body = BootstrapSchema.parse(res.body);
    expect(body.me.displayName).toBe('User A');
    expect(body.me.themeId).toBe('void');
    expect(body.partner.displayName).toBe('User B');
    expect(body.tasks.mine.map((t) => t.title)).toEqual(['mine']);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/purr_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//);
  });

  it('gives the same generic 401 for a wrong password and an unknown user', async () => {
    const a = await request(app)
      .post('/api/auth/login')
      .send({ username: 'user-a', password: 'nope' })
      .expect(401);
    const b = await request(app)
      .post('/api/auth/login')
      .send({ username: 'ghost', password: 'nope' })
      .expect(401);
    expect(a.body.error.code).toBe('UNAUTHENTICATED');
    expect(a.body.error.message).toBe(b.body.error.message);
  });

  it('validates the body', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'a' }).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.password).toBeDefined();
  });

  it('rate-limits after 5 failed attempts from one IP + username (429 + retryAfterSec)', async () => {
    const ip = '203.0.113.7';
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ username: 'user-b', password: 'bad' })
        .expect(401);
    }
    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ username: 'user-b', password: 'pw-b' })
      .expect(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(res.body.error.retryAfterSec).toBeGreaterThan(0);
  });
});

describe('session', () => {
  it('rejects requests without a cookie', async () => {
    const res = await request(app).get('/api/bootstrap').expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a tampered cookie', async () => {
    await request(app)
      .get('/api/bootstrap')
      .set('Cookie', 'purr_session=eyJhbGciOiJIUzI1NiJ9.e30.bad')
      .expect(401);
  });

  it('revokes sessions when sessionVersion changes', async () => {
    const { agent } = await login('a');
    await agent.get('/api/bootstrap').expect(200);
    await UserModel.updateOne({ username: 'user-a' }, { $inc: { sessionVersion: 1 } });
    clearUserCache();
    await agent.get('/api/bootstrap').expect(401);
  });

  it('logout clears the cookie', async () => {
    const { agent } = await login('a');
    const res = await agent.post('/api/auth/logout').expect(204);
    expect(String(res.headers['set-cookie'])).toMatch(/purr_session=;/);
    await agent.get('/api/bootstrap').expect(401);
  });
});

describe('GET /api/auth/users', () => {
  it('lists the two public profiles without secrets', async () => {
    const res = await request(app).get('/api/auth/users').expect(200);
    const users = PublicUsersSchema.parse(res.body);
    expect(users.map((u) => u.username)).toEqual(['user-a', 'user-b']);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|_id|sessionVersion/);
  });
});

describe('sign-up does not exist (AUTH-01 AC4)', () => {
  it.each(['/api/auth/signup', '/api/auth/register', '/api/users'])('%s → 404', async (path) => {
    await request(app).post(path).send({}).expect(404);
  });
});
