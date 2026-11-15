import { Router } from 'express';
import {
  TaskCreateSchema,
  TaskIdParamsSchema,
  TaskPatchSchema,
  type TaskCreate,
  type TaskPatch,
} from '@purr/shared';
import { authedUserId, requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { createTask, deleteTask, restoreTask, updateTask } from '../services/tasks.service.js';

const idOf = (locals: Record<string, unknown>) => (locals.params as { id: string }).id;

export function tasksRouter() {
  const r = Router();
  r.use(requireAuth);

  r.post('/', validate(TaskCreateSchema), async (req, res) => {
    const { task, created } = await createTask(authedUserId(req), res.locals.body as TaskCreate);
    res.status(created ? 201 : 200).json(task);
  });

  r.patch(
    '/:id',
    validate(TaskIdParamsSchema, 'params'),
    validate(TaskPatchSchema),
    async (req, res) => {
      res.json(await updateTask(authedUserId(req), idOf(res.locals), res.locals.body as TaskPatch));
    },
  );

  r.delete('/:id', validate(TaskIdParamsSchema, 'params'), async (req, res) => {
    res.json(await deleteTask(authedUserId(req), idOf(res.locals)));
  });

  r.post('/:id/restore', validate(TaskIdParamsSchema, 'params'), async (req, res) => {
    res.json(await restoreTask(authedUserId(req), idOf(res.locals)));
  });

  return r;
}
