import { readFile } from 'node:fs/promises';
import pool from './pool.js';

const migration = {
  version: '001',
  name: 'create_tasks',
  file: new URL('./migrations/001_create_tasks.sql', import.meta.url),
};

const client = await pool.connect();

try {
  await client.query('BEGIN');
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const result = await client.query(
    'SELECT version FROM schema_migrations WHERE version = $1',
    [migration.version],
  );

  if (result.rowCount > 0) {
    await client.query('COMMIT');
    console.log(`Migration ${migration.version} (${migration.name}) already applied; skipping.`);
  } else {
    const sql = await readFile(migration.file, 'utf8');
    await client.query(sql);
    await client.query(
      'INSERT INTO schema_migrations (version, name) VALUES ($1, $2)',
      [migration.version, migration.name],
    );
    await client.query('COMMIT');
    console.log(`Applied migration ${migration.version} (${migration.name}).`);
  }
} catch (error) {
  await client.query('ROLLBACK');
  console.error('Database migration failed:', error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
