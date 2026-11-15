/**
 * `pnpm seed:users` — creates or updates the two fixed accounts (A1, Q1, Q2).
 * Names, usernames, passwords and themes come from SEED_USER_{A,B}_* env vars.
 * Re-running updates display name/theme; the password is only reset when given.
 */
import { THEME_IDS, THEME_MASCOT, type ThemeId } from '@purr/shared';
import { connectDb, disconnectDb } from '../db/connect.js';
import { UserModel } from '../db/models/user.js';
import { hashPassword } from '../services/auth.service.js';

interface Seed {
  username: string;
  password: string | undefined;
  displayName: string;
  themeId: ThemeId;
}

function readSeed(key: 'A' | 'B', fallback: Omit<Seed, 'password'>): Seed {
  const env = process.env;
  const theme = env[`SEED_USER_${key}_THEME`] ?? fallback.themeId;
  if (!(THEME_IDS as readonly string[]).includes(theme)) {
    throw new Error(`SEED_USER_${key}_THEME must be one of ${THEME_IDS.join(', ')}`);
  }
  return {
    username: (env[`SEED_USER_${key}_USERNAME`] ?? fallback.username).trim().toLowerCase(),
    password: env[`SEED_USER_${key}_PASSWORD`],
    displayName: env[`SEED_USER_${key}_NAME`] ?? fallback.displayName,
    themeId: theme as ThemeId,
  };
}

const seeds = [
  readSeed('A', { username: 'user-a', displayName: 'User A', themeId: 'void' }),
  readSeed('B', { username: 'user-b', displayName: 'User B', themeId: 'mochi' }),
];

await connectDb();
try {
  if (seeds[0]!.username === seeds[1]!.username)
    throw new Error('user A and user B need different usernames');
  // Renaming: there are exactly two accounts, A = oldest, B = newest. If a seed
  // username doesn't exist yet, rename that slot's account instead of creating a
  // third user. Ids, tasks and sessions are kept.
  const accounts = await UserModel.find({}, { username: 1 }).sort({ createdAt: 1, _id: 1 }).lean();
  const wanted = new Set(seeds.map((s) => s.username));
  for (const [i, s] of seeds.entries()) {
    const slot = accounts[i];
    if (accounts.length !== 2 || !slot || slot.username === s.username) continue;
    if (await UserModel.exists({ username: s.username })) continue;
    if (wanted.has(slot.username)) continue; // that account belongs to the other seed
    await UserModel.updateOne({ _id: slot._id }, { $set: { username: s.username } });
    console.log(`renamed ${slot.username} → ${s.username}`);
  }

  for (const s of seeds) {
    const existing = await UserModel.findOne({ username: s.username });
    if (!existing && !s.password) {
      throw new Error(`no password for new user ${s.username}; set its SEED_USER_*_PASSWORD`);
    }
    const update: Record<string, unknown> = {
      displayName: s.displayName,
      themeId: s.themeId,
      mascot: THEME_MASCOT[s.themeId],
    };
    if (s.password) update.passwordHash = await hashPassword(s.password);
    await UserModel.updateOne({ username: s.username }, { $set: update }, { upsert: true });
    console.log(
      `${existing ? 'updated' : 'created'} ${s.username} (${s.displayName}, ${s.themeId})`,
    );
  }
  const count = await UserModel.countDocuments();
  if (count !== 2) console.warn(`warning: expected exactly 2 users, found ${count}`);
} finally {
  await disconnectDb();
}
