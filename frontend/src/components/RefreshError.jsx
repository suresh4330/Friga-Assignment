import Icon from './Icon.jsx';

// Above a page that has loaded before but couldn't load again. What is already on the page stays there.
export default function RefreshError({ error, onRetry }) {
  return (
    <div className="banner banner-red" role="alert">
      <Icon name="opened" />
      <p>
        <strong>This page may be out of date.</strong> {error.message}
      </p>
      <button type="button" className="button button-small" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
