import { useState } from 'react';
import { deleteService } from '../api/endpoints.js';
import Dialog from './Dialog.jsx';
import FormMessage from './FormMessage.jsx';
import Icon from './Icon.jsx';

// Asks first. If the server says the service is still needed, the same box lists why.
export default function DeleteServiceDialog({ service, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);

  async function confirm() {
    setDeleting(true);
    try {
      await deleteService(service.id);
      onDeleted();
    } catch (failure) {
      if (failure.code !== 'not_signed_in') setError(failure);
      setDeleting(false);
    }
  }

  if (error?.reasons) {
    return (
      <Dialog small title={error.message} onClose={onClose}>
        <ul className="dialog-body delete-reasons">
          {error.reasons.map((reason) => (
            <li key={reason}>
              <span className="tile tone-grey">
                <Icon name="lock" />
              </span>
              {reason}
            </li>
          ))}
        </ul>
        <div className="dialog-foot">
          <button type="button" className="button button-primary" onClick={onClose}>
            OK
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog small title={`Delete ${service.name}?`} text="This can’t be undone." onClose={onClose} busy={deleting}>
      <FormMessage>{error?.message}</FormMessage>
      <div className="dialog-foot">
        <button type="button" className="button" disabled={deleting} onClick={onClose}>
          Keep it
        </button>
        <button type="button" className="button button-danger" disabled={deleting} onClick={confirm}>
          {deleting ? 'Deleting…' : 'Delete service'}
        </button>
      </div>
    </Dialog>
  );
}
