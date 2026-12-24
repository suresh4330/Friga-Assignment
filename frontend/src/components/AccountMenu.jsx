import { useCallback, useRef, useState } from 'react';
import { useSession } from '../helpers/session.js';
import { useToast } from '../helpers/toast.js';
import { useDismiss } from '../helpers/useDismiss.js';
import Avatar from './Avatar.jsx';
import Icon from './Icon.jsx';

export default function AccountMenu() {
  const { user, signOut } = useSession();
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(menuRef, open, close);

  return (
    <div className="popup-anchor" ref={menuRef}>
      <button type="button" className="account-button" aria-label="Your account" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Avatar name={user.name} size={32} />
      </button>
      {open && (
        <div className="popup account-menu">
          <div className="account-details">
            <strong>{user.name}</strong>
            <p className="quiet small">{user.email}</p>
            {user.role === 'admin' && <p className="quiet small">Admin</p>}
          </div>
          <button type="button" onClick={() => signOut().catch((error) => showToast(error.message))}>
            <Icon name="signOut" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
