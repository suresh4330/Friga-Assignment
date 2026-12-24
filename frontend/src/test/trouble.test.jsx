// What people see while the server is slow or failing.
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { getIncident, handOver, logout } from '../api/endpoints.js';
import { renderApp, signInAs } from './renderApp.jsx';

// Requests that match `failing` get an error. Requests that change something wait for `held`.
const server = vi.hoisted(() => ({ failing: null, held: null }));

vi.mock('../mock/server.js', async (importOriginal) => {
  const { handleRequest } = await importOriginal();
  return {
    async handleRequest(method, path, body) {
      if (method !== 'GET') await server.held;
      if (!server.failing?.test(`${method} ${path}`)) return handleRequest(method, path, body);
      return { status: 500, data: { error: { code: 'server_error', message: 'Something went wrong.' } } };
    },
  };
});

beforeEach(() => {
  server.failing = null;
  server.held = null;
});

// Makes the next change wait. Call the result to let it through.
function holdChanges() {
  let release;
  server.held = new Promise((resolve) => {
    release = resolve;
  });
  return release;
}

const button = (name) => screen.findByRole('button', { name });

test('a failed refresh keeps the page, the open box and a half-typed note', async () => {
  const user = await renderApp('/incidents/search-empty', 'maya');
  await user.type(await screen.findByLabelText('Add a note'), 'Half a no');
  await user.click(await button('Resolve incident'));
  const dialog = within(screen.getByRole('dialog'));
  await user.click(dialog.getByRole('radio', { name: /Hide sold-out hotels/ }));

  // Meanwhile Tom gets the lead. The refusal makes the page load again, and that fails.
  await signInAs('nora');
  await handOver('search-empty', 'tom');
  await signInAs('maya');
  server.failing = /^GET/;
  await user.click(dialog.getByRole('button', { name: 'Resolve incident' }));

  await screen.findByText('This page may be out of date.');
  expect(dialog.getByRole('radio', { name: /Hide sold-out hotels/ }).checked).toBe(true);
  expect(screen.getByLabelText('Add a note').value).toBe('Half a no');

  server.failing = null;
  await user.click(dialog.getByRole('button', { name: 'Cancel' }));
  await user.click(await button('Try again'));
  await screen.findByText('Only Tom Becker or an admin can change this');
  expect(screen.queryByText('This page may be out of date.')).toBeNull();
  expect(screen.getByLabelText('Add a note').value).toBe('Half a no');
});

test('a page that never loaded shows the full error', async () => {
  server.failing = /^GET .incidents/;
  await renderApp('/incidents/search-empty', 'maya');
  await screen.findByRole('heading', { name: 'This incident didn’t load' });
});

test('a box can’t be closed while it is saving, and can be after an error', async () => {
  const user = await renderApp('/incidents/search-empty', 'maya');
  await user.click(await button('Hand over'));
  const dialog = within(screen.getByRole('dialog'));
  await user.click(await dialog.findByRole('radio', { name: /Tom Becker/ }));

  const release = holdChanges();
  server.failing = /^PATCH/;
  await user.click(dialog.getByRole('button', { name: 'Hand over to Tom' }));
  await dialog.findByRole('button', { name: 'Saving…' });
  expect(dialog.getByRole('button', { name: 'Cancel' }).disabled).toBe(true);
  expect(dialog.getByRole('button', { name: 'Close' }).disabled).toBe(true);
  await user.keyboard('{Escape}');
  expect(screen.getByRole('dialog')).toBeTruthy();

  release();
  await dialog.findByText('Something went wrong.');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  server.failing = null;
  expect((await getIncident('search-empty')).lead.name).toBe('Maya Okafor');
});

test('the delete box stays open while it is deleting', async () => {
  const user = await renderApp('/services/room-search', 'daniel');
  await user.click(await button('Delete'));
  const dialog = within(screen.getByRole('dialog'));

  const release = holdChanges();
  await user.click(dialog.getByRole('button', { name: 'Delete service' }));
  expect(dialog.getByRole('button', { name: 'Deleting…' }).disabled).toBe(true);
  await user.keyboard('{Escape}');
  expect(dialog.getByRole('button', { name: 'Keep it' }).disabled).toBe(true);

  release();
  await dialog.findByText(/changes logged/);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('when a session ends, signing back in leaves no old message and keeps the keyboard’s place', async () => {
  const user = await renderApp('/incidents/wrong-prices', 'priya');
  const start = await button('Start investigating');
  await logout();
  await user.click(start);

  const dialog = within(await screen.findByRole('dialog'));
  await user.type(dialog.getByLabelText('Password'), 'sample-login');
  await user.click(dialog.getByRole('button', { name: 'Sign in' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.queryByText('Please sign in.')).toBeNull();

  await user.click(await button('Start investigating'));
  expect(document.activeElement).toBe(await button('Resolve incident'));
});

test('when the button that opened a box is gone, the keyboard goes to the page title', async () => {
  const user = await renderApp('/incidents/search-empty', 'maya');
  await user.click(await button('Resolve incident'));
  const dialog = within(screen.getByRole('dialog'));
  await user.click(dialog.getByRole('radio', { name: /Hide sold-out hotels/ }));
  await user.click(dialog.getByRole('button', { name: 'Resolve incident' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
});
