import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from '../helpers/session.js';
import { useToast } from '../helpers/toast.js';
import { loadDatabase, resetDatabase } from './database.js';
import { SAMPLE_PASSWORD } from './sampleData.js';
import './sampleLogins.css';

const logins = [
  { email: 'maya@example.com', name: 'Maya Okafor', role: 'Engineer, leads the main incident' },
  { email: 'tom@example.com', name: 'Tom Becker', role: 'Engineer, not its lead or an owner' },
  { email: 'nora@example.com', name: 'Nora Lindqvist', role: 'Admin' },
];

// Shown on the sign-in page, only when the app runs on sample data.
export default function SampleLogins() {
  const { signIn } = useSession();
  const navigate = useNavigate();
  const showToast = useToast();
  // An empty workspace has only the admin. Offering the others there would mean bringing the sample
  // data back, and that would wipe what was built since.
  const [users, setUsers] = useState(() => loadDatabase().users);
  const offered = logins.filter((login) => users.some((user) => user.email === login.email));

  function startEmpty() {
    resetDatabase({ empty: true });
    navigate('/register');
  }

  function startFresh() {
    setUsers(resetDatabase().users);
    showToast('Sample data reset');
  }

  return (
    <section className="sample-logins" aria-label="Sample logins">
      <h2>Sample data. Sign in as</h2>
      <ul>
        {offered.map((login) => (
          <li key={login.email}>
            <button type="button" onClick={() => signIn(login.email, SAMPLE_PASSWORD).catch((error) => showToast(error.message))}>
              <strong>{login.name}</strong>
              <span className="quiet small">{login.role}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="quiet small">
        <button type="button" className="link" onClick={startFresh}>
          Reset the sample data
        </button>
        {' or '}
        <button type="button" className="link" onClick={startEmpty}>
          start with an empty workspace
        </button>
      </p>
    </section>
  );
}
