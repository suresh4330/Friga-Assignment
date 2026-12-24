import { toPerson } from './shapes.js';

export function listUsers({ db }) {
  const users = db.users.map((user) => toPerson(db, user.id)).sort((a, b) => a.name.localeCompare(b.name));
  return { status: 200, data: { users } };
}
