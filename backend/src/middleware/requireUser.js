import { refuse } from '../helpers/errors.js';
import { readUserId } from '../helpers/session.js';
import User from '../models/User.js';

// Loads the signed-in user into req.user, or refuses the request.
// The user is read each time, so a changed role or a deleted account counts at once.
export async function requireUser(req, res, next) {
  const userId = readUserId(req);
  req.user = userId && (await User.findById(userId));
  if (!req.user) refuse(401, 'not_signed_in', 'Please sign in.');
  next();
}
