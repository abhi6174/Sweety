import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app';
import { getReportDateRanges, isValidDateString } from '../utils/date.utils';
import {
  closeTestDatabase,
  registerUser,
  resetTestDatabase,
  setupTestDatabase,
} from './helpers';

describe('date.utils pure range calculations', () => {
  it('validates YYYY-MM-DD dates including leap years', () => {
    expect(isValidDateString('2024-02-29')).toBe(true);
    expect(isValidDateString('2025-02-29')).toBe(false);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
    expect(isValidDateString('2026-10-15')).toBe(true);
  });

  it('computes Daily, MTD, and Previous Month for mid-month date', () => {
    expect(getReportDateRanges('2026-10-15')).toEqual({
      daily: { startDate: '2026-10-15', endDate: '2026-10-15' },
      monthToDate: { startDate: '2026-10-01', endDate: '2026-10-15' },
      monthly: { startDate: '2026-09-01', endDate: '2026-09-30' },
    });
  });

  it('handles January 1st rollover to previous December', () => {
    expect(getReportDateRanges('2026-01-01')).toEqual({
      daily: { startDate: '2026-01-01', endDate: '2026-01-01' },
      monthToDate: { startDate: '2026-01-01', endDate: '2026-01-01' },
      monthly: { startDate: '2025-12-01', endDate: '2025-12-31' },
    });
  });

  it('handles leap-year and non-leap-year March previous month', () => {
    expect(getReportDateRanges('2024-03-10').monthly).toEqual({
      startDate: '2024-02-01',
      endDate: '2024-02-29',
    });
    expect(getReportDateRanges('2025-03-10').monthly).toEqual({
      startDate: '2025-02-01',
      endDate: '2025-02-28',
    });
  });
});

describe('Reports API (/api/reports)', () => {
  let token = '';

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
    const auth = await registerUser('Report User', 'reports@example.com', 'password123');
    token = auth.token;
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it('returns empty stats when no readings exist', async () => {
    const res = await request(app)
      .get('/api/reports')
      .query({ date: '2026-10-15' })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      selectedDate: '2026-10-15',
      daily: {
        startDate: '2026-10-15',
        endDate: '2026-10-15',
        stats: { count: 0, highest: null, lowest: null, average: null },
        readings: [],
      },
      monthToDate: {
        startDate: '2026-10-01',
        endDate: '2026-10-15',
        stats: { count: 0, highest: null, lowest: null, average: null },
      },
      monthly: {
        startDate: '2026-09-01',
        endDate: '2026-09-30',
        stats: { count: 0, highest: null, lowest: null, average: null },
      },
    });
  });

  it('computes Daily, MTD, and Previous Month stats with 1-decimal rounding and slot ordering', async () => {
    // Previous month (December 2025)
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2025-12-20', slot: 'morning_fasting', value: 100 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2025-12-31', slot: 'after_dinner', value: 101 });

    // Month-to-date earlier in Jan 2026
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2026-01-05', slot: 'after_breakfast', value: 160 });

    // Selected date: 2026-01-15 (inserted out of slot order)
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2026-01-15', slot: 'after_lunch', value: 145 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2026-01-15', slot: 'morning_fasting', value: 98 });

    // Later date in Jan 2026 (should NOT be included in 2026-01-15 MTD)
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: '2026-01-20', slot: 'morning_fasting', value: 250 });

    const res = await request(app)
      .get('/api/reports')
      .query({ date: '2026-01-15' })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.selectedDate).toBe('2026-01-15');

    // Daily: 98, 145 -> avg 121.5
    expect(res.body.daily.stats).toEqual({
      count: 2,
      lowest: 98,
      highest: 145,
      average: 121.5,
    });
    expect(
      res.body.daily.readings.map((r: { slot: string; value: number }) => ({
        slot: r.slot,
        value: r.value,
      }))
    ).toEqual([
      { slot: 'morning_fasting', value: 98 },
      { slot: 'after_lunch', value: 145 },
    ]);

    // MTD (2026-01-01..2026-01-15): 160, 145, 98 -> sum 403 / 3 = 134.3
    expect(res.body.monthToDate).toEqual({
      startDate: '2026-01-01',
      endDate: '2026-01-15',
      stats: {
        count: 3,
        lowest: 98,
        highest: 160,
        average: 134.3,
      },
    });

    // Monthly (2025-12-01..2025-12-31): 100, 101 -> avg 100.5
    expect(res.body.monthly).toEqual({
      startDate: '2025-12-01',
      endDate: '2025-12-31',
      stats: {
        count: 2,
        lowest: 100,
        highest: 101,
        average: 100.5,
      },
    });
  });

  it('rejects invalid date query parameter with 400', async () => {
    const res = await request(app)
      .get('/api/reports')
      .query({ date: '2026-99-99' })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: 'Please enter a valid date.',
      field: 'reading_date',
    });
  });
});
