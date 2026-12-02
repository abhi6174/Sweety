import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app';
import { env } from '../config/env';
import { getTodayDateString } from '../utils/date.utils';
import {
  closeTestDatabase,
  registerUser,
  resetTestDatabase,
  setupTestDatabase,
} from './helpers';

describe('Auth & User Isolation API', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it('registers a new user with normalized email and returns JWT + user', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '  Alice Doe  ',
      email: '  Alice@Example.COM ',
      password: 'password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Alice Doe',
      email: 'alice@example.com',
    });
  });

  it('rejects duplicate email registration with 409', async () => {
    await registerUser('Alice', 'alice@example.com', 'password123');

    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice 2',
      email: 'ALICE@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: 'An account with this email already exists.',
      field: 'email',
    });
  });

  it('rejects registration with short password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.field).toBe('password');
  });

  it('logs in with valid credentials and rejects invalid password with 401', async () => {
    await registerUser('Bob', 'bob@example.com', 'secret123');

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'BOB@example.com',
      password: 'secret123',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeTypeOf('string');
    expect(okRes.body.user.email).toBe('bob@example.com');

    const badPass = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'wrong-password',
    });
    expect(badPass.status).toBe(401);
    expect(badPass.body).toEqual({ error: 'Invalid email or password.' });

    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'secret123',
    });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual({ error: 'Invalid email or password.' });
  });

  it('returns current user on GET /api/auth/me and rejects unauthenticated requests with 401', async () => {
    const noTokenRes = await request(app).get('/api/auth/me');
    expect(noTokenRes.status).toBe(401);

    const badTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-real-token');
    expect(badTokenRes.status).toBe(401);

    const readingsNoAuth = await request(app).get('/api/readings');
    expect(readingsNoAuth.status).toBe(401);

    const reportsNoAuth = await request(app).get('/api/reports');
    expect(reportsNoAuth.status).toBe(401);

    const { token, user } = await registerUser(
      'Carol',
      'carol@example.com',
      'secret123'
    );

    const expiredToken = jwt.sign({ sub: user.id }, env.JWT_SECRET, {
      expiresIn: -10,
    });
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body).toEqual({ user });
  });

  it('enforces cross-user isolation on readings', async () => {
    const userA = await registerUser('User A', 'a@example.com', 'password123');
    const userB = await registerUser('User B', 'b@example.com', 'password123');
    const today = getTodayDateString();

    const createRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        reading_date: today,
        slot: 'morning_fasting',
        value: 105,
      });
    expect(createRes.status).toBe(201);
    const readingId: string = createRes.body.reading.id;

    // User B cannot see User A's readings
    const listB = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(listB.status).toBe(200);
    expect(listB.body.readings).toEqual([]);

    // User B cannot update User A's reading
    const putB = await request(app)
      .put(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({
        reading_date: today,
        slot: 'morning_fasting',
        value: 115,
      });
    expect(putB.status).toBe(404);

    // User B cannot delete User A's reading
    const deleteB = await request(app)
      .delete(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(deleteB.status).toBe(404);

    // User A's reading remains intact
    const listA = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(listA.status).toBe(200);
    expect(listA.body.readings).toHaveLength(1);
    expect(listA.body.readings[0].value).toBe(105);
  });
});
