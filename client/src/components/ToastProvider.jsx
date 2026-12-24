import { useCallback, useEffect, useState } from 'react';
import { ToastContext } from '../helpers/toast.js';
import Icon from './Icon.jsx';

// A short message at the top of the screen that goes away by itself.
export default function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message) => setToast({ message }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={showToast}>
      {children}
      <div className="toast-area" role="status">
        {toast && (
          <p className="toast">
            <Icon name="resolved" />
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
