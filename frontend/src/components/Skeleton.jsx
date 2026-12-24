// Pale shapes that look like the page while it loads. `cards` says how many rows each card has.
export default function Skeleton({ what, cards, withTitle = false }) {
  const numbers = (count) => Array.from({ length: count }, (_, index) => index);
  return (
    <div className="skeleton" role="status">
      <span className="visually-hidden">Loading {what}</span>
      {withTitle && (
        <div className="skeleton-title">
          <span />
          <span />
          <span />
        </div>
      )}
      {cards.map((rows, index) => (
        <div key={index} className="card">
          {numbers(rows).map((row) => (
            <div key={row} className="skeleton-row">
              <span />
              <span />
              <span />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
