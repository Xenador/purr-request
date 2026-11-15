import { Schema, model, type InferSchemaType, type Types } from 'mongoose';
import { DEFAULT_PREFERENCES, MASCOTS, THEME_IDS } from '@purr/shared';

const preferencesSchema = new Schema(
  {
    sound: { type: Boolean, default: DEFAULT_PREFERENCES.sound },
    wallpaperMotion: {
      type: String,
      enum: ['auto', 'on', 'off'],
      default: DEFAULT_PREFERENCES.wallpaperMotion,
    },
    reducedMotion: {
      type: String,
      enum: ['system', 'on', 'off'],
      default: DEFAULT_PREFERENCES.reducedMotion,
    },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    displayName: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
    themeId: { type: String, enum: THEME_IDS, required: true },
    mascot: { type: String, enum: MASCOTS, required: true },
    preferences: { type: preferencesSchema, default: () => ({}) },
    sessionVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };
export const UserModel = model('User', userSchema);
