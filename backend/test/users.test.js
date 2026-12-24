import request from 'supertest';
import { expect, test } from 'vitest';
import app from '../src/app.js';
import { useTestDatabase } from './helpers/database.js';
import { person, signIn } from './helpers/people.js';

useTestDatabase();

test('lists ids and names only, sorted by name whatever the capitals', async () => {
  const tom = await signIn('Tom Becker');
  const maya = await signIn('maya okafor');
  const daniel = await signIn('Daniel Reyes');

  const res = await tom.browser.get('/api/users');

  expect(res.status).toBe(200);
  expect(res.body).toEqual({ users: [daniel, maya, tom].map(person) });
});

test('people, services and changes all need a signed-in user', async () => {
  for (const path of ['/api/users', '/api/services', '/api/changes']) {
    const res = await request(app).get(path);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('not_signed_in');
  }
});
