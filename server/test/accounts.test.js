import request from 'supertest';
import { afterEach, describe, expect, test, vi } from 'vitest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { useTestDatabase } from './helpers/database.js';

useTestDatabase();
afterEach(() => vi.unstubAllEnvs());

const account = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct horse' };
const EMAIL_TAKEN = 'There’s already an account with this email.';
const wrongLogin = {
  error: { code: 'wrong_login', message: 'That email and password don’t match.' },
};
const notSignedIn = { error: { code: 'not_signed_in', message: 'Please sign in.' } };

const register = (body) => request(app).post('/api/auth/register').send(body);
const login = (body) => request(app).post('/api/auth/login').send(body);

describe('register', () => {
  test('creates an engineer, even when the body asks for admin', async () => {
    const res = await register({ ...account, name: ' Asha Rao ', email: ' Asha@Example.com ', role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      user: { id: expect.any(String), name: 'Asha Rao', email: 'asha@example.com', role: 'engineer' },
    });
    const saved = await User.findOne();
    expect(saved.role).toBe('engineer');
    expect(saved.passwordHash).not.toContain(account.password);
  });

  test('lists every bad field together', async () => {
    const problems = {
      error: {
        code: 'invalid_input',
        message: 'Some details need fixing.',
        fields: {
          name: 'Add your name.',
          email: 'Add an email like name@example.com.',
          password: 'Use at least 8 characters.',
        },
      },
    };
    const badBodies = [
      { name: '  ', email: 'not-an-email', password: 'short' },
      { name: 5, email: { $ne: null }, password: null },
      { name: 'x'.repeat(61), email: '', password: '' },
      [],
      undefined,
    ];

    for (const body of badBodies) {
      const res = await register(body);
      expect(res.status).toBe(400);
      expect(res.body).toEqual(problems);
    }
  });

  test('counts the longest password in bytes, not characters', async () => {
    const tooLong = await register({ ...account, password: 'é'.repeat(37) }); // 74 bytes
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.fields).toEqual({ password: 'Use a shorter password.' });

    const longest = await register({ ...account, password: 'é'.repeat(36) }); // 72 bytes
    expect(longest.status).toBe(201);
  });

  test('refuses an email that is taken, also with different capitals', async () => {
    await register(account);

    for (const email of ['asha@example.com', 'ASHA@Example.com']) {
      const res = await register({ ...account, email });
      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        error: { code: 'email_taken', message: EMAIL_TAKEN, fields: { email: EMAIL_TAKEN } },
      });
    }
  });

  test('two registrations with one email at the same moment make one account', async () => {
    const replies = await Promise.all([register(account), register(account)]);

    expect(replies.map((res) => res.status).sort()).toEqual([201, 409]);
    expect(await User.countDocuments()).toBe(1);
  });
});

describe('login', () => {
  test('returns the user, whatever the capitals in the email', async () => {
    const { body } = await register(account);
    const res = await login({ email: 'ASHA@example.com', password: account.password });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(body);
  });

  test('gives one answer for a wrong password, an unknown email and a bad body', async () => {
    await register(account);
    const badLogins = [
      { email: account.email, password: 'wrong password' },
      { email: 'nobody@example.com', password: account.password },
      { email: { $ne: null }, password: account.password },
      undefined,
    ];

    for (const body of badLogins) {
      const res = await login(body);
      expect(res.status).toBe(401);
      expect(res.body).toEqual(wrongLogin);
    }
  });

  test('refuses a password over 72 bytes, although its first 72 are right', async () => {
    const password = 'x'.repeat(72);
    await register({ ...account, password });

    const res = await login({ email: account.email, password: `${password}extra` });
    expect(res.status).toBe(401);
    expect(res.body).toEqual(wrongLogin);
  });
});

describe('the sign-in cookie', () => {
  test('page scripts can’t read it, and it is only Secure in production', async () => {
    const inDevelopment = (await register(account)).headers['set-cookie'][0];
    expect(inDevelopment).toContain('HttpOnly');
    expect(inDevelopment).toContain('SameSite=Lax');
    expect(inDevelopment).toContain('Max-Age=604800'); // 7 days
    expect(inDevelopment).not.toContain('Secure');

    vi.stubEnv('NODE_ENV', 'production');
    const inProduction = (await login(account)).headers['set-cookie'][0];
    expect(inProduction).toContain('HttpOnly');
    expect(inProduction).toContain('SameSite=Lax');
    expect(inProduction).toContain('Secure');
  });

  test('me returns the user until they sign out', async () => {
    const browser = request.agent(app); // keeps cookies between requests
    const { body } = await browser.post('/api/auth/register').send(account);

    const me = await browser.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body).toEqual(body);

    expect((await browser.post('/api/auth/logout')).status).toBe(204);
    const afterwards = await browser.get('/api/auth/me');
    expect(afterwards.status).toBe(401);
    expect(afterwards.body).toEqual(notSignedIn);
  });

  test('signing out works without a cookie', async () => {
    expect((await request(app).post('/api/auth/logout')).status).toBe(204);
  });

  test('a missing or changed cookie is refused', async () => {
    const cookie = (await register(account)).headers['set-cookie'][0].split(';')[0];
    const changed = cookie.replace(/\.[^.]+$/, '.not-the-real-signature');

    const replies = [
      await request(app).get('/api/auth/me'),
      await request(app).get('/api/auth/me').set('Cookie', changed),
    ];
    for (const res of replies) {
      expect(res.status).toBe(401);
      expect(res.body).toEqual(notSignedIn);
    }
  });

  test('a deleted account is signed out at once', async () => {
    const browser = request.agent(app);
    await browser.post('/api/auth/register').send(account);
    await User.deleteMany();

    expect((await browser.get('/api/auth/me')).status).toBe(401);
  });

  test('every other address under /api needs it', async () => {
    const browser = request.agent(app);
    expect((await browser.get('/api/nope')).status).toBe(401);

    await browser.post('/api/auth/register').send(account);
    const res = await browser.get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });
});
