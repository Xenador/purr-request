import { Types } from 'mongoose';
import type { Task, TaskCreate, TaskDeleted, TaskPatch } from '@purr/shared';
import { TaskModel, type TaskDoc } from '../db/models/task.js';
import { HttpError, forbidden, notFound } from '../errors.js';
import { eventBus } from './events.bus.js';

const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);

export function toTask(doc: TaskDoc): Task {
  return {
    id: doc._id,
    ownerId: String(doc.ownerId),
    title: doc.title,
    notes: doc.notes ?? '',
    status: doc.status,
    priority: doc.priority,
    tags: doc.tags ?? [],
    dueAt: doc.dueAt ?? null,
    order: doc.order,
    checklist: (doc.checklist ?? []).map(({ id, text, done }) => ({ id, text, done })),
    completedAt: iso(doc.completedAt),
    deletedAt: iso(doc.deletedAt),
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

const oid = (id: string) => new Types.ObjectId(id);

/** After a failed owner-scoped query: 403 if the task is the partner's, else 404. */
async function missOrForbidden(id: string, ownerId: string): Promise<never> {
  const existing = await TaskModel.findById(id, { ownerId: 1, deletedAt: 1 }).lean();
  if (existing && String(existing.ownerId) !== ownerId) throw forbidden();
  throw notFound('task');
}

function emitUpsert(task: Task) {
  eventBus.publish({ type: 'task.upserted', ownerId: task.ownerId, task });
}

export async function listTasks(ownerId: string): Promise<Task[]> {
  const docs = await TaskModel.find({ ownerId: oid(ownerId), deletedAt: null })
    .sort({ order: 1 })
    .lean<TaskDoc[]>();
  return docs.map(toTask);
}

/** Idempotent create: same id + same owner → returns the existing task (`created: false`). */
export async function createTask(
  ownerId: string,
  input: TaskCreate,
): Promise<{ task: Task; created: boolean }> {
  const status = input.status ?? 'todo';
  try {
    const doc = await TaskModel.create({
      _id: input.id,
      ownerId: oid(ownerId),
      title: input.title,
      notes: input.notes ?? '',
      status,
      priority: input.priority ?? 'normal',
      tags: input.tags ?? [],
      dueAt: input.dueAt ?? null,
      order: input.order,
      checklist: input.checklist ?? [],
      completedAt: status === 'done' ? new Date() : null,
    });
    const task = toTask(doc.toObject());
    emitUpsert(task);
    return { task, created: true };
  } catch (err) {
    if ((err as { code?: number }).code !== 11000) throw err;
    const existing = await TaskModel.findById(input.id).lean<TaskDoc>();
    if (!existing) throw new HttpError('CONFLICT', 'task id conflict');
    if (String(existing.ownerId) !== ownerId) throw forbidden();
    return { task: toTask(existing), created: false };
  }
}

export async function updateTask(ownerId: string, id: string, patch: TaskPatch): Promise<Task> {
  const { baseUpdatedAt: _ignored, ...fields } = patch;
  const set: Record<string, unknown> = { ...fields };
  if (fields.status) set.completedAt = fields.status === 'done' ? new Date() : null;
  const doc = await TaskModel.findOneAndUpdate(
    { _id: id, ownerId: oid(ownerId), deletedAt: null },
    { $set: set },
    { returnDocument: 'after' },
  ).lean<TaskDoc>();
  if (!doc) return missOrForbidden(id, ownerId);
  const task = toTask(doc);
  emitUpsert(task);
  return task;
}

export async function deleteTask(ownerId: string, id: string): Promise<TaskDeleted> {
  const doc = await TaskModel.findOneAndUpdate(
    { _id: id, ownerId: oid(ownerId), deletedAt: null },
    { $set: { deletedAt: new Date() } },
    { returnDocument: 'after' },
  ).lean<TaskDoc>();
  if (doc?.deletedAt) {
    eventBus.publish({ type: 'task.deleted', ownerId, id });
    return { id, deletedAt: doc.deletedAt.toISOString() };
  }
  // Idempotent: already deleted by the owner → same answer.
  const existing = await TaskModel.findOne({ _id: id, ownerId: oid(ownerId) }).lean<TaskDoc>();
  if (existing?.deletedAt) return { id, deletedAt: existing.deletedAt.toISOString() };
  return missOrForbidden(id, ownerId);
}

export async function restoreTask(ownerId: string, id: string): Promise<Task> {
  const doc = await TaskModel.findOneAndUpdate(
    { _id: id, ownerId: oid(ownerId) },
    { $set: { deletedAt: null } },
    { returnDocument: 'after' },
  ).lean<TaskDoc>();
  if (!doc) return missOrForbidden(id, ownerId);
  const task = toTask(doc);
  emitUpsert(task);
  return task;
}
