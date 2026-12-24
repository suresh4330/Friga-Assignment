import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { listChanges, listIncidents, listServices } from '../api/endpoints.js';
import ChangeRow from '../components/ChangeRow.jsx';
import Icon from '../components/Icon.jsx';
import LoadError from '../components/LoadError.jsx';
import LogChangeDialog from '../components/LogChangeDialog.jsx';
import MessageCard from '../components/MessageCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import RefreshError from '../components/RefreshError.jsx';
import SelectField from '../components/SelectField.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { groupByDay } from '../helpers/time.js';
import { useToast } from '../helpers/toast.js';
import { useLoad } from '../helpers/useLoad.js';

const FIRST_SHOWN = 12;

export default function ChangesPage() {
  const showToast = useToast();
  const [params, setParams] = useSearchParams();
  const serviceId = params.get('service') ?? '';
  const page = useLoad(
    () => Promise.all([listChanges(serviceId), listServices(), listIncidents(), serviceId]),
    [serviceId],
  );
  const [all, setAll] = useState(false);
  const [logging, setLogging] = useState(false);
  const [setupNoteClosed, setSetupNoteClosed] = useState(false);

  // Until the changes for a newly picked service arrive, `page.data` still holds the previous ones.
  const [loadedChanges, services, incidents, loadedFor] = page.data ?? [[], [], []];
  const loaded = loadedFor === serviceId;
  const changes = loaded ? loadedChanges : [];
  const shown = all ? changes : changes.slice(0, FIRST_SHOWN);
  const justSetUp = !serviceId && changes.length === 1 && incidents.length === 0;

  function showService(id) {
    setAll(false);
    setParams(id ? { service: id } : {}, { replace: true });
  }

  return (
    <>
      <PageHeader title="Changes">
        <SelectField
          label="Service"
          hideLabel
          placeholder="All services"
          options={services.map((service) => ({ value: service.id, label: service.name }))}
          value={serviceId}
          onChange={showService}
        />
        <button type="button" className="button button-primary" onClick={() => setLogging(true)}>
          Log a change
        </button>
      </PageHeader>

      {page.error && !loaded && <LoadError what="Changes" error={page.error} onRetry={page.reload} />}
      {page.error && loaded && <RefreshError error={page.error} onRetry={page.reload} />}
      {!page.error && !loaded && <Skeleton what="changes" cards={[5, 4]} />}

      {justSetUp && !setupNoteClosed && (
        <div className="banner banner-green">
          <Icon name="resolved" />
          <p>
            <strong>You’re set up.</strong> When something breaks, open an incident and see what changed just before it.
          </p>
          <button type="button" className="icon-button" aria-label="Hide this message" onClick={() => setSetupNoteClosed(true)}>
            <Icon name="close" />
          </button>
        </div>
      )}

      {loaded && changes.length === 0 && (
        <MessageCard
          icon="deploy"
          tone="blue"
          title={serviceId ? 'No changes to this service yet' : 'No changes yet'}
          text="Log each deploy, config change and migration. They become the suspects when something breaks."
        >
          {serviceId ? (
            <button type="button" className="button" onClick={() => showService('')}>
              Show all services
            </button>
          ) : (
            <button type="button" className="button button-primary" onClick={() => setLogging(true)}>
              Log a change
            </button>
          )}
        </MessageCard>
      )}

      {groupByDay(shown, (change) => change.deployedAt).map((group) => (
        <section key={group.day}>
          <h2 className="list-title">{group.day}</h2>
          <ul className="card">
            {group.items.map((change) => (
              <ChangeRow
                key={change.id}
                change={change}
                caused={incidents.find((incident) => incident.causeChange?.id === change.id)}
                suspectIn={incidents.find(
                  (incident) => incident.status !== 'resolved' && incident.topSuspect?.changeId === change.id,
                )}
              />
            ))}
          </ul>
        </section>
      ))}

      {changes.length > shown.length && (
        <p className="show-older">
          <button type="button" className="button" onClick={() => setAll(true)}>
            Show {changes.length - shown.length} older
          </button>
        </p>
      )}

      {logging && (
        <LogChangeDialog
          serviceId={serviceId}
          onClose={() => setLogging(false)}
          onLogged={() => {
            setLogging(false);
            page.reload();
            showToast('Change logged');
          }}
        />
      )}
    </>
  );
}
