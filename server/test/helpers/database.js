import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { connectDatabase } from '../../src/database.js';

process.env.JWT_SECRET = 'a-secret-only-for-tests';

// Call this at the top of a test file that needs a database. It is empty before each test.
export function useTestDatabase() {
  let server;

  // If npm install didn't download MongoDB, the first run does, so allow it a few minutes.
  beforeAll(async () => {
    server = await MongoMemoryServer.create();
    await connectDatabase(server.getUri());
  }, 180_000);

  beforeEach(async () => {
    // Empty the collections but keep them, because dropping them would drop their indexes.
    const collections = Object.values(mongoose.connection.collections);
    await Promise.all(collections.map((collection) => collection.deleteMany()));
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await server?.stop();
  });
}
