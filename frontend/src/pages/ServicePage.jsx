import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { getService, listActivity, listIncidents, listServices } from '../api/endpoints.js';
import Avatar from '../components/Avatar.jsx';
import DeleteServiceDialog from '../components/DeleteServiceDialog.jsx';
import DependencyMap from '../components/DependencyMap.jsx';
import Icon from '../components/Icon.jsx';
import LoadError from '../components/LoadError.jsx';
import LogChangeDialog from '../components/LogChangeDialog.jsx';
import RefreshError from '../components/RefreshError.jsx';
import ServiceActivity from '../components/ServiceActivity.jsx';
import ServiceDialog from '../components/ServiceDialog.jsx';
import SeverityBadge from '../components/SeverityBadge.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { currentIncident } from '../helpers/incidents.js';
import { canEditService } from '../helpers/permissions.js';
import { useSession } from '../helpers/session.js';
import { duration, minutesBetween } from '../helpers/time.js';
import { useToast } from '../helpers/toast.js';
import { useLoad } from '../helpers/useLoad.js';
import { useNow } from '../helpers/useNow.js';
import { usePageTitle } from '../helpers/usePageTitle.js';
import NotFoundPage from './NotFoundPage.jsx';

export default function ServicePage() {
  const { id } = useParams();
  const { user } = useSession();
  const navigate = useNavigate();
  const showToast = useToast();
  const now = useNow();
  const page = useLoad(() => Promise.all([getService(id), listServices(), listActivity(id), listIncidents()]));
  const [dialog, setDialog] = useState(null); // 'log', 'edit' or 'delete'
  usePageTitle(page.data?.[0].name);

  if (page.error?.status === 404) {
    return (
      <NotFoundPage
        title="This service doesn’t exist"
        text="Check the link. It may have been deleted."
        backTo="/services"
        backLabel="Back to services"
      />
    );
  }
  if (page.error && !page.data) return <LoadError what="This service" error={page.error} onRetry={page.reload} />;
  if (!page.data) return <Skeleton what="the service" cards={[6]} withTitle />;

  const [service, services, activity, incidents] = page.data;
  const canEdit = canEditService(user, service);
  const incident = currentIncident(incidents, id);
  const lockReason = canEdit ? undefined : 'why-locked';

  function saved(message) {
    setDialog(null);
    page.reload();
    showToast(message);
  }

  return (
    <>
      <header className="page-header">
        <div>
          <p className="crumbs">
            <Link to="/services">Services</Link> <span aria-hidden="true">/</span> {service.name}
          </p>
          <h1>{service.name}</h1>
          {service.description && <p className="quiet">{service.description}</p>}
        </div>
        <div>
          <div className="page-actions">
            <button type="button" className="button" disabled={!canEdit} aria-describedby={lockReason} onClick={() => setDialog('log')}>
              {!canEdit && <Icon name="lock" />}
              Log a change
            </button>
            <button type="button" className="button" disabled={!canEdit} aria-describedby={lockReason} onClick={() => setDialog('edit')}>
              <Icon name={canEdit ? 'pencil' : 'lock'} />
              Edit
            </button>
            <button type="button" className="button" disabled={!canEdit} aria-describedby={lockReason} onClick={() => setDialog('delete')}>
              <Icon name={canEdit ? 'trash' : 'lock'} />
              Delete
            </button>
          </div>
          {!canEdit && (
            <p id="why-locked" className="why-locked">
              Only its owners or an admin can change {service.name}
            </p>
          )}
        </div>
      </header>

      {page.error && <RefreshError error={page.error} onRetry={page.reload} />}

      {incident && (
        <Link className="banner banner-red" to={`/incidents/${incident.id}`}>
          <SeverityBadge severity={incident.severity} />
          <strong>{incident.title}</strong>
          <span>Running {duration(minutesBetween(incident.startedAt, now))}</span>
          <span className="with-icon banner-link">
            See the suspects
            <Icon name="right" />
          </span>
        </Link>
      )}

      <div className="with-side">
        <ServiceActivity service={service} activity={activity} />
        <div className="side-sections">
          <DependencyMap service={service} services={services} incidents={incidents} />
          <section>
            <h2 className="section-title">Owners</h2>
            <ul className="card owners">
              {service.owners.map((owner) => (
                <li key={owner.id} className="person">
                  <Avatar name={owner.name} size={32} />
                  <strong>
                    {owner.name}
                    {owner.id === user.id && ' (you)'}
                  </strong>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {dialog === 'log' && (
        <LogChangeDialog serviceId={service.id} onClose={() => setDialog(null)} onLogged={() => saved('Change logged')} />
      )}
      {dialog === 'edit' && (
        <ServiceDialog service={service} onClose={() => setDialog(null)} onSaved={(updated) => saved(`${updated.name} saved`)} />
      )}
      {dialog === 'delete' && (
        <DeleteServiceDialog
          service={service}
          onClose={() => setDialog(null)}
          onDeleted={() => {
            showToast(`${service.name} deleted`);
            navigate('/services');
          }}
        />
      )}
    </>
  );
}
