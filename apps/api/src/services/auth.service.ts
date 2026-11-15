import argon2 from 'argon2';
import { SignJWT, jwtVerify } from 'jose';
import { config } from '../config.js';
import { UserModel } from '../db/models/user.js';

const secret = new TextEncoder().encode(config.JWT_SECRET);
const DAY_MS = 24 * 60 * 60 * 1000;

export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: config.ARGON2_MEMORY_KIB,
  timeCost: config.ARGON2_TIME_COST,
  parallelism: config.ARGON2_PARALLELISM,
} as const;

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

/** A real hash of a random string so unknown usernames cost the same time as wrong passwords. */
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(`dummy-${Math.random()}`));

/** Returns the user id on success, null otherwise. Never reveals which field was wrong. */
export async function verifyCredentials(
  username: string,
  password: string,
): Promise<{ id: string; sessionVersion: number } | null> {
  const user = await UserModel.findOne({ username })
    .select('+passwordHash sessionVersion')
    .lean<{ _id: unknown; passwordHash: string; sessionVersion: number }>();
  if (!user) {
    await argon2.verify(await getDummyHash(), password).catch(() => false);
    return null;
  }
  const ok = await argon2.verify(user.passwordHash, password).catch(() => false);
  return ok ? { id: String(user._id), sessionVersion: user.sessionVersion ?? 0 } : null;
}

export interface SessionClaims {
  sub: string;
  sv: number;
  exp: number;
}

export async function signSession(userId: string, sessionVersion: number): Promise<string> {
  return new SignJWT({ sv: sessionVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${config.SESSION_DAYS}d`)
    .sign(secret);
}

export async function verifySession(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] });
    if (typeof payload.sub !== 'string' || typeof payload.sv !== 'number' || !payload.exp) {
      return null;
    }
    return { sub: payload.sub, sv: payload.sv, exp: payload.exp };
  } catch {
    return null;
  }
}

export const cookieOptions = () =>
  ({
    httpOnly: true,
    secure: config.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: config.SESSION_DAYS * DAY_MS,
  }) as const;

/** Sliding session: re-issue when fewer than 7 days remain. */
export function shouldRefresh(claims: SessionClaims, now = Date.now()): boolean {
  return claims.exp * 1000 - now < 7 * DAY_MS;
}
