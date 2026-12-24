import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import { getService, listChanges, updateService } from '../api/endpoints.js';
import { useForm } from '../helpers/useForm.js';
import { parseTime } from '../helpers/time.js';
import { renderApp, signInAs } from './renderApp.jsx';

test('a refused form keeps what was typed and shows the server’s message by the field', async () => {
  const user = await renderApp('/register');
  await user.type(await screen.findByLabelText('Name'), 'Asha Rao');
  await user.type(screen.getByLabelText('Work email'), 'maya@example.com');
  await user.type(screen.getByLabelText(/^Password/), 'long enough');
  await user.click(screen.getByRole('button', { name: 'Create account' }));

  const message = await screen.findByText('There’s already an account with this email.');
  const email = screen.getByLabelText('Work email');
  expect(email.getAttribute('aria-describedby')).toBe(message.id);
  expect(email.value).toBe('maya@example.com');
  expect(screen.getByLabelText('Name').value).toBe('Asha Rao');
});

test('editing a service sends only what was changed, so an owner removed meanwhile stays removed', async () => {
  const user = await renderApp('/services/room-search', 'daniel');
  await user.click(await screen.findByRole('button', { name: 'Edit' }));

  // Meanwhile the admin takes Sofia off the owners.
  await signInAs('nora');
  await updateService('room-search', { ownerIds: ['daniel'] });
  await signInAs('daniel');

  const description = screen.getByLabelText(/^What it does/);
  await user.clear(description);
  await user.type(description, 'Finds free rooms');
  await user.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  const service = await getService('room-search');
  expect(service.description).toBe('Finds free rooms');
  expect(service.owners.map((owner) => owner.name)).toEqual(['Daniel Reyes']);
});

test.each([
  ['no field', {}],
  ['only a field the form doesn’t have', { color: 'Pick a color.' }],
])('a refusal that names %s shows its general message', async (_, fields) => {
  const refuse = async () => {
    throw Object.assign(new Error('That’s too much to send at once.'), { code: 'invalid_input', fields });
  };
  const { result } = renderHook(() => useForm({ title: '' }, refuse));

  await act(() => result.current.submit(new Event('submit')));
  expect(result.current.failure?.message).toBe('That’s too much to send at once.');
});

test('a change can be logged for a day further back', async () => {
  const user = await renderApp('/services/room-search', 'daniel');
  await user.click(await screen.findByRole('button', { name: 'Log a change' }));
  await user.type(screen.getByLabelText('What changed?'), 'Forgotten change');
  await user.type(screen.getByLabelText('Lines changed'), '12');
  const time = screen.getByLabelText('When?');
  await user.clear(time);
  await user.type(time, '9:05');
  await user.click(screen.getByRole('radio', { name: 'Another day' }));

  // A time without a date
  await user.click(screen.getByRole('button', { name: 'Log change' }));
  const message = await screen.findByText('Add a day and a time like 13:40.');
  expect(time.getAttribute('aria-describedby')).toBe(message.id);

  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-10-09' } });
  await user.click(screen.getByRole('button', { name: 'Log change' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  const logged = (await listChanges('room-search')).find((change) => change.title === 'Forgotten change');
  expect(logged.deployedAt).toBe(new Date(2026, 9, 9, 9, 5).toISOString());
});

test.each([
  ['a date without a time', { time: '', day: 'other', date: '2026-10-09' }],
  ['a time without a date', { time: '14:00', day: 'other', date: '' }],
  ['a year that is too long', { time: '14:00', day: 'other', date: '12026-10-09' }],
])('%s is not a time', (_, value) => {
  expect(parseTime(value)).toBeNull();
});
