import { useEffect, useId, useRef } from 'react';
import Icon from './Icon.jsx';

// The one dialog every box in the app uses. The browser's own <dialog> does the hard parts:
// showModal() keeps Tab inside, closes on Esc and blocks the page behind it.
// Without `onClose` the dialog can't be dismissed. While `busy`, its request is on the way, so it can't be either.
export default function Dialog({ title, text, small = false, busy = false, onClose, children }) {
  const dialogRef = useRef(null);
  const openedFrom = useRef(null);
  const titleId = useId();
  const canClose = onClose && !busy;

  useEffect(() => {
    openedFrom.current ??= document.activeElement;
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('form input, form select')?.focus();

    // Give focus back to the button that opened the dialog. If that button is gone or locked by now,
    // use the page title, so people on a keyboard don't start again from the top.
    return () => {
      openedFrom.current.focus();
      const title = document.querySelector('h1');
      if (document.activeElement === openedFrom.current || !title) return;
      title.tabIndex = -1;
      title.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={small ? 'dialog dialog-small' : 'dialog'}
      aria-labelledby={titleId}
      onCancel={(event) => !canClose && event.preventDefault()}
      // Browsers close it anyway when Esc is pressed twice. Then it opens again.
      onClose={() => (canClose ? onClose() : dialogRef.current.showModal())}
    >
      <div className="dialog-head">
        <div>
          <h2 id={titleId}>{title}</h2>
          {text && <p className="quiet">{text}</p>}
        </div>
        {onClose && (
          <button type="button" className="icon-button" aria-label="Close" disabled={busy} onClick={onClose}>
            <Icon name="close" />
          </button>
        )}
      </div>
      {children}
    </dialog>
  );
}
