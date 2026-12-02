import request from 'supertest';
import { runMigrations } from '../../db/migrate';
import { app } from '../app';
import { pool } from '../config/db';
import { getActiveDatabaseUrl } from '../config/env';

export async function setupTestDatabase(): Promise<void> {
  await runMigrations(getActiveDatabaseUrl());
}

export async function resetTestDatabase(): Promise<void> {
  await pool.query('TRUNCATE TABLE readings, users RESTART IDENTITY CASCADE');
}

export async function closeTestDatabase(): Promise<void> {
  await pool.end();
}

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<{ token: string; user: { id: string; name: string; email: string } }> {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password });

  if (res.status !== 201) {
    throw new Error(
      `Failed to register test user (${res.status}): ${JSON.stringify(res.body)}`
    );
  }

  return res.body as {
    token: string;
    user: { id: string; name: string; email: string };
  };
}
