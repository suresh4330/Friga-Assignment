// In its own file because the limit counts tries across a whole test file.
import request from 'supertest';
import { expect, test } from 'vitest';
import app from '../src/app.js';
import { useTestDatabase } from './helpers/database.js';

useTestDatabase();

const account = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct horse' };

function signIn(password) {
  return request(app).post('/api/auth/login').send({ email: account.email, password });
}

test('after 20 failed tries, signing in is refused even with the right password', async () => {
  await request(app).post('/api/auth/register').send(account);

  for (let i = 0; i < 19; i += 1) expect((await signIn('wrong password')).status).toBe(401);
  expect((await signIn(account.password)).status).toBe(200); // a success doesn't count
  expect((await signIn('wrong password')).status).toBe(401); // the 20th failure

  const res = await signIn(account.password);
  expect(res.status).toBe(429);
  expect(res.body).toEqual({
    error: {
      code: 'too_many_attempts',
      message: 'Too many tries. Wait 15 minutes, then try again.',
    },
  });
}, 30_000);
