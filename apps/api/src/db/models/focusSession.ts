import { Schema, model, type Types } from 'mongoose';
import { FOCUS_PRESETS, FOCUS_STATUSES, type FocusPreset, type FocusStatus } from '@purr/shared';

/** One focus session (docs/focus-sessions.md §2). */
export interface FocusSessionDoc {
  _id: string; // client-generated UUIDv7
  ownerId: Types.ObjectId;
  day: string; // IST day the session started, YYYY-MM-DD
  presetMin: FocusPreset;
  startedAt: Date;
  pausedAt: Date | null;
  pausedMs: number;
  endedAt: Date | null;
  status: FocusStatus;
  /** TTL: Mongo deletes the doc once this passes (IST midnight of day + 7). */
  expireAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const focusSessionSchema = new Schema<FocusSessionDoc>(
  {
    _id: { type: String, required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true },
    presetMin: { type: Number, enum: FOCUS_PRESETS, required: true },
    startedAt: { type: Date, required: true },
    pausedAt: { type: Date, default: null },
    pausedMs: { type: Number, default: 0, min: 0 },
    endedAt: { type: Date, default: null },
    status: { type: String, enum: FOCUS_STATUSES, default: 'running' },
    expireAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

focusSessionSchema.index({ ownerId: 1, day: 1 });
// FOCUS-06: the 7-day retention "cron" — Mongo's TTL monitor (runs ~every 60 s) removes old days.
focusSessionSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

export const FocusSessionModel = model<FocusSessionDoc>('FocusSession', focusSessionSchema);
