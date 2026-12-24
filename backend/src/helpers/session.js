// Everything about the sign-in cookie. It holds a signed token with only the user's id in it.
import jwt from 'jsonwebtoken';

const COOKIE = 'whatchanged_session';
const SEVEN_DAYS = 7 * 24 * 60 * 60; // in seconds

function cookieOptions() {
  return { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' };
}

export function startSession(res, userId) {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: SEVEN_DAYS });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: SEVEN_DAYS * 1000 });
}

export function endSession(res) {
  res.clearCookie(COOKIE, cookieOptions());
}

// Returns null when the cookie is missing, changed or expired.
export function readUserId(req) {
  try {
    return jwt.verify(req.cookies[COOKIE], process.env.JWT_SECRET, { algorithms: ['HS256'] }).userId;
  } catch {
    return null;
  }
}
