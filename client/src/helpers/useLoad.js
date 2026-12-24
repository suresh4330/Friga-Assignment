import { useEffect, useState } from 'react';
import { useSession } from './session.js';

// Loads data for a page or dialog. `data` is null until it arrives.
// It loads again when something in `dependencies` changes, on reload(), and after signing back in.
export function useLoad(load, dependencies = []) {
  const { signInCount } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let wanted = true; // false once a newer load has started, so an old answer can't replace a new one
    load().then(
      (result) => {
        if (!wanted) return;
        setData(result);
        setError(null);
      },
      (failure) => {
        // When the session has ended, the sign-in box opens and this loads again afterwards.
        if (wanted && failure.code !== 'not_signed_in') setError(failure);
      },
    );
    return () => {
      wanted = false;
    };
  }, [...dependencies, attempt, signInCount]);

  function reload() {
    setError(null);
    setAttempt((count) => count + 1);
  }

  return { data, setData, error, reload };
}
