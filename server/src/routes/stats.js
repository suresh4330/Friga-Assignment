import { Router } from 'express';
import { getStats } from '../services/stats.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json(await getStats());
});

export default router;
