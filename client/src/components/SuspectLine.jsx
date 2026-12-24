import RankBadge from './RankBadge.jsx';

// The top suspect of an incident, on one line of the incidents list.
export default function SuspectLine({ suspect }) {
  if (!suspect) return <div className="suspect-line suspect-line-none">No recent changes to check</div>;
  return (
    <div className="suspect-line">
      <RankBadge rank={1} look="first" />
      <div>
        <span className="tag-first">Check first</span>
        <p className="two-lines">{suspect.title}</p>
      </div>
      <strong>
        <span className="visually-hidden">Score </span>
        {suspect.score}
      </strong>
    </div>
  );
}
