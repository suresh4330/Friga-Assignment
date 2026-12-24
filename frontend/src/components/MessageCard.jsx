import Icon from './Icon.jsx';

// The card for empty lists, errors and "not found". Buttons go in as children.
export default function MessageCard({ icon, tone = 'grey', title, text, children }) {
  return (
    <div className="card message-card">
      {icon && (
        <span className={`message-icon tone-${tone}`}>
          <Icon name={icon} />
        </span>
      )}
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {children && <div className="message-actions">{children}</div>}
    </div>
  );
}
