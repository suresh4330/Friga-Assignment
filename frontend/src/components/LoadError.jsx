import MessageCard from './MessageCard.jsx';

export default function LoadError({ what, error, onRetry }) {
  return (
    <div role="alert">
      <MessageCard icon="opened" tone="red" title={`${what} didn’t load`} text={error.message}>
        <button type="button" className="button button-primary" onClick={onRetry}>
          Try again
        </button>
      </MessageCard>
    </div>
  );
}
