import { useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router';
import { listActivity, listIncidents, listServices } from '../api/endpoints.js';
import ActivityFeed from '../components/ActivityFeed.jsx';
import Icon from '../components/Icon.jsx';
import LoadError from '../components/LoadError.jsx';
import MessageCard from '../components/MessageCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import RefreshError from '../components/RefreshError.jsx';
import ResolvedList from '../components/ResolvedList.jsx';
import Segmented from '../components/Segmented.jsx';
import Skeleton from '../components/Skeleton.jsx';
import UnresolvedList from '../components/UnresolvedList.jsx';
import WelcomeSteps from '../components/WelcomeSteps.jsx';
import { statusLabels } from '../helpers/labels.js';
import { useSession } from '../helpers/session.js';
import { useLoad } from '../helpers/useLoad.js';
import { nextSetupStep } from '../helpers/setupSteps.js';

const FEED_LENGTH = 9;

export default function IncidentsPage() {
  const { user } = useSession();
  const navigate = useNavigate();
  const { openIncident } = useOutletContext();
  const page = useLoad(() => Promise.all([listIncidents(), listActivity(), listServices()]));

  // The tab lives in the address, so the Back button returns to the same list.
  const [params, setParams] = useSearchParams();
  const tab = params.get('status') ?? 'all';
  const [filter, setFilter] = useState('');

  if (page.error && !page.data) {
    return (
      <>
        <PageHeader title="Incidents" />
        <LoadError what="Incidents" error={page.error} onRetry={page.reload} />
      </>
    );
  }
  if (!page.data) {
    return (
      <>
        <PageHeader title="Incidents" />
        <Skeleton what="incidents" cards={[3, 5]} />
      </>
    );
  }

  const [incidents, activity, services] = page.data;

  const setupStep = nextSetupStep(services, activity.some((item) => item.incidentId === null));
  if (incidents.length === 0 && setupStep) {
    return (
      <>
        <PageHeader title={`Welcome, ${user.name.split(' ')[0]}`} text="Three steps, and you’re ready for the next incident." />
        {page.error && <RefreshError error={page.error} onRetry={page.reload} />}
        <WelcomeSteps
          step={setupStep}
          services={services}
          onServiceAdded={() => (setupStep === 1 ? page.reload() : navigate('/services'))}
          onChangeLogged={() => navigate('/changes')}
        />
      </>
    );
  }

  const words = filter.trim().toLowerCase();
  const matching = incidents.filter((incident) => `${incident.title} ${incident.service.name}`.toLowerCase().includes(words));
  const inTab = (status) => (status === 'all' ? matching : matching.filter((incident) => incident.status === status));
  const shown = inTab(tab);
  const unresolved = shown
    .filter((incident) => incident.status !== 'resolved')
    .sort((a, b) => a.severity - b.severity || b.startedAt.localeCompare(a.startedAt));
  const resolved = shown
    .filter((incident) => incident.status === 'resolved')
    .sort((a, b) => b.resolvedAt.localeCompare(a.resolvedAt));

  const tabs = ['all', 'open', 'investigating', 'resolved'].map((status) => ({
    value: status,
    label: statusLabels[status] ?? 'All',
    count: inTab(status).length,
  }));

  return (
    <>
      <PageHeader title="Incidents">
        <label className="filter-box">
          <span className="visually-hidden">Filter by title or service</span>
          <Icon name="investigating" />
          <input
            className="input"
            type="search"
            placeholder="Filter by title or service"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </label>
      </PageHeader>

      {page.error && <RefreshError error={page.error} onRetry={page.reload} />}

      <div className="with-side">
        <div>
          <Segmented
            label="Status"
            options={tabs}
            value={tab}
            onChange={(status) => setParams(status === 'all' ? {} : { status }, { replace: true })}
          />

          {incidents.length === 0 && (
            <MessageCard
              icon="resolved"
              tone="green"
              title="No incidents yet"
              text="When something breaks, open an incident here and see what changed just before it."
            >
              <button type="button" className="button button-primary" onClick={openIncident}>
                Open incident
              </button>
            </MessageCard>
          )}

          {incidents.length > 0 && shown.length === 0 && (
            <MessageCard
              icon="investigating"
              title={words ? `No incidents match “${filter.trim()}”` : `No ${tab} incidents`}
            >
              <button
                type="button"
                className="button"
                onClick={() => {
                  setFilter('');
                  setParams({}, { replace: true });
                }}
              >
                Show all incidents
              </button>
            </MessageCard>
          )}

          {tab === 'all' && !words && unresolved.length === 0 && resolved.length > 0 && (
            <MessageCard icon="resolved" tone="green" title="All clear" text="Nothing is broken right now." />
          )}

          {unresolved.length > 0 && <UnresolvedList incidents={unresolved} />}
          {resolved.length > 0 && <ResolvedList incidents={resolved} />}
        </div>

        <section aria-labelledby="activity-title">
          <h2 id="activity-title" className="section-title">
            Recent activity
          </h2>
          <ActivityFeed items={activity.slice(0, FEED_LENGTH)} />
        </section>
      </div>
    </>
  );
}
