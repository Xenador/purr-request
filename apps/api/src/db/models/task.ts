import { Schema, model, type Types } from 'mongoose';
import { PRIORITIES, STATUSES, type Priority, type Status } from '@purr/shared';

export interface TaskDoc {
  _id: string; // client-generated UUIDv7
  ownerId: Types.ObjectId;
  title: string;
  notes: string;
  status: Status;
  priority: Priority;
  tags: string[];
  dueAt: string | null;
  order: string;
  checklist: { id: string; text: string; done: boolean }[];
  completedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const taskSchema = new Schema<TaskDoc>(
  {
    _id: { type: String, required: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    notes: { type: String, default: '' },
    status: { type: String, enum: STATUSES, default: 'todo' },
    priority: { type: String, enum: PRIORITIES, default: 'normal' },
    tags: { type: [String], default: [] },
    dueAt: { type: String, default: null },
    order: { type: String, required: true },
    checklist: {
      type: [new Schema({ id: String, text: String, done: Boolean }, { _id: false })],
      default: [],
    },
    completedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

taskSchema.index({ ownerId: 1, deletedAt: 1, status: 1, order: 1 });

export const TaskModel = model<TaskDoc>('Task', taskSchema);
