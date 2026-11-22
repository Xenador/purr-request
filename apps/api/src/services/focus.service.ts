import { Types } from 'mongoose';
import {
  FocusTransitionError,
  addDayKeys,
  applyFocusAction,
  dayKeyAt,
  focusExpireAt,
  isActiveFocus,
  isFocusActionApplied,
  lastNDayKeys,
  type FocusAction,
  type FocusActionInput,
  type FocusSession,
  type FocusStart,
} from '@purr/shared';
import { FocusSessionModel, type FocusSessionDoc } from '../db/models/focusSession.js';
import { HttpError, forbidden, notFound } from '../errors.js';
import { eventBus } from './events.bus.js';

const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);
const oid = (id: string) => new Types.ObjectId(id);

export function toFocusSession(doc: FocusSessionDoc): FocusSession {
  return {
    id: doc._id,
    ownerId: String(doc.ownerId),
    day: doc.day,
    presetMin: doc.presetMin,
    startedAt: new Date(doc.startedAt).toISOString(),
    pausedAt: iso(doc.pausedAt),
    pausedMs: doc.pausedMs ?? 0,
    endedAt: iso(doc.endedAt),
    status: doc.status,
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function emit(session: FocusSession) {
  eventBus.publish({ type: 'focus.session.upserted', ownerId: session.ownerId, session });
}

async function missOrForbidden(id: string, ownerId: string): Promise<never> {
  const existing = await FocusSessionModel.findById(id, { ownerId: 1 }).lean();
  if (existing && String(existing.ownerId) !== ownerId) throw forbidden();
  throw notFound('focus session');
}

/** Sessions in the retained window. The `day` filter also hides rows the TTL monitor hasn't reaped yet. */
export async function listRecentFocus(ownerId: string, now = Date.now()): Promise<FocusSession[]> {
  const oldest = lastNDayKeys(dayKeyAt(now))[0]!;
  const docs = await FocusSessionModel.find({ ownerId: oid(ownerId), day: { $gte: oldest } })
    .sort({ startedAt: 1 })
    .lean<FocusSessionDoc[]>();
  return docs.map(toFocusSession);
}

/** Apply `action` to a doc and persist it (compare-and-set on updatedAt). */
async function transition(doc: FocusSessionDoc, action: FocusAction, at: number) {
  const lower = Math.max(+doc.startedAt, doc.pausedAt ? +doc.pausedAt : 0);
  const clamped = Math.min(Math.max(at, lower), Date.now());
  let next: FocusSession;
  try {
    next = applyFocusAction(toFocusSession(doc), action, clamped);
  } catch (err) {
    if (err instanceof FocusTransitionError) throw new HttpError('CONFLICT', err.message);
    throw err;
  }
  const updated = await FocusSessionModel.findOneAndUpdate(
    { _id: doc._id, ownerId: doc.ownerId, updatedAt: doc.updatedAt },
    {
      $set: {
        status: next.status,
        pausedAt: next.pausedAt ? new Date(next.pausedAt) : null,
        pausedMs: next.pausedMs,
        endedAt: next.endedAt ? new Date(next.endedAt) : null,
      },
    },
    { returnDocument: 'after' },
  ).lean<FocusSessionDoc>();
  if (!updated) throw new HttpError('CONFLICT', 'focus session changed, try again');
  const session = toFocusSession(updated);
  emit(session);
  return session;
}

/** Only one active session per user: a new start stops the previous one at the new start time. */
async function stopOtherActive(ownerId: string, exceptId: string, at: number) {
  const active = await FocusSessionModel.find({
    ownerId: oid(ownerId),
    _id: { $ne: exceptId },
    status: { $in: ['running', 'paused'] },
  }).lean<FocusSessionDoc[]>();
  for (const doc of active) {
    try {
      await transition(doc, 'stop', at);
    } catch (err) {
      // Lost a race with another write to that session; the new session still starts.
      if (!(err instanceof HttpError)) throw err;
    }
  }
}

/** Idempotent create: same id + same owner → the existing session (`created: false`). */
export async function startFocus(
  ownerId: string,
  input: FocusStart,
): Promise<{ session: FocusSession; created: boolean }> {
  const now = Date.now();
  const today = dayKeyAt(now);
  if (input.day < addDayKeys(today, -1) || input.day > addDayKeys(today, 1)) {
    throw new HttpError('VALIDATION_ERROR', 'day is out of range', { day: 'must be today' });
  }
  const startedAt = Math.min(Date.parse(input.startedAt), now);
  try {
    const doc = await FocusSessionModel.create({
      _id: input.id,
      ownerId: oid(ownerId),
      day: input.day,
      presetMin: input.presetMin,
      startedAt: new Date(startedAt),
      expireAt: focusExpireAt(input.day),
    });
    await stopOtherActive(ownerId, input.id, startedAt);
    const session = toFocusSession(doc.toObject());
    emit(session);
    return { session, created: true };
  } catch (err) {
    if ((err as { code?: number }).code !== 11000) throw err;
    const existing = await FocusSessionModel.findById(input.id).lean<FocusSessionDoc>();
    if (!existing) throw new HttpError('CONFLICT', 'focus session id conflict');
    if (String(existing.ownerId) !== ownerId) throw forbidden();
    return { session: toFocusSession(existing), created: false };
  }
}

export async function actOnFocus(
  ownerId: string,
  id: string,
  input: FocusActionInput,
): Promise<FocusSession> {
  const doc = await FocusSessionModel.findOne({
    _id: id,
    ownerId: oid(ownerId),
  }).lean<FocusSessionDoc>();
  if (!doc) return missOrForbidden(id, ownerId);
  // Replays (offline queue, double click) are no-ops, not errors.
  if (isFocusActionApplied(doc, input.action)) return toFocusSession(doc);
  if (!isActiveFocus(doc)) throw new HttpError('CONFLICT', `session is already ${doc.status}`);
  return transition(doc, input.action, Date.parse(input.at));
}
