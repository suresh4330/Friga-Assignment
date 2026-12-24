// Keeps the sample data in localStorage, so it survives a reload and is shared by every tab.
// It starts fresh each day, so the dates never look old.
import { emptyDatabase, sampleDatabase } from './sampleData.js';

const KEY = 'whatchanged-mock-data';
const today = () => new Date().toDateString();

export function loadDatabase() {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved?.savedOn === today()) return saved.db;
  return resetDatabase();
}

export function saveDatabase(db) {
  localStorage.setItem(KEY, JSON.stringify({ savedOn: today(), db }));
}

export function resetDatabase({ empty = false } = {}) {
  const db = empty ? emptyDatabase() : sampleDatabase();
  saveDatabase(db);
  return db;
}

export function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
