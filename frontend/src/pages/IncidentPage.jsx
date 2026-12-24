import { useRef, useState } from 'react';
import { useOutletContext, useParams } from 'react-router';
import { getIncident, listServices, listSuspects, startInvestigating } from '../api/endpoints.js';
import AlreadyResolvedDialog from '../components/AlreadyResolvedDialog.jsx';
import CauseBanner from '../components/CauseBanner.jsx';
import HandOverDialog from '../components/HandOverDialog.jsx';
import IncidentHeader from '../components/IncidentHeader.jsx';
import LoadError from '../components/LoadError.jsx';
import LogChangeDialog from '../components/LogChangeDialog.jsx';
import Notes from '../components/Notes.jsx';
import RefreshError from '../components/RefreshError.jsx';
import ResolveDialog from '../components/ResolveDialog.jsx';
import Skeleton from '../components/Skeleton.jsx';
import SuspectMap from '../components/SuspectMap.jsx';
import Suspects from '../components/Suspects.jsx';
import Timeline from '../components/Timeline.jsx';
import { canChangeIncident, canEditService } from '../helpers/permissions.js';
import { useSession } from '../helpers/session.js';
import { incidentSummary } from '../helpers/summary.js';
import { duration, minutesBetween } from '../helpers/time.js';
import { timelineStops } from '../helpers/timelineStops.js';
import { useToast } from '../helpers/toast.js';
import { useLoad } from '../helpers/useLoad.js';
import { useNow } from '../helpers/useNow.js';
import NotFoundPage from './NotFoundPage.jsx';

export default function IncidentPage() {
  const { id } = useParams();
  const { user } = useSession();
  const { refreshCount } = useOutletContext();
  const showToast = useToast();
  const newestIncident = useRef(null);
  const page = useLoad(async () => {
    const [loaded, ...others] = await Promise.all([getIncident(id), listSuspects(id), listServices()]);
    return [keepNewest(loaded), ...others];
  });
  const now = useNow(page.data);

  const [dialog, setDialog] = useState(null); // 'resolve', 'handOver', 'alreadyResolved' or 'logChange'
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  // Every write adds a timeline entry and nothing removes one.
  // So an incident with a shorter timeline is an older reply that arrived late.
  function keepNewest(incoming) {
    const newest = newestIncident.current;
    if (!newest || incoming.timeline.length >= newest.timeline.length) newestIncident.current = incoming;
    return newestIncident.current;
  }

  if (page.error?.status === 404) {
    return (
      <NotFoundPage
        title="This incident doesn’t exist"
        text="Check the link. Incidents are never deleted, so the address may be wrong."
      />
    );
  }
  if (page.error && !page.data) return <LoadError what="This incident" error={page.error} onRetry={page.reload} />;
  if (!page.data) return <Skeleton what="the incident" cards={[2, 2, 3]} withTitle />;

  const [incident, suspects, services] = page.data;
  const brokenService = services.find((service) => service.id === incident.service.id);

  function showIncident(updated) {
    const newest = keepNewest(updated);
    page.setData(([, ...others]) => [newest, ...others]);
  }

  async function investigate() {
    if (busy) return; // no double click
    setBusy(true);
    setActionError('');
    try {
      showIncident(await startInvestigating(id));
      showToast('Investigating. Everyone can see you’re on it.');
    } catch (error) {
      if (error.code === 'already_resolved') showAlreadyResolved();
      else if (error.code !== 'not_signed_in') {
        setActionError(error.message);
        page.reload();
      }
    } finally {
      setBusy(false);
    }
  }

  function resolved(updated) {
    setDialog(null);
    showIncident(updated);
    page.reload(); // brings the ranking that was saved with it
    refreshCount();
    showToast(`Incident resolved in ${duration(minutesBetween(updated.startedAt, updated.resolvedAt))}`);
  }

  function handedOver(updated) {
    setDialog(null);
    showIncident(updated);
    showToast(`${updated.lead.name} is the lead now`);
  }

  // Someone else resolved it first. The box that says so appears once their result has loaded.
  function showAlreadyResolved() {
    setDialog('alreadyResolved');
    page.reload();
    refreshCount();
  }

  return (
    <>
      <IncidentHeader
        incident={incident}
        now={now}
        canChange={canChangeIncident(user, incident)}
        error={actionError}
        summary={incidentSummary(incident, suspects, now, `${window.location.origin}/incidents/${id}`)}
        onInvestigate={investigate}
        onHandOver={() => setDialog('handOver')}
        onResolve={() => setDialog('resolve')}
      />
      {page.error && <RefreshError error={page.error} onRetry={page.reload} />}
      {incident.status === 'resolved' && <CauseBanner incident={incident} />}

      <div className="incident-layout">
        <section className="incident-timeline" aria-label="Timeline">
          <Timeline stops={timelineStops(incident, suspects, now)} />
        </section>
        <div className="incident-main">
          <Suspects
            incident={incident}
            suspects={suspects}
            canLogChange={canEditService(user, brokenService)}
            onLogChange={() => setDialog('logChange')}
          />
        </div>
        <div className="incident-side">
          <SuspectMap incident={incident} suspects={suspects} services={services} />
          <Notes incident={incident} onChanged={showIncident} onAlreadyResolved={showAlreadyResolved} />
        </div>
      </div>

      {dialog === 'resolve' && (
        <ResolveDialog
          incident={incident}
          suspects={suspects}
          onClose={() => setDialog(null)}
          onResolved={resolved}
          onAlreadyResolved={showAlreadyResolved}
          onNotAllowed={page.reload}
        />
      )}
      {dialog === 'handOver' && (
        <HandOverDialog
          incident={incident}
          onClose={() => setDialog(null)}
          onHandedOver={handedOver}
          onAlreadyResolved={showAlreadyResolved}
          onNotAllowed={page.reload}
        />
      )}
      {dialog === 'alreadyResolved' && incident.status === 'resolved' && (
        <AlreadyResolvedDialog incident={incident} onClose={() => setDialog(null)} />
      )}
      {dialog === 'logChange' && (
        <LogChangeDialog
          serviceId={incident.service.id}
          onClose={() => setDialog(null)}
          onLogged={() => {
            setDialog(null);
            page.reload();
            showToast('Change logged');
          }}
        />
      )}
    </>
  );
}
