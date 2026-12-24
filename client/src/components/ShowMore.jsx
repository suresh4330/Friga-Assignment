import Icon from './Icon.jsx';

// The last row of a card that isn't showing everything yet.
export default function ShowMore({ onClick, children }) {
  return (
    <button type="button" className="show-more" onClick={onClick}>
      {children}
      <Icon name="down" />
    </button>
  );
}
