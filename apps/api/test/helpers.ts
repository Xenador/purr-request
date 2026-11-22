import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import type { Bootstrap, Task } from '@purr/shared';
import { createApp } from '../src/app.js';
import { FocusSessionModel } from '../src/db/models/focusSession.js';
import { TaskModel } from '../src/db/models/task.js';
import { UserModel } from '../src/db/models/user.js';
import { hashPassword } from '../src/services/auth.service.js';
import { clearUserCache } from '../src/services/users.service.js';

export const app = createApp({ sseHeartbeatMs: 50 });

export const USERS = {
  a: {
    username: 'user-a',
    password: 'pw-a',
    displayName: 'User A',
    themeId: 'void',
    mascot: 'byte',
  },
  b: {
    username: 'user-b',
    password: 'pw-b',
    displayName: 'User B',
    themeId: 'mochi',
    mascot: 'mochi',
  },
} as const;

export async function resetDb() {
  await Promise.all([
    UserModel.deleteMany({}),
    TaskModel.deleteMany({}),
    FocusSessionModel.deleteMany({}),
  ]);
  clearUserCache();
  for (const u of Object.values(USERS)) {
    const { password, ...rest } = u;
    await UserModel.create({ ...rest, passwordHash: await hashPassword(password) });
  }
}

/** Logged-in supertest agent (cookie jar) plus the bootstrap payload. */
export async function login(who: keyof typeof USERS) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/login')
    .set('X-Forwarded-For', `10.0.0.${who === 'a' ? 1 : 2}`)
    .send({ username: USERS[who].username, password: USERS[who].password })
    .expect(200);
  const cookie = String(res.headers['set-cookie']).split(';')[0] ?? '';
  return { agent, cookie, bootstrap: res.body as Bootstrap };
}

export const newId = () => uuidv7();

export async function createTask(
  agent: ReturnType<typeof request.agent>,
  overrides: Record<string, unknown> = {},
): Promise<Task> {
  const res = await agent
    .post('/api/tasks')
    .send({ id: newId(), title: 'fix flaky test', order: 'a0', ...overrides })
    .expect(201);
  return res.body as Task;
}
