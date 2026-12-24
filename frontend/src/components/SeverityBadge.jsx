// Says "Sev 1", never just "1", so it can't be mistaken for a suspect's rank.
export default function SeverityBadge({ severity }) {
  return <span className={`severity severity-${severity}`}>Sev {severity}</span>;
}
