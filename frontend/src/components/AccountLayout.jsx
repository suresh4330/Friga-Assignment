import Logo from './Logo.jsx';
import Timeline from './Timeline.jsx';

// The picture beside the sign-in form. Not real data.
const example = [
  { id: 'change', tone: 'first', mark: 1, tag: 'Check first', title: 'Show 50 results per page', time: '13:40', detail: '20 min before' },
  { id: 'started', tone: 'started', title: 'Started', time: '14:00' },
  { id: 'opened', tone: 'past', title: 'Opened', time: '14:06' },
  { id: 'investigating', tone: 'past', title: 'Investigating', time: '14:12' },
  { id: 'resolved', tone: 'resolved', title: 'Resolved', time: '14:41', detail: 'Took 41 min' },
];

// The frame of the sign-in and register pages: form on the left, picture on the right.
export default function AccountLayout({ title, children }) {
  return (
    <div className="account-page">
      <main className="account-form">
        <Logo />
        <div className="account-box">
          <h1>{title}</h1>
          {children}
        </div>
      </main>
      <aside className="account-art" aria-hidden="true">
        <p>
          Something broke.
          <br />
          See what changed.
        </p>
        <Timeline stops={example} />
      </aside>
    </div>
  );
}
