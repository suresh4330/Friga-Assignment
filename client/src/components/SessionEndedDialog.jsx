import { useState } from 'react';
import { useSession } from '../helpers/session.js';
import { useForm } from '../helpers/useForm.js';
import Avatar from './Avatar.jsx';
import Dialog from './Dialog.jsx';
import FormMessage from './FormMessage.jsx';
import PasswordField from './PasswordField.jsx';

// Opens on top of the page, so nothing that was typed is lost.
export default function SessionEndedDialog() {
  const { user, signIn, signOut } = useSession();
  const [signOutError, setSignOutError] = useState(null);
  const form = useForm({ password: '' }, ({ password }) => {
    setSignOutError(null);
    return signIn(user.email, password);
  });

  function switchAccount() {
    setSignOutError(null);
    signOut().catch(setSignOutError);
  }

  return (
    <Dialog small title="You’ve been signed out" text="Your session ended. Sign in to pick up where you left off.">
      <form ref={form.formRef} onSubmit={form.submit} noValidate>
        <div className="dialog-body form">
          <div className="person">
            <Avatar name={user.name} size={32} />
            <div>
              <strong>{user.name}</strong>
              <p className="quiet small">{user.email}</p>
            </div>
          </div>
          <PasswordField autoComplete="current-password" {...form.field('password')} />
        </div>
        <FormMessage>{(signOutError ?? form.failure)?.message}</FormMessage>
        <div className="dialog-foot dialog-foot-split">
          <button type="button" className="link" onClick={switchAccount}>
            Use another account
          </button>
          <button type="submit" className="button button-primary" disabled={form.saving}>
            Sign in
          </button>
        </div>
      </form>
    </Dialog>
  );
}
