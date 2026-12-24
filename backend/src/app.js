import cookieParser from 'cookie-parser';
import express from 'express';
import { errorHandler, notFound } from './middleware/errors.js';
import { requireUser } from './middleware/requireUser.js';
import activityRoutes from './routes/activity.js';
import authRoutes from './routes/auth.js';
import changeRoutes from './routes/changes.js';
import incidentRoutes from './routes/incidents.js';
import serviceRoutes from './routes/services.js';
import statsRoutes from './routes/stats.js';
import userRoutes from './routes/users.js';

const app = express();

app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});
app.use('/api/auth', authRoutes);

// Everything below this line needs a signed-in user.
app.use('/api', requireUser);
app.use('/api/users', userRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/changes', changeRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/stats', statsRoutes);

// Keep these two last: routes added below them would never be reached.
app.use(notFound);
app.use(errorHandler);

export default app;
