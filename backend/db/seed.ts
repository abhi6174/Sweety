import path from 'node:path';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { Client } from 'pg';
import { ReadingSlot } from '../src/types';
import { formatUtcDate, getTodayDateString, parseDateParts } from '../src/utils/date.utils';
import { runMigrations } from './migrate';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

interface SeedReading {
  readingDate: string;
  slot: ReadingSlot;
  value: number;
}

function buildSampleReadings(): SeedReading[] {
  const today = getTodayDateString();
  const parts = parseDateParts(today);
  if (!parts) {
    throw new Error(`Invalid today date: ${today}`);
  }

  const { year, month, day } = parts;
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevLastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();

  const readings: SeedReading[] = [];

  // Previous month sample readings (for Previous Month report stats)
  const prevDays = [3, 9, 15, 22, Math.min(27, prevLastDay)];
  const prevValues: Array<[ReadingSlot, number]> = [
    ['morning_fasting', 98],
    ['after_breakfast', 148],
    ['after_lunch', 136],
    ['after_dinner', 129],
    ['morning_fasting', 102],
  ];
  prevDays.forEach((d, idx) => {
    const entry = prevValues[idx];
    if (entry) {
      readings.push({
        readingDate: formatUtcDate(prevYear, prevMonth, d),
        slot: entry[0],
        value: entry[1],
      });
    }
  });
  readings.push({
    readingDate: formatUtcDate(prevYear, prevMonth, 15),
    slot: 'after_dinner',
    value: 141,
  });

  // Earlier days in current month (Month-to-Date trend)
  const candidateDays = [1, 3, 6, 10, 14, 18, 22, 26];
  const slotRotation: ReadingSlot[] = [
    'morning_fasting',
    'after_breakfast',
    'after_lunch',
    'after_dinner',
  ];
  const sampleValues = [94, 138, 126, 118, 99, 152, 134, 121];

  candidateDays.forEach((d, idx) => {
    if (d < day) {
      const slot = slotRotation[idx % slotRotation.length] ?? 'morning_fasting';
      const value = sampleValues[idx % sampleValues.length] ?? 110;
      readings.push({
        readingDate: formatUtcDate(year, month, d),
        slot,
        value,
      });
      if (d + 1 < day) {
        readings.push({
          readingDate: formatUtcDate(year, month, d + 1),
          slot: 'morning_fasting',
          value: 92 + ((idx * 3) % 12),
        });
      }
    }
  });

  // Today's readings (3 of 4 slots filled, leaving after_dinner free for live add)
  readings.push(
    { readingDate: today, slot: 'morning_fasting', value: 96 },
    { readingDate: today, slot: 'after_breakfast', value: 144 },
    { readingDate: today, slot: 'after_lunch', value: 131 }
  );

  return readings;
}

async function seed(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured');
  }

  await runMigrations(databaseUrl);

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    const demoEmail = 'demo@sweety.app';
    const demoPasswordHash = await bcrypt.hash('demo1234', 10);

    await client.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING`,
      ['Demo User', demoEmail, demoPasswordHash]
    );

    const userRes = await client.query<{ id: string }>(
      `SELECT id FROM users WHERE email = $1 LIMIT 1`,
      [demoEmail]
    );
    const userId = userRes.rows[0]?.id;
    if (!userId) {
      throw new Error('Failed to resolve seeded demo user');
    }

    const sampleReadings = buildSampleReadings();
    let insertedCount = 0;

    for (const item of sampleReadings) {
      const res = await client.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, reading_date, slot) DO NOTHING`,
        [userId, item.readingDate, item.slot, item.value]
      );
      insertedCount += res.rowCount ?? 0;
    }

    console.log(
      `Seed completed: demo user "${demoEmail}" (password: "demo1234"), ${insertedCount} new reading(s) inserted (${sampleReadings.length} total sample entries checked).`
    );
  } finally {
    await client.end();
  }
}

seed()
  .then(() => process.exit(0))
  .catch((err: unknown) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
