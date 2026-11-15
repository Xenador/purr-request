import * as z from 'zod/mini';
import { PRIORITIES, STATUSES } from '../constants/priorities.js';
import {
  CHECKLIST_MAX,
  CHECKLIST_TEXT_MAX,
  MAX_TAGS,
  NOTES_MAX,
  TAG_MAX,
  TAG_PATTERN,
  TITLE_MAX,
} from '../constants/limits.js';

// zod/mini (tree-shakeable) keeps the web login bundle small (D-024).

export const StatusSchema = z.enum(STATUSES);
export const PrioritySchema = z.enum(PRIORITIES);

/** Client-generated UUID (v7 in practice; any RFC 9562 UUID is accepted). */
export const TaskIdSchema = z.uuid();

export const TitleSchema = z
  .string()
  .check(
    z.trim(),
    z.minLength(1, 'title is required'),
    z.maxLength(TITLE_MAX, `title must be at most ${TITLE_MAX} characters`),
  );

export const NotesSchema = z
  .string()
  .check(z.maxLength(NOTES_MAX, `notes must be at most ${NOTES_MAX} characters`));

export const TagSchema = z
  .string()
  .check(
    z.trim(),
    z.toLowerCase(),
    z.minLength(1, 'tag is empty'),
    z.maxLength(TAG_MAX, `tags must be at most ${TAG_MAX} characters`),
    z.regex(TAG_PATTERN, 'tags may only contain a-z, 0-9 and -'),
  );

export const TagsSchema = z.array(TagSchema).check(
  z.maxLength(MAX_TAGS, `at most ${MAX_TAGS} tags`),
  z.refine((t) => new Set(t).size === t.length, 'tags must be unique'),
);

/** Date only, `YYYY-MM-DD` (avoids timezone bugs). */
export const DueAtSchema = z.nullable(
  z.string().check(
    z.regex(/^\d{4}-\d{2}-\d{2}$/, 'dueAt must be YYYY-MM-DD'),
    z.refine((s) => {
      const d = new Date(`${s}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
    }, 'dueAt must be a real date'),
  ),
);

/** Fractional index key (fractional-indexing base62 alphabet). */
export const OrderSchema = z
  .string()
  .check(z.minLength(1), z.maxLength(64), z.regex(/^[0-9A-Za-z]+$/, 'invalid order key'));

export const ChecklistItemSchema = z.object({
  id: z.string().check(z.minLength(1), z.maxLength(64)),
  text: z.string().check(z.trim(), z.minLength(1), z.maxLength(CHECKLIST_TEXT_MAX)),
  done: z.boolean(),
});
export const ChecklistSchema = z.array(ChecklistItemSchema).check(z.maxLength(CHECKLIST_MAX));
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const TaskSchema = z.object({
  id: TaskIdSchema,
  ownerId: z.string(),
  title: TitleSchema,
  notes: NotesSchema,
  status: StatusSchema,
  priority: PrioritySchema,
  tags: TagsSchema,
  dueAt: DueAtSchema,
  order: OrderSchema,
  checklist: ChecklistSchema,
  completedAt: z.nullable(z.string()),
  deletedAt: z.nullable(z.string()),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Task = z.infer<typeof TaskSchema>;

export const TaskCreateSchema = z.strictObject({
  id: TaskIdSchema,
  title: TitleSchema,
  notes: z.optional(NotesSchema),
  status: z.optional(StatusSchema),
  priority: z.optional(PrioritySchema),
  tags: z.optional(TagsSchema),
  dueAt: z.optional(DueAtSchema),
  order: OrderSchema,
  checklist: z.optional(ChecklistSchema),
});
export type TaskCreate = z.infer<typeof TaskCreateSchema>;

export const TaskPatchSchema = z
  .strictObject({
    title: z.optional(TitleSchema),
    notes: z.optional(NotesSchema),
    status: z.optional(StatusSchema),
    priority: z.optional(PrioritySchema),
    tags: z.optional(TagsSchema),
    dueAt: z.optional(DueAtSchema),
    order: z.optional(OrderSchema),
    checklist: z.optional(ChecklistSchema),
    /** Reserved for a future conflict UI; ignored today (last write wins). */
    baseUpdatedAt: z.optional(z.string()),
  })
  .check(
    z.refine(
      (p) => Object.keys(p).some((k) => k !== 'baseUpdatedAt'),
      'patch must change at least one field',
    ),
  );
export type TaskPatch = z.infer<typeof TaskPatchSchema>;

export const TaskIdParamsSchema = z.object({ id: TaskIdSchema });

export const TaskDeletedSchema = z.object({ id: TaskIdSchema, deletedAt: z.string() });
export type TaskDeleted = z.infer<typeof TaskDeletedSchema>;
