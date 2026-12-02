import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app';
import { formatUtcDate, getTodayDateString, parseDateParts } from '../utils/date.utils';
import {
  closeTestDatabase,
  registerUser,
  resetTestDatabase,
  setupTestDatabase,
} from './helpers';

function getOffsetDateString(daysOffset: number): string {
  const todayParts = parseDateParts(getTodayDateString());
  if (!todayParts) throw new Error('Invalid today date');
  const d = new Date(
    Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day + daysOffset)
  );
  return formatUtcDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

describe('Readings CRUD & Validation API', () => {
  let token = '';
  const today = getTodayDateString();
  const yesterday = getOffsetDateString(-1);
  const tomorrow = getOffsetDateString(1);

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
    const auth = await registerUser('Test User', 'tester@example.com', 'password123');
    token = auth.token;
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it('validates missing value, out-of-range, and non-integer glucose values with exact messages', async () => {
    const missingVal = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: today, slot: 'morning_fasting' });
    expect(missingVal.status).toBe(400);
    expect(missingVal.body).toEqual({
      error: 'Please enter a glucose value.',
      field: 'value',
    });

    const emptyVal = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: today, slot: 'morning_fasting', value: '' });
    expect(emptyVal.status).toBe(400);
    expect(emptyVal.body).toEqual({
      error: 'Please enter a glucose value.',
      field: 'value',
    });

    for (const badValue of [39, 601, 120.5, 'abc']) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ reading_date: today, slot: 'morning_fasting', value: badValue });
      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        error: 'Value must be between 40 and 600 mg/dl.',
        field: 'value',
      });
    }

    // Boundary valid values 40 and 600
    const minValid = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: today, slot: 'morning_fasting', value: 40 });
    expect(minValid.status).toBe(201);

    const maxValid = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: today, slot: 'after_dinner', value: 600 });
    expect(maxValid.status).toBe(201);
  });

  it('validates date format, future date, and slot enum in exact order', async () => {
    const badDate = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2026-02-30', slot: 'invalid_slot', value: 110 });
    expect(badDate.status).toBe(400);
    expect(badDate.body).toEqual({
      error: 'Please enter a valid date.',
      field: 'reading_date',
    });

    const futureDate = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: tomorrow, slot: 'invalid_slot', value: 110 });
    expect(futureDate.status).toBe(400);
    expect(futureDate.body).toEqual({
      error: 'Date cannot be in the future.',
      field: 'reading_date',
    });

    const badSlot = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: today, slot: 'midnight_snack', value: 110 });
    expect(badSlot.status).toBe(400);
    expect(badSlot.body).toEqual({
      error: 'Please select a valid time slot.',
      field: 'slot',
    });
  });

  it('blocks duplicate slot on same day, blocks 5th reading on same day, and allows editing without false conflict', async () => {
    // Create morning_fasting
    const r1 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'morning_fasting', value: 95 });
    expect(r1.status).toBe(201);

    // Duplicate morning_fasting
    const dupMorning = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'morning_fasting', value: 100 });
    expect(dupMorning.status).toBe(409);
    expect(dupMorning.body).toEqual({
      error: 'You already have a Morning (fasting) reading for this date.',
      field: 'slot',
    });

    // Add remaining 3 slots
    const r2 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'after_breakfast', value: 140 });
    expect(r2.status).toBe(201);

    // Duplicate after_breakfast while count < 4
    const dupBreakfast = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'after_breakfast', value: 142 });
    expect(dupBreakfast.status).toBe(409);
    expect(dupBreakfast.body).toEqual({
      error: 'You already have an After breakfast reading for this date.',
      field: 'slot',
    });

    const r3 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'after_lunch', value: 132 });
    expect(r3.status).toBe(201);

    const r4 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'after_dinner', value: 124 });
    expect(r4.status).toBe(201);

    // 5th reading on same day is blocked by daily limit rule
    const fifth = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'after_lunch', value: 120 });
    expect(fifth.status).toBe(409);
    expect(fifth.body).toEqual({
      error: 'You can add only 4 readings per day.',
      field: 'reading_date',
    });

    // Editing one of the 4 existing readings (keeping same date & slot) succeeds!
    const editRes = await request(app)
      .put(`/api/readings/${r3.body.reading.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'after_lunch', value: 136 });
    expect(editRes.status).toBe(200);
    expect(editRes.body.reading.value).toBe(136);

    // Editing a reading into an already-occupied slot on that day is blocked
    const editConflict = await request(app)
      .put(`/api/readings/${r3.body.reading.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'after_dinner', value: 136 });
    expect(editConflict.status).toBe(409);
    expect(editConflict.body).toEqual({
      error: 'You already have an After dinner reading for this date.',
      field: 'slot',
    });
  });

  it('orders readings by reading_date DESC then slot order, supports filtering and deletion', async () => {
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'after_dinner', value: 125 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'morning_fasting', value: 92 });
    const todayRec = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: today, slot: 'after_lunch', value: 140 });

    const listAll = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${token}`);
    expect(listAll.status).toBe(200);
    expect(
      listAll.body.readings.map((r: { reading_date: string; slot: string }) => [
        r.reading_date,
        r.slot,
      ])
    ).toEqual([
      [today, 'after_lunch'],
      [yesterday, 'morning_fasting'],
      [yesterday, 'after_dinner'],
    ]);

    const filtered = await request(app)
      .get('/api/readings')
      .query({ date: yesterday })
      .set('Authorization', `Bearer ${token}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.readings).toHaveLength(2);

    const delRes = await request(app)
      .delete(`/api/readings/${todayRec.body.reading.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(204);

    const afterDel = await request(app)
      .get('/api/readings')
      .query({ date: today })
      .set('Authorization', `Bearer ${token}`);
    expect(afterDel.body.readings).toEqual([]);
  });

  it('supports pagination with page, limit, max clamp, out-of-range page, and invalid param validation', async () => {
    // Seed 5 readings across 2 dates (today: 2, yesterday: 3)
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: today, slot: 'morning_fasting', value: 90 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: today, slot: 'after_lunch', value: 130 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'morning_fasting', value: 92 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'after_breakfast', value: 142 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: yesterday, slot: 'after_dinner', value: 120 });

    // Page 1 (limit=2)
    const page1 = await request(app)
      .get('/api/readings')
      .query({ page: '1', limit: '2' })
      .set('Authorization', `Bearer ${token}`);
    expect(page1.status).toBe(200);
    expect(page1.body.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 5,
      totalPages: 3,
    });
    expect(
      page1.body.readings.map((r: { reading_date: string; slot: string }) => [
        r.reading_date,
        r.slot,
      ])
    ).toEqual([
      [today, 'morning_fasting'],
      [today, 'after_lunch'],
    ]);

    // Page 2 (limit=2)
    const page2 = await request(app)
      .get('/api/readings')
      .query({ page: '2', limit: '2' })
      .set('Authorization', `Bearer ${token}`);
    expect(page2.status).toBe(200);
    expect(page2.body.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 5,
      totalPages: 3,
    });
    expect(
      page2.body.readings.map((r: { reading_date: string; slot: string }) => [
        r.reading_date,
        r.slot,
      ])
    ).toEqual([
      [yesterday, 'morning_fasting'],
      [yesterday, 'after_breakfast'],
    ]);

    // Out-of-range page
    const outOfRange = await request(app)
      .get('/api/readings')
      .query({ page: '99', limit: '2' })
      .set('Authorization', `Bearer ${token}`);
    expect(outOfRange.status).toBe(200);
    expect(outOfRange.body.readings).toEqual([]);
    expect(outOfRange.body.pagination).toEqual({
      page: 99,
      limit: 2,
      total: 5,
      totalPages: 3,
    });

    // Limit clamping to max 100
    const clamped = await request(app)
      .get('/api/readings')
      .query({ limit: '500' })
      .set('Authorization', `Bearer ${token}`);
    expect(clamped.status).toBe(200);
    expect(clamped.body.pagination).toEqual({
      page: 1,
      limit: 100,
      total: 5,
      totalPages: 1,
    });

    // Invalid pagination params
    for (const badQuery of [
      { page: '0' },
      { page: '-2' },
      { page: '1.5' },
      { page: 'abc' },
      { limit: '0' },
      { limit: '-5' },
      { limit: 'xyz' },
    ]) {
      const badRes = await request(app)
        .get('/api/readings')
        .query(badQuery)
        .set('Authorization', `Bearer ${token}`);
      expect(badRes.status).toBe(400);
    }
  });
});
