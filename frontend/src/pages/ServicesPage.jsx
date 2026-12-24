import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { listChanges, listIncidents, listServices } from '../api/endpoints.js';
import LoadError from '../components/LoadError.jsx';
import MessageCard from '../components/MessageCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import RefreshError from '../components/RefreshError.jsx';
import Segmented from '../components/Segmented.jsx';
import ServiceDialog from '../components/ServiceDialog.jsx';
import ServiceMap from '../components/ServiceMap.jsx';
import ServiceTable from '../components/ServiceTable.jsx';
import Skeleton from '../components/Skeleton.jsx';
import WelcomeSteps from '../components/WelcomeSteps.jsx';
import { currentIncident } from '../helpers/incidents.js';
import { nextSetupStep } from '../helpers/setupSteps.js';
import { useToast } from '../helpers/toast.js';
import { useLoad } from '../helpers/useLoad.js';

const views = [
  { value: 'map', label: 'Map', icon: 'map' },
  { value: 'list', label: 'List', icon: 'list' },
];

export default function ServicesPage() {
  const navigate = useNavigate();
  const showToast = useToast();
  const page = useLoad(() => Promise.all([listServices(), listChanges(), listIncidents()]));
  const [params, setParams] = useSearchParams();
  const view = params.get('view') ?? 'map';
  const [adding, setAdding] = useState(false);

  const [services, changes, incidents] = page.data ?? [[], [], []];
  const setupStep = nextSetupStep(services, changes.length > 0);

  // Changes arrive newest first, so the first match is the latest one.
  const withFacts = services.map((service) => ({
    ...service,
    lastChangeAt: changes.find((change) => change.service.id === service.id)?.deployedAt,
    incident: currentIncident(incidents, service.id),
  }));

  function added(service) {
    setAdding(false);
    page.reload();
    showToast(`${service.name} added`);
  }

  return (
    <>
      <PageHeader title="Services">
        {services.length > 0 && (
          <Segmented
            label="View"
            options={views}
            value={view}
            onChange={(next) => setParams(next === 'map' ? {} : { view: next }, { replace: true })}
          />
        )}
        <button type="button" className="button button-primary" onClick={() => setAdding(true)}>
          Add service
        </button>
      </PageHeader>

      {page.error && !page.data && <LoadError what="Services" error={page.error} onRetry={page.reload} />}
      {page.error && page.data && <RefreshError error={page.error} onRetry={page.reload} />}
      {!page.error && !page.data && <Skeleton what="services" cards={[6]} />}

      {page.data && services.length === 0 && (
        <MessageCard
          icon="map"
          tone="blue"
          title="No services yet"
          text="Add the things your team runs and say what depends on what. That’s how suspects get ranked."
        >
          <button type="button" className="button button-primary" onClick={() => setAdding(true)}>
            Add service
          </button>
        </MessageCard>
      )}

      {services.length > 0 && (
        <>
          {setupStep && incidents.length === 0 && (
            <WelcomeSteps
              step={setupStep}
              services={services}
              onServiceAdded={page.reload}
              onChangeLogged={() => navigate('/changes')}
            />
          )}
          {view === 'list' ? <ServiceTable services={withFacts} /> : <ServiceMap services={withFacts} />}
        </>
      )}

      {adding && <ServiceDialog onClose={() => setAdding(false)} onSaved={added} />}
    </>
  );
}
