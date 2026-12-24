import Icon from './Icon.jsx';

export default function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="field-error">
      <Icon name="opened" />
      {children}
    </p>
  );
}
