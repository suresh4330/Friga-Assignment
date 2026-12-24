import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { resetDatabase } from '../mock/database.js';

// The test browser (jsdom) has no showModal(). This stand-in does the two things the tests need:
// it opens the dialog, and it closes it on Esc the way a real browser does.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !this.isConnected) return;
    const allowed = this.dispatchEvent(new Event('cancel', { cancelable: true }));
    if (allowed) this.dispatchEvent(new Event('close'));
  });
};
window.scrollTo = () => {};

beforeEach(() => {
  sessionStorage.clear();
  resetDatabase();
});
afterEach(cleanup);
