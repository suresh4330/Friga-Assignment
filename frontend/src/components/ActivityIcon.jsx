import Icon from './Icon.jsx';

// Blue for what changed, red for what broke, green for what was fixed.
const tones = {
  deploy: 'blue',
  config: 'blue',
  migration: 'blue',
  opened: 'red',
  resolved: 'green',
};

export default function ActivityIcon({ kind }) {
  return (
    <span className={`tile tone-${tones[kind] ?? 'grey'}`}>
      <Icon name={kind} />
    </span>
  );
}
