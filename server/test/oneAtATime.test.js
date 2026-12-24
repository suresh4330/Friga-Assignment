import { expect, test } from 'vitest';
import { oneAtATime } from '../src/helpers/oneAtATime.js';

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

test('work runs in order and never overlaps, even when the first is the slowest', async () => {
  const steps = [];
  const work = (name, milliseconds) => async () => {
    steps.push(`${name} starts`);
    await pause(milliseconds);
    steps.push(`${name} ends`);
    return name;
  };

  const results = await Promise.all([oneAtATime(work('first', 20)), oneAtATime(work('second', 0))]);

  expect(results).toEqual(['first', 'second']);
  expect(steps).toEqual(['first starts', 'first ends', 'second starts', 'second ends']);
});

test('failed work gives its error to the caller and doesn’t block the next', async () => {
  const failed = oneAtATime(async () => {
    throw new Error('broken');
  });
  const next = oneAtATime(async () => 'done');

  await expect(failed).rejects.toThrow('broken');
  expect(await next).toBe('done');
});
