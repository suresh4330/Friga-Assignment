import { Link } from 'react-router';
import MessageCard from '../components/MessageCard.jsx';
import { usePageTitle } from '../helpers/usePageTitle.js';

// Used for an unknown address, and by the incident and service pages for an unknown id.
export default function NotFoundPage({
  title = 'This page doesn’t exist',
  text = 'Check the link. Part of it may be missing.',
  backTo = '/incidents',
  backLabel = 'Back to incidents',
}) {
  usePageTitle('Not found');
  return (
    <div className="lone-card">
      <MessageCard icon="investigating" title={title} text={text}>
        <Link className="button" to={backTo}>
          {backLabel}
        </Link>
      </MessageCard>
    </div>
  );
}
