import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { listIncidents } from '../api/endpoints.js';
import { useSession } from '../helpers/session.js';
import { useToast } from '../helpers/toast.js';
import { useLoad } from '../helpers/useLoad.js';
import AccountMenu from './AccountMenu.jsx';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';
import OpenIncidentDialog from './OpenIncidentDialog.jsx';
import SessionEndedDialog from './SessionEndedDialog.jsx';

const links = [
  { to: '/incidents', label: 'Incidents', icon: 'opened' },
  { to: '/services', label: 'Services', icon: 'map' },
  { to: '/changes', label: 'Changes', icon: 'deploy' },
  { to: '/dashboard', label: 'Dashboard', icon: 'chart' },
];

// What stays the same on every page: the top bar, and the tab bar on phones.
export default function AppFrame() {
  const { ended } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const showToast = useToast();
  const [opening, setOpening] = useState(false);
  const incidents = useLoad(listIncidents, [pathname]);
  const unresolved = incidents.data?.filter((incident) => incident.status !== 'resolved').length ?? 0;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const navigation = links.map((link) => (
    <NavLink key={link.to} to={link.to}>
      <Icon name={link.icon} />
      {link.label}
      {link.to === '/incidents' && unresolved > 0 && (
        <span className="count">
          {unresolved}
          <span className="visually-hidden"> unresolved</span>
        </span>
      )}
    </NavLink>
  ));

  function goToNewIncident(incident) {
    setOpening(false);
    showToast('Incident opened. You’re the lead.');
    navigate(`/incidents/${incident.id}`);
  }

  return (
    <div className="app">
      <header className="top-bar">
        <Link to="/incidents">
          <Logo />
        </Link>
        <nav aria-label="Main">{navigation}</nav>
        <button type="button" className="button open-incident" onClick={() => setOpening(true)}>
          <Icon name="plus" />
          Open incident
        </button>
        <AccountMenu />
      </header>

      <main className="page">
        {/* The key gives every address a fresh page, so one incident never shows another one's data. */}
        <Outlet key={pathname} context={{ openIncident: () => setOpening(true), refreshCount: incidents.reload }} />
      </main>

      <nav className="tab-bar" aria-label="Main, bottom">
        {navigation}
      </nav>

      {opening && <OpenIncidentDialog onClose={() => setOpening(false)} onOpened={goToNewIncident} />}
      {ended && <SessionEndedDialog />}
    </div>
  );
}
