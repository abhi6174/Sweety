import { pool } from '../config/db';
import { PublicUser, UserRecord } from '../types';

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
}

export const userRepository = {
  async findByEmail(email: string): Promise<UserRecord | null> {
    const result = await pool.query<UserRecord>(
      `SELECT id, name, email, password_hash, created_at
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [email]
    );
    return result.rows[0] ?? null;
  },

  async findById(id: string): Promise<PublicUser | null> {
    const result = await pool.query<PublicUser>(
      `SELECT id, name, email
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return result.rows[0] ?? null;
  },

  async create(input: CreateUserInput): Promise<PublicUser> {
    const result = await pool.query<PublicUser>(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email`,
      [input.name, input.email, input.passwordHash]
    );
    const created = result.rows[0];
    if (!created) {
      throw new Error('Failed to create user');
    }
    return created;
  },
};
