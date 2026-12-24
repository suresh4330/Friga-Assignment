// The bar shows how many of the possible points this part gave. Both numbers come from the server.
export default function ReasonBar({ points, max }) {
  return (
    <span className="reason-bar">
      <span style={{ width: `${(points / max) * 100}%` }} />
    </span>
  );
}
