import pool from '../db/pool.js';

const taskColumns = 'id, title, description, status, created_at, updated_at';

export async function listTasks() {
  const result = await pool.query(
    `SELECT ${taskColumns} FROM tasks ORDER BY created_at DESC, id DESC`,
  );
  return result.rows;
}

export async function getTaskById(id) {
  const result = await pool.query(
    `SELECT ${taskColumns} FROM tasks WHERE id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function createTask({ title, description, status }) {
  const result = await pool.query(
    `INSERT INTO tasks (title, description, status)
     VALUES ($1, $2, $3)
     RETURNING ${taskColumns}`,
    [title, description, status],
  );
  return result.rows[0];
}

export async function updateTask(id, fields) {
  const result = await pool.query(
    `UPDATE tasks
     SET title = COALESCE($2, title),
         description = COALESCE($3, description),
         status = COALESCE($4, status),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING ${taskColumns}`,
    [id, fields.title ?? null, fields.description ?? null, fields.status ?? null],
  );
  return result.rows[0] ?? null;
}

export async function deleteTask(id) {
  const result = await pool.query('DELETE FROM tasks WHERE id = $1 RETURNING id', [id]);
  return result.rowCount > 0;
}
