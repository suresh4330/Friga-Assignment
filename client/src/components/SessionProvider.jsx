import { useEffect, useState } from 'react';
import { getMe, login, logout, register } from '../api/endpoints.js';
import { whenSignedOut } from '../api/request.js';
import { SessionContext } from '../helpers/session.js';
import LoadError from './LoadError.jsx';

// Knows who is signed in. The sign-in cookie itself is out of reach for this code, on purpose:
// the server sets it as httpOnly, and the browser sends it along by itself.
export default function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ended, setEnded] = useState(false); // was signed in, but the server says no longer
  const [signInCount, setSignInCount] = useState(0);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState(null);

  function check() {
    setChecking(true);
    setError(null);
    getMe()
      .then(setUser)
      .catch((failure) => {
        if (failure.code !== 'not_signed_in') setError(failure);
      })
      .finally(() => setChecking(false));
  }

  useEffect(check, []);

  useEffect(() => {
    // Before signing in, a 401 is normal. After it, a 401 means the session has ended.
    whenSignedOut(() => user && setEnded(true));
  }, [user]);

  // All tabs share one cookie, so someone may have signed out, or in as another person, in another tab.
  // Check when this tab comes back into view, or its window gets the focus.
  useEffect(() => {
    if (!user) return undefined;
    function checkAgain() {
      if (document.hidden) return;
      getMe().then(
        (current) => {
          if (current.id !== user.id) window.location.reload();
        },
        () => {}, // a 401 opens the "signed out" box through whenSignedOut, and other errors can wait
      );
    }
    document.addEventListener('visibilitychange', checkAgain);
    window.addEventListener('focus', checkAgain);
    return () => {
      document.removeEventListener('visibilitychange', checkAgain);
      window.removeEventListener('focus', checkAgain);
    };
  }, [user]);

  function welcome(newUser) {
    setUser(newUser);
    setEnded(false);
    setSignInCount((count) => count + 1);
  }

  const session = {
    user,
    ended,
    signInCount,
    signIn: (email, password) => login(email, password).then(welcome),
    signUp: (details) => register(details).then(welcome),
    signOut: () =>
      logout().then(() => {
        setUser(null);
        setEnded(false);
      }),
  };

  if (checking) return null;
  if (error) {
    return (
      <main className="page">
        <div className="lone-card">
          <LoadError what="WhatChanged" error={error} onRetry={check} />
        </div>
      </main>
    );
  }
  return <SessionContext value={session}>{children}</SessionContext>;
}
