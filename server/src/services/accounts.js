import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { DUPLICATE_KEY, refuse } from '../helpers/errors.js';
import { parse } from '../helpers/parse.js';
import User from '../models/User.js';

const HASH_ROUNDS = 10;

const NAME = 'Add your name.';
const EMAIL = 'Add an email like name@example.com.';
const SHORT_PASSWORD = 'Use at least 8 characters.';
const LONG_PASSWORD = 'Use a shorter password.';

// bcrypt ignores everything after 72 bytes. One character can be up to 4 bytes.
const fitsInBcrypt = (password) => Buffer.byteLength(password) <= 72;

// A `role` in the body is dropped, because Zod only keeps the fields listed here.
const registerSchema = z.object({
  name: z.string(NAME).trim().min(1, NAME).max(60, NAME),
  email: z.string(EMAIL).trim().toLowerCase().pipe(z.email(EMAIL)),
  password: z.string(SHORT_PASSWORD).min(8, SHORT_PASSWORD).refine(fitsInBcrypt, LONG_PASSWORD),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase(),
  password: z.string().refine(fitsInBcrypt),
});

// Compared against when the email is unknown, so that answer takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('no account has this', HASH_ROUNDS);

// The User shape in docs/api.md. The password hash never leaves the server.
export function toUser({ id, name, email, role }) {
  return { id, name, email, role };
}

export async function register(body) {
  const { name, email, password } = await parse(registerSchema, body);
  const passwordHash = await bcrypt.hash(password, HASH_ROUNDS);

  try {
    return toUser(await User.create({ name, email, passwordHash }));
  } catch (err) {
    // The database decides, so two people can't take one email at the same moment.
    if (err.code !== DUPLICATE_KEY) throw err;
    const message = 'There’s already an account with this email.';
    refuse(409, 'email_taken', message, { fields: { email: message } });
  }
}

export async function login(body) {
  const { success, data } = loginSchema.safeParse(body);
  if (!success) refuseLogin();

  const user = await User.findOne({ email: data.email });
  const matches = await bcrypt.compare(data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) refuseLogin();
  return toUser(user);
}

// Always the same answer, so signing in never shows who has an account.
function refuseLogin() {
  refuse(401, 'wrong_login', 'That email and password don’t match.');
}
