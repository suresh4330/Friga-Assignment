import { Router } from 'express';
import { endSession, startSession } from '../helpers/session.js';
import { requireUser } from '../middleware/requireUser.js';
import { signInLimit } from '../middleware/signInLimit.js';
import { login, register, toUser } from '../services/accounts.js';

const router = Router();

router.post('/register', async (req, res) => {
  const user = await register(req.body);
  startSession(res, user.id);
  res.status(201).json({ user });
});

router.post('/login', signInLimit, async (req, res) => {
  const user = await login(req.body);
  startSession(res, user.id);
  res.json({ user });
});

router.post('/logout', (req, res) => {
  endSession(res);
  res.status(204).end();
});

router.get('/me', requireUser, (req, res) => {
  res.json({ user: toUser(req.user) });
});

export default router;
