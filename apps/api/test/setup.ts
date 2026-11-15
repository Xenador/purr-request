import mongoose from 'mongoose';
import { afterAll, beforeAll, inject } from 'vitest';

// Cheap hashing in tests; production params are tuned separately.
process.env.ARGON2_MEMORY_KIB ??= '1024';
process.env.ARGON2_TIME_COST ??= '1';

beforeAll(async () => {
  const uri = inject('mongoUri');
  const dbName = `t_${Math.random().toString(36).slice(2, 10)}`;
  await mongoose.connect(uri, { dbName });
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
