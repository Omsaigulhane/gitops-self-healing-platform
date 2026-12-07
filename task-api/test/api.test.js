import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../src/app.js';

function createMemoryRepository() {
  const tasks = new Map();
  let nextId = 1;

  return {
    async listTasks() {
      return [...tasks.values()];
    },
    async getTaskById(id) {
      return tasks.get(id) ?? null;
    },
    async createTask(fields) {
      const timestamp = new Date().toISOString();
      const task = { id: nextId++, ...fields, created_at: timestamp, updated_at: timestamp };
      tasks.set(task.id, task);
      return task;
    },
    async updateTask(id, fields) {
      const existing = tasks.get(id);
      if (!existing) return null;
      const task = { ...existing, ...fields, updated_at: new Date().toISOString() };
      tasks.set(id, task);
      return task;
    },
    async deleteTask(id) {
      return tasks.delete(id);
    },
  };
}

async function startTestApi({ repository = createMemoryRepository(), checkDatabase = async () => {} } = {}) {
  const server = createApp({ repository, checkDatabase }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  return {
    baseUrl,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    }),
  };
}

test('health and readiness endpoints return their expected status', async () => {
  let databaseChecks = 0;
  const api = await startTestApi({ checkDatabase: async () => { databaseChecks += 1; } });
  try {
    const health = await fetch(`${api.baseUrl}/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok', service: 'task-api' });

    const ready = await fetch(`${api.baseUrl}/ready`);
    assert.equal(ready.status, 200);
    assert.deepEqual(await ready.json(), { status: 'ready', service: 'task-api' });
    assert.equal(databaseChecks, 1);
  } finally {
    await api.close();
  }
});

test('readiness hides database failure details and returns 503', async () => {
  const api = await startTestApi({
    checkDatabase: async () => { throw new Error('sensitive database detail'); },
  });
  try {
    const response = await fetch(`${api.baseUrl}/ready`);
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.equal(body.error.code, 'DATABASE_UNAVAILABLE');
    assert.equal(JSON.stringify(body).includes('sensitive'), false);
  } finally {
    await api.close();
  }
});

test('task CRUD operations use the expected HTTP responses', async () => {
  const api = await startTestApi();
  try {
    const createdResponse = await fetch(`${api.baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Read the API guide' }),
    });
    assert.equal(createdResponse.status, 201);
    const created = await createdResponse.json();
    assert.equal(created.title, 'Read the API guide');
    assert.equal(created.description, '');
    assert.equal(created.status, 'TODO');

    const listedResponse = await fetch(`${api.baseUrl}/api/tasks`);
    assert.equal(listedResponse.status, 200);
    assert.equal((await listedResponse.json()).length, 1);

    const fetchedResponse = await fetch(`${api.baseUrl}/api/tasks/${created.id}`);
    assert.equal(fetchedResponse.status, 200);
    assert.equal((await fetchedResponse.json()).id, created.id);

    const updatedResponse = await fetch(`${api.baseUrl}/api/tasks/${created.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ description: 'Use parameterized SQL', status: 'IN_PROGRESS' }),
    });
    assert.equal(updatedResponse.status, 200);
    const updated = await updatedResponse.json();
    assert.equal(updated.description, 'Use parameterized SQL');
    assert.equal(updated.status, 'IN_PROGRESS');

    const deletedResponse = await fetch(`${api.baseUrl}/api/tasks/${created.id}`, { method: 'DELETE' });
    assert.equal(deletedResponse.status, 204);
    assert.equal(await deletedResponse.text(), '');

    const missingResponse = await fetch(`${api.baseUrl}/api/tasks/${created.id}`);
    assert.equal(missingResponse.status, 404);
    assert.equal((await missingResponse.json()).error.code, 'TASK_NOT_FOUND');
  } finally {
    await api.close();
  }
});

test('invalid create and update inputs return 400', async () => {
  const api = await startTestApi();
  try {
    const requests = [
      { method: 'POST', body: {} },
      { method: 'POST', body: { title: 'x'.repeat(201) } },
      { method: 'POST', body: { title: 'Task', status: 'BLOCKED' } },
      { method: 'PATCH', body: {} },
      { method: 'PATCH', body: { title: '   ' } },
    ];

    for (const request of requests) {
      const response = await fetch(`${api.baseUrl}/api/tasks${request.method === 'PATCH' ? '/1' : ''}`, {
        method: request.method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request.body),
      });
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error.code, 'VALIDATION_ERROR');
    }

    for (const id of ['0', '-1', 'abc', '2147483648']) {
      const response = await fetch(`${api.baseUrl}/api/tasks/${id}`);
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error.code, 'INVALID_ID');
    }
  } finally {
    await api.close();
  }
});

test('database errors return a generic 500 without stack or secret details', async () => {
  const repository = createMemoryRepository();
  repository.listTasks = async () => { throw new Error('password=do-not-return'); };
  const api = await startTestApi({ repository });
  try {
    const response = await fetch(`${api.baseUrl}/api/tasks`);
    const body = await response.text();
    assert.equal(response.status, 500);
    assert.equal(body.includes('do-not-return'), false);
    assert.equal(body.includes('stack'), false);
  } finally {
    await api.close();
  }
});

test('malformed JSON returns a consistent 400 error', async () => {
  const api = await startTestApi();
  try {
    const response = await fetch(`${api.baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{invalid json',
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'INVALID_JSON');
  } finally {
    await api.close();
  }
});
