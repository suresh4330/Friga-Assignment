import { getStats } from '../api/endpoints.js';
import CauseRanks from '../components/CauseRanks.jsx';
import FixTimeChart from '../components/FixTimeChart.jsx';
import LoadError from '../components/LoadError.jsx';
import MessageCard from '../components/MessageCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import RefreshError from '../components/RefreshError.jsx';
import SeverityBadge from '../components/SeverityBadge.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { duration } from '../helpers/time.js';
import { useLoad } from '../helpers/useLoad.js';

export default function DashboardPage() {
  const page = useLoad(getStats);
  const stats = page.data;

  return (
    <>
      <PageHeader title="Dashboard">
        {stats && (
          <p className="quiet">
            Last 30 days, {stats.resolvedCount} resolved {stats.resolvedCount === 1 ? 'incident' : 'incidents'}
          </p>
        )}
      </PageHeader>

      {page.error && !stats && <LoadError what="The dashboard" error={page.error} onRetry={page.reload} />}
      {page.error && stats && <RefreshError error={page.error} onRetry={page.reload} />}
      {!page.error && !stats && <Skeleton what="the dashboard" cards={[6]} />}

      {stats?.resolvedCount === 0 && (
        <MessageCard title="Nothing to show yet" text="These numbers appear once you’ve resolved an incident." />
      )}

      {stats?.resolvedCount > 0 && (
        <div className="dashboard">
          <section className="card">
            <h2>Average time to fix</h2>
            <p className="figure">{duration(stats.averageMinutesToFix)}</p>
            <FixTimeChart incidents={stats.incidents} average={stats.averageMinutesToFix} />
            <ul className="legend">
              {[1, 2, 3].map((severity) => (
                <li key={severity}>
                  <SeverityBadge severity={severity} /> {averageFor(stats.incidents, severity)}
                </li>
              ))}
              <li className="quiet">average by severity</li>
            </ul>
          </section>

          <section className="card">
            <h2>Top suspect was the real cause</h2>
            <p className="figure">
              {stats.topSuspectHits} <small>of {stats.resolvedCount}</small>
            </p>
            <CauseRanks incidents={stats.incidents} />
            <ul className="legend">
              <li>
                <span className="cause-rank cause-rank-small cause-rank-top">1</span> Top suspect
              </li>
              <li>
                <span className="cause-rank cause-rank-small">2</span> Lower suspect
              </li>
              <li>
                <span className="cause-rank cause-rank-small cause-rank-none">?</span> Unranked change
              </li>
              <li>
                <span className="cause-rank cause-rank-small cause-rank-none">No</span> Not a change
              </li>
            </ul>
          </section>
        </div>
      )}
    </>
  );
}

function averageFor(incidents, severity) {
  const minutes = incidents.filter((incident) => incident.severity === severity).map((incident) => incident.minutesToFix);
  if (minutes.length === 0) return 'None';
  return duration(Math.round(minutes.reduce((sum, value) => sum + value, 0) / minutes.length));
}
