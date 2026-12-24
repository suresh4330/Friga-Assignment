import Icon from './Icon.jsx';

// A message about the whole form, such as a refusal from the server.
// The wrapper is always there, so screen readers notice when a message appears in it.
export default function FormMessage({ children }) {
  return (
    <div role="alert">
      {children && (
        <p className="form-message">
          <Icon name="opened" />
          {children}
        </p>
      )}
    </div>
  );
}
