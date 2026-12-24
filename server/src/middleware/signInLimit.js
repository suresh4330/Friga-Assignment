import { rateLimit } from 'express-rate-limit';
import { refuse } from '../helpers/errors.js';

// Slows down password guessing. The counts are kept in memory, one for each address.
export const signInLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true, // only failed tries count
  handler: () => refuse(429, 'too_many_attempts', 'Too many tries. Wait 15 minutes, then try again.'),
});
