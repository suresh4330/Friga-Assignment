import { Router } from 'express';
import { createService, deleteService, editService, getService, listServices } from '../services/services.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json({ services: await listServices() });
});

router.post('/', async (req, res) => {
  res.status(201).json({ service: await createService(req.user, req.body) });
});

router.get('/:id', async (req, res) => {
  res.json({ service: await getService(req.params.id) });
});

router.patch('/:id', async (req, res) => {
  res.json({ service: await editService(req.user, req.params.id, req.body) });
});

router.delete('/:id', async (req, res) => {
  await deleteService(req.user, req.params.id);
  res.status(204).end();
});

export default router;
