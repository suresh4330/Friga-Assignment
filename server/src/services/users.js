import { IGNORE_CAPITALS } from '../helpers/ignoreCapitals.js';
import { toPerson } from '../helpers/shapes.js';
import User from '../models/User.js';

export async function listUsers() {
  const users = await User.find().select('name').sort({ name: 1, _id: 1 }).collation(IGNORE_CAPITALS);
  return users.map(toPerson);
}
