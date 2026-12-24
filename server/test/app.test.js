import express from 'express';
import request from 'supertest';
import { expect, test, vi } from 'vitest';
import app from '../src/app.js';
import { errorHandler } from '../src/middleware/errors.js';

test('health returns 200', async () => {
  const res = await request(app).get('/api/health');

  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: 'ok' });
});

test('an unknown address returns 404 in the error shape', async () => {
  const res = await request(app).get('/nope');

  expect(res.status).toBe(404);
  expect(res.body).toEqual({
    error: { code: 'not_found', message: 'There is nothing at this address.' },
  });
});

test('malformed JSON is refused before anything else, even without a cookie', async () => {
  for (const path of ['/api/auth/register', '/api/auth/login', '/api/services']) {
    const res = await request(app).post(path).type('json').send('{"broken"');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { code: 'invalid_input', message: 'The request isn’t valid JSON.', fields: {} },
    });
  }
});

test('a body that is too large is refused, not treated as a crash', async () => {
  const res = await request(app).post('/api/auth/login').send({ email: 'a'.repeat(200_000) });

  expect(res.status).toBe(400);
  expect(res.body).toEqual({
    error: { code: 'invalid_input', message: 'That’s too much to send at once.', fields: {} },
  });
});

test('a body in an unknown character set is refused, not treated as a crash', async () => {
  const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json; charset=latin1').send('{}');

  expect(res.status).toBe(400);
  expect(res.body).toEqual({
    error: { code: 'invalid_input', message: 'The request couldn’t be read.', fields: {} },
  });
});

test('an unexpected error returns 500 without its details', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  // The real app has no route that fails, so use a small one with the same handler.
  const failingApp = express();
  failingApp.get('/fail', () => {
    throw new Error('secret detail');
  });
  failingApp.use(errorHandler);

  const res = await request(failingApp).get('/fail');

  expect(res.status).toBe(500);
  expect(res.body).toEqual({
    error: { code: 'server_error', message: 'Something went wrong on the server.' },
  });
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
});
