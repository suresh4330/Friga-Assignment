// A suspect's place in the ranking. `look` is "first", "cause" or nothing.
export default function RankBadge({ rank, look = '' }) {
  return (
    <span className={`rank ${look && `rank-${look}`}`}>
      <span className="visually-hidden">Suspect </span>
      {rank}
    </span>
  );
}
