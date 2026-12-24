// Run with: npm run seed, or npm run seed -- --reset
import mongoose from 'mongoose';
import { connectDatabase } from '../src/database.js';
import { seed } from './seed.js';

try {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
  await connectDatabase(process.env.MONGODB_URI);
  await seed({
    demoDate: process.env.DEMO_DATE,
    reset: process.argv.includes('--reset'),
    print: console.log,
  });
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect(); // or the script would never end
}
