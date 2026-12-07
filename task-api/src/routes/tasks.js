import { Router } from 'express';

const validStatuses = new Set(['TODO', 'IN_PROGRESS', 'DONE']);
const allowedFields = new Set(['title', 'description', 'status']);

function sendError(response, status, code, message, details) {
  const error = { code, message };
  if (details) error.details = details;
  return response.status(status).json({ error });
}

function parseId(value) {
  if (!/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 && id <= 2_147_483_647 ? id : null;
}

function validateTaskFields(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object.' };
  }

  const keys = Object.keys(body);
  const unknownFields = keys.filter((key) => !allowedFields.has(key));
  if (unknownFields.length > 0) {
    return { error: `Unknown field(s): ${unknownFields.join(', ')}.` };
  }
  if (partial && keys.length === 0) {
    return { error: 'At least one task field must be provided.' };
  }
  if (!partial && !Object.hasOwn(body, 'title')) {
    return { error: 'Title is required.' };
  }

  const fields = {};
  if (Object.hasOwn(body, 'title')) {
    if (typeof body.title !== 'string' || body.title.trim().length === 0) {
      return { error: 'Title must be a non-empty string.' };
    }
    if (body.title.trim().length > 200) {
      return { error: 'Title must be 200 characters or fewer.' };
    }
    fields.title = body.title.trim();
  }

  if (Object.hasOwn(body, 'description')) {
    if (typeof body.description !== 'string') {
      return { error: 'Description must be a string.' };
    }
    fields.description = body.description;
  }

  if (Object.hasOwn(body, 'status')) {
    if (typeof body.status !== 'string' || !validStatuses.has(body.status)) {
      return { error: 'Status must be TODO, IN_PROGRESS, or DONE.' };
    }
    fields.status = body.status;
  }

  if (!partial) {
    fields.description ??= '';
    fields.status ??= 'TODO';
  }

  return { fields };
}

export function createTasksRouter(repository) {
  const router = Router();

  router.get('/', async (_request, response, next) => {
    try {
      response.json(await repository.listTasks());
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', async (request, response, next) => {
    const id = parseId(request.params.id);
    if (id === null) return sendError(response, 400, 'INVALID_ID', 'ID must be a positive integer.');

    try {
      const task = await repository.getTaskById(id);
      if (!task) return sendError(response, 404, 'TASK_NOT_FOUND', 'Task not found.');
      return response.json(task);
    } catch (error) {
      return next(error);
    }
  });

  router.post('/', async (request, response, next) => {
    const validation = validateTaskFields(request.body);
    if (validation.error) {
      return sendError(response, 400, 'VALIDATION_ERROR', validation.error);
    }

    try {
      const task = await repository.createTask(validation.fields);
      return response.status(201).json(task);
    } catch (error) {
      return next(error);
    }
  });

  router.patch('/:id', async (request, response, next) => {
    const id = parseId(request.params.id);
    if (id === null) return sendError(response, 400, 'INVALID_ID', 'ID must be a positive integer.');

    const validation = validateTaskFields(request.body, { partial: true });
    if (validation.error) {
      return sendError(response, 400, 'VALIDATION_ERROR', validation.error);
    }

    try {
      const task = await repository.updateTask(id, validation.fields);
      if (!task) return sendError(response, 404, 'TASK_NOT_FOUND', 'Task not found.');
      return response.json(task);
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/:id', async (request, response, next) => {
    const id = parseId(request.params.id);
    if (id === null) return sendError(response, 400, 'INVALID_ID', 'ID must be a positive integer.');

    try {
      const deleted = await repository.deleteTask(id);
      if (!deleted) return sendError(response, 404, 'TASK_NOT_FOUND', 'Task not found.');
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
