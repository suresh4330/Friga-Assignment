import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { getIncident, handOver, resolveIncident } from '../api/endpoints.js';
import { renderApp, signInAs } from './renderApp.jsx';

const mainIncident = '/incidents/search-empty';
const button = (name) => screen.findByRole('button', { name });

async function openResolveDialog(user) {
  await user.click(await button('Resolve incident'));
  return within(screen.getByRole('dialog'));
}

test('shows the suspects 80, 60 and 50 in that order, with their reasons', async () => {
  await renderApp(mainIncident, 'maya');
  await screen.findByRole('heading', { name: 'Hide sold-out hotels from results' });

  const suspects = [...document.querySelectorAll('.top-suspect, .suspect-row')].map((card) => card.textContent);
  expect(suspects).toHaveLength(3);

  const expected = [
    ['Score 80', '20 min before50', 'The broken service30', 'Tests passed0'],
    ['Score 60', '4 h before 35', 'Room Search uses it 20', 'Config change 5'],
    ['Score 50', '30 h before 5', 'The broken service 30', 'Tests skipped, 500 lines 15'],
  ];
  expected.forEach((texts, index) => texts.forEach((text) => expect(suspects[index]).toContain(text)));
});

test('someone who is not the lead can’t resolve, and sees why', async () => {
  await renderApp(mainIncident, 'tom');

  expect((await button('Resolve incident')).disabled).toBe(true);
  expect((await button('Hand over')).disabled).toBe(true);
  expect(screen.getByText('Only Maya Okafor or an admin can change this')).toBeTruthy();

  // The locked button is only for show. The server refuses too.
  const attempt = resolveIncident('search-empty', { causeChangeId: 'hide-sold-out' });
  await expect(attempt).rejects.toMatchObject({
    status: 403,
    message: 'Only Maya Okafor or an admin can change this incident.',
  });
});

test('resolving needs a cause', async () => {
  const user = await renderApp(mainIncident, 'maya');
  const dialog = await openResolveDialog(user);

  await user.click(dialog.getByRole('button', { name: 'Resolve incident' }));
  await dialog.findByText('Pick what caused it.');

  await user.click(dialog.getByRole('radio', { name: 'Not caused by a change' }));
  await user.click(dialog.getByRole('button', { name: 'Resolve incident' }));
  await dialog.findByText('Add a short note on what it was.');

  await user.type(dialog.getByLabelText('What was it?'), 'The map provider had an outage.');
  await user.click(dialog.getByRole('button', { name: 'Resolve incident' }));
  await screen.findByText('Resolved by Maya Okafor', { exact: false });
  expect(screen.queryByRole('button', { name: 'Resolve incident' })).toBeNull();
});

test('the second of two people to resolve is told it is already resolved', async () => {
  const user = await renderApp(mainIncident, 'maya');
  const dialog = await openResolveDialog(user);
  await user.click(dialog.getByRole('radio', { name: /Refresh room counts/ }));

  // Meanwhile the admin resolves it with a different cause.
  await signInAs('nora');
  await resolveIncident('search-empty', { causeChangeId: 'hide-sold-out' });
  await signInAs('maya');

  await user.click(dialog.getByRole('button', { name: 'Resolve incident' }));
  await screen.findByRole('heading', { name: 'Already resolved' });
  const notice = within(screen.getByRole('dialog'));
  expect(notice.getByText(/^Nora Lindqvist resolved this first/)).toBeTruthy();
  expect(notice.getByText('Hide sold-out hotels from results')).toBeTruthy();
});

test('someone who lost the lead meanwhile sees why, and who leads now', async () => {
  const user = await renderApp(mainIncident, 'maya');
  const dialog = await openResolveDialog(user);
  await user.click(dialog.getByRole('radio', { name: /Hide sold-out hotels/ }));

  // Meanwhile the admin hands the lead to Tom.
  await signInAs('nora');
  await handOver('search-empty', 'tom');
  await signInAs('maya');

  await user.click(dialog.getByRole('button', { name: 'Resolve incident' }));
  await dialog.findByText('Only Tom Becker or an admin can change this incident.');
  await user.click(dialog.getByRole('button', { name: 'Cancel' }));
  await screen.findByText('Only Tom Becker or an admin can change this');
  expect((await button('Resolve incident')).disabled).toBe(true);
});

test('a note typed while the one before is being saved is kept', async () => {
  await renderApp(mainIncident, 'maya');
  const box = await screen.findByLabelText('Add a note');

  fireEvent.change(box, { target: { value: 'First note' } });
  fireEvent.click(await button('Add'));
  fireEvent.change(box, { target: { value: 'Second note' } });
  await screen.findByText('First note');
  expect(box.value).toBe('Second note');

  fireEvent.click(await button('Add'));
  await screen.findByText('Second note');
  expect(box.value).toBe('');
});

test('Esc closes the resolve dialog', async () => {
  const user = await renderApp(mainIncident, 'maya');
  await openResolveDialog(user);

  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('Enter in the search box doesn’t hand over, and someone filtered out is no longer picked', async () => {
  const user = await renderApp(mainIncident, 'maya');
  await user.click(await button('Hand over'));
  const dialog = within(screen.getByRole('dialog'));

  await user.click(await dialog.findByRole('radio', { name: /Tom Becker/ }));
  const search = dialog.getByLabelText('Find someone');
  await user.type(search, 'tom{Enter}');
  expect(dialog.getByRole('button', { name: 'Hand over to Tom' })).toBeTruthy();

  await user.clear(search);
  await user.type(search, 'sofia{Enter}');
  await user.clear(search);
  expect(dialog.getByRole('radio', { name: /Tom Becker/ }).checked).toBe(false);

  await user.click(dialog.getByRole('button', { name: 'Hand over' }));
  await dialog.findByText('Pick who takes over.');
  expect((await getIncident('search-empty')).lead.name).toBe('Maya Okafor');
});
