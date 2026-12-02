import { pool } from '../config/db';
import { PeriodStats, Reading, ReadingSlot } from '../types';

export interface ReadingFilters {
  date?: string;
  from?: string;
  to?: string;
}

export interface CreateReadingInput {
  userId: string;
  readingDate: string;
  slot: ReadingSlot;
  value: number;
}

export interface UpdateReadingInput {
  id: string;
  userId: string;
  readingDate: string;
  slot: ReadingSlot;
  value: number;
}

const SLOT_ORDER_SQL = `CASE slot
  WHEN 'morning_fasting' THEN 1
  WHEN 'after_breakfast' THEN 2
  WHEN 'after_lunch' THEN 3
  WHEN 'after_dinner' THEN 4
END ASC`;

function buildFilterWhere(
  userId: string,
  filters: ReadingFilters
): { whereClause: string; params: string[] } {
  const conditions: string[] = ['user_id = $1'];
  const params: string[] = [userId];

  if (filters.date) {
    params.push(filters.date);
    conditions.push(`reading_date = $${params.length}`);
  } else {
    if (filters.from) {
      params.push(filters.from);
      conditions.push(`reading_date >= $${params.length}`);
    }
    if (filters.to) {
      params.push(filters.to);
      conditions.push(`reading_date <= $${params.length}`);
    }
  }

  return {
    whereClause: conditions.join(' AND '),
    params,
  };
}

export const readingRepository = {
  async findByUser(userId: string, filters: ReadingFilters = {}): Promise<Reading[]> {
    const { whereClause, params } = buildFilterWhere(userId, filters);

    const query = `
      SELECT id, user_id, reading_date, slot, value, created_at, updated_at
      FROM readings
      WHERE ${whereClause}
      ORDER BY reading_date DESC, ${SLOT_ORDER_SQL}
    `;

    const result = await pool.query<Reading>(query, params);
    return result.rows;
  },

  async findPaginatedByUser(
    userId: string,
    filters: ReadingFilters,
    pagination: { page: number; limit: number }
  ): Promise<{ readings: Reading[]; total: number }> {
    const { whereClause, params } = buildFilterWhere(userId, filters);
    const offset = (pagination.page - 1) * pagination.limit;
    const limitParam = params.length + 1;
    const offsetParam = params.length + 2;

    const listQuery = `
      SELECT id, user_id, reading_date, slot, value, created_at, updated_at
      FROM readings
      WHERE ${whereClause}
      ORDER BY reading_date DESC, ${SLOT_ORDER_SQL}
      LIMIT $${limitParam} OFFSET $${offsetParam}
    `;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM readings
      WHERE ${whereClause}
    `;

    const [listResult, countResult] = await Promise.all([
      pool.query<Reading>(listQuery, [...params, pagination.limit, offset]),
      pool.query<{ total: number }>(countQuery, params),
    ]);

    return {
      readings: listResult.rows,
      total: countResult.rows[0]?.total ?? 0,
    };
  },

  async findByIdAndUser(id: string, userId: string): Promise<Reading | null> {
    const result = await pool.query<Reading>(
      `SELECT id, user_id, reading_date, slot, value, created_at, updated_at
       FROM readings
       WHERE id = $1 AND user_id = $2
       LIMIT 1`,
      [id, userId]
    );
    return result.rows[0] ?? null;
  },

  async countByUserAndDate(
    userId: string,
    readingDate: string,
    excludeId?: string
  ): Promise<number> {
    const params: string[] = [userId, readingDate];
    let excludeClause = '';
    if (excludeId) {
      params.push(excludeId);
      excludeClause = ` AND id <> $${params.length}`;
    }

    const result = await pool.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count
       FROM readings
       WHERE user_id = $1 AND reading_date = $2${excludeClause}`,
      params
    );
    return result.rows[0]?.count ?? 0;
  },

  async findByUserDateAndSlot(
    userId: string,
    readingDate: string,
    slot: ReadingSlot,
    excludeId?: string
  ): Promise<Reading | null> {
    const params: string[] = [userId, readingDate, slot];
    let excludeClause = '';
    if (excludeId) {
      params.push(excludeId);
      excludeClause = ` AND id <> $${params.length}`;
    }

    const result = await pool.query<Reading>(
      `SELECT id, user_id, reading_date, slot, value, created_at, updated_at
       FROM readings
       WHERE user_id = $1 AND reading_date = $2 AND slot = $3${excludeClause}
       LIMIT 1`,
      params
    );
    return result.rows[0] ?? null;
  },

  async create(input: CreateReadingInput): Promise<Reading> {
    const result = await pool.query<Reading>(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, reading_date, slot, value, created_at, updated_at`,
      [input.userId, input.readingDate, input.slot, input.value]
    );
    const created = result.rows[0];
    if (!created) {
      throw new Error('Failed to create reading');
    }
    return created;
  },

  async update(input: UpdateReadingInput): Promise<Reading | null> {
    const result = await pool.query<Reading>(
      `UPDATE readings
       SET reading_date = $1,
           slot = $2,
           value = $3,
           updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING id, user_id, reading_date, slot, value, created_at, updated_at`,
      [input.readingDate, input.slot, input.value, input.id, input.userId]
    );
    return result.rows[0] ?? null;
  },

  async delete(id: string, userId: string): Promise<boolean> {
    const result = await pool.query(
      `DELETE FROM readings
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    return (result.rowCount ?? 0) > 0;
  },

  async getStatsByDateRange(
    userId: string,
    startDate: string,
    endDate: string
  ): Promise<PeriodStats> {
    const result = await pool.query<PeriodStats>(
      `SELECT
         COUNT(*)::int AS count,
         MIN(value)::int AS lowest,
         MAX(value)::int AS highest,
         ROUND(AVG(value)::numeric, 1)::float AS average
       FROM readings
       WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
      [userId, startDate, endDate]
    );
    return (
      result.rows[0] ?? {
        count: 0,
        highest: null,
        lowest: null,
        average: null,
      }
    );
  },
};
