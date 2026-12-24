import { Router } from 'express';
import { listUsers } from '../services/users.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json({ users: await listUsers() });
});

export default router;
