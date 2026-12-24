import { useCallback, useRef, useState } from 'react';
import { useDismiss } from '../helpers/useDismiss.js';
import Icon from './Icon.jsx';

// Copies a short text for the team chat and shows what was copied.
export default function CopySummary({ text }) {
  const [result, setResult] = useState(null); // null, 'copied' or 'blocked'
  const popupRef = useRef(null);
  const close = useCallback(() => setResult(null), []);
  useDismiss(popupRef, result !== null, close);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult('copied');
    } catch {
      setResult('blocked'); // the browser can refuse access to the clipboard
    }
  }

  return (
    <div className="popup-anchor" ref={popupRef}>
      <button type="button" className="button copy-button" onClick={copy}>
        <Icon name="copy" />
        <span>Copy summary</span>
      </button>
      {result && (
        <div className="popup summary-popup" role="status">
          <p className={result === 'copied' ? 'with-icon summary-copied' : 'with-icon'}>
            <Icon name={result === 'copied' ? 'resolved' : 'opened'} />
            {result === 'copied' ? 'Copied for your team chat' : 'Copying is blocked here. Select the text instead.'}
          </p>
          <p className="summary-text">{text}</p>
        </div>
      )}
    </div>
  );
}
