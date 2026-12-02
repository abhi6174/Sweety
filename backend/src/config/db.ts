import { Pool, types } from 'pg';
import { getActiveDatabaseUrl } from './env';

// Return PostgreSQL DATE columns (OID 1082) as raw 'YYYY-MM-DD' strings
// to avoid timezone-induced off-by-one day shifts.
types.setTypeParser(1082, (val: string) => val);

export const pool = new Pool({
  connectionString: getActiveDatabaseUrl(),
});

export async function testDatabaseConnection(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
  } finally {
    client.release();
  }
}
