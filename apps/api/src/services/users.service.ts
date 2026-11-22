import {
  FOCUS_TARGET_DEFAULT_MIN,
  PreferencesSchema,
  type Me,
  type Partner,
  type PreferencesPatch,
  type PublicUser,
  type ThemeId,
} from '@purr/shared';
import { UserModel, type UserDoc } from '../db/models/user.js';
import { notFound } from '../errors.js';

/** Lean user, as cached. There are only two users, so caching is cheap. */
export type CachedUser = Omit<UserDoc, 'passwordHash'>;

const TTL_MS = 60_000;
const cache = new Map<string, { user: CachedUser; at: number }>();

export function clearUserCache(): void {
  cache.clear();
}

export async function getUserById(id: string): Promise<CachedUser | null> {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.user;
  const user = await UserModel.findById(id).lean<CachedUser>();
  if (user) cache.set(id, { user, at: Date.now() });
  else cache.delete(id);
  return user;
}

/** The other account. Exactly two users exist (seeded). */
export async function getPartner(meId: string): Promise<CachedUser> {
  const partner = await UserModel.findOne({ _id: { $ne: meId } })
    .sort({ createdAt: 1 })
    .lean<CachedUser>();
  if (!partner) throw notFound('partner');
  cache.set(String(partner._id), { user: partner, at: Date.now() });
  return partner;
}

export function toMe(u: CachedUser): Me {
  return {
    id: String(u._id),
    username: u.username,
    displayName: u.displayName,
    themeId: u.themeId as ThemeId,
    mascot: u.mascot,
    preferences: PreferencesSchema.parse(u.preferences ?? {}),
    focusTargetMin: u.focusTargetMin ?? FOCUS_TARGET_DEFAULT_MIN,
  };
}

export function toPartner(u: CachedUser): Partner {
  return {
    id: String(u._id),
    displayName: u.displayName,
    themeId: u.themeId as ThemeId,
    mascot: u.mascot,
    focusTargetMin: u.focusTargetMin ?? FOCUS_TARGET_DEFAULT_MIN,
  };
}

export async function listPublicUsers(): Promise<PublicUser[]> {
  const users = await UserModel.find({}, { username: 1, displayName: 1, themeId: 1, mascot: 1 })
    .sort({ createdAt: 1 })
    .lean();
  return users.map((u) => ({
    username: u.username,
    displayName: u.displayName,
    themeId: u.themeId,
    mascot: u.mascot,
  }));
}

export async function updatePreferences(userId: string, patch: PreferencesPatch): Promise<Me> {
  const set: Record<string, unknown> = {};
  if (patch.themeId) set.themeId = patch.themeId;
  for (const [k, v] of Object.entries(patch.preferences ?? {})) {
    if (v !== undefined) set[`preferences.${k}`] = v;
  }
  const user = await UserModel.findByIdAndUpdate(
    userId,
    { $set: set },
    { returnDocument: 'after' },
  ).lean<CachedUser>();
  if (!user) throw notFound('user');
  cache.set(userId, { user, at: Date.now() });
  return toMe(user);
}

export async function setFocusTarget(userId: string, targetMin: number): Promise<Me> {
  const user = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { focusTargetMin: targetMin } },
    { returnDocument: 'after' },
  ).lean<CachedUser>();
  if (!user) throw notFound('user');
  cache.set(userId, { user, at: Date.now() });
  return toMe(user);
}
