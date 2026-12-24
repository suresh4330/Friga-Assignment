// The real server puts a token in an httpOnly cookie. Here the user id goes in sessionStorage instead.
// Each tab has its own, so two tabs can be two different people.
import { newId } from './database.js';
import { checkFields, refuse } from './errors.js';

const KEY = 'whatchanged-mock-user';

export function signedInUser(db) {
  return db.users.find((user) => user.id === sessionStorage.getItem(KEY));
}

function toUser({ id, name, email, role }) {
  return { user: { id, name, email, role } };
}

export function register({ db, body }) {
  const name = (body.name ?? '').trim();
  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';

  checkFields({
    name: !name && 'Add your name.',
    email: !/^\S+@\S+\.\S+$/.test(email) && 'Add an email like name@example.com.',
    password:
      (password.length < 8 && 'Use at least 8 characters.') ||
      (new TextEncoder().encode(password).length > 72 && 'Use a shorter password.'),
  });
  if (db.users.some((user) => user.email === email)) {
    const message = 'There’s already an account with this email.';
    refuse(409, 'email_taken', message, { fields: { email: message } });
  }

  // The password is not saved, because anyone can read what this browser stores. See login().
  const user = { id: newId(), name, email, role: 'engineer' };
  db.users.push(user);
  sessionStorage.setItem(KEY, user.id);
  return { status: 201, data: toUser(user) };
}

export function login({ db, body }) {
  const email = (body.email ?? '').trim().toLowerCase();
  const user = db.users.find((item) => item.email === email);
  // Only the sample people have a password here. Anyone who registered can sign back in with any password.
  const matches = user && (!user.password || user.password === body.password);
  if (!matches) refuse(401, 'wrong_login', 'That email and password don’t match.');
  sessionStorage.setItem(KEY, user.id);
  return { status: 200, data: toUser(user) };
}

export function logout() {
  sessionStorage.removeItem(KEY);
  return { status: 204 };
}

export function getMe({ user }) {
  return { status: 200, data: toUser(user) };
}
