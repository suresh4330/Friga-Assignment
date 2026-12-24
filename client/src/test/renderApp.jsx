import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { login } from '../api/endpoints.js';
import App from '../App.jsx';
import { SAMPLE_PASSWORD } from '../mock/sampleData.js';

export const signInAs = (person) => login(`${person}@example.com`, SAMPLE_PASSWORD);

// Opens the whole app at an address, signed in as one of the sample people (or nobody).
export async function renderApp(address, person) {
  if (person) await signInAs(person);
  render(
    <MemoryRouter initialEntries={[address]}>
      <App />
    </MemoryRouter>,
  );
  return userEvent.setup();
}
