import app from './app.js';
import { connectDatabase } from './database.js';

const port = process.env.PORT || 5001;

function stop(message) {
  console.error(message);
  process.exit(1);
}

for (const name of ['MONGODB_URI', 'JWT_SECRET']) {
  if (!process.env[name]) stop(`${name} is not set. Copy .env.example to .env and fill it in.`);
}

try {
  await connectDatabase(process.env.MONGODB_URI);
} catch (err) {
  stop(`Could not connect to MongoDB: ${err.message}`);
}

// Express 5 also calls this when listening fails, for example if the port is taken.
app.listen(port, (err) => {
  if (err) stop(`Could not listen on port ${port}: ${err.message}`);
  console.log(`Server listening on http://localhost:${port}`);
});
