import dns from 'node:dns';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from '../config.js';
import { logger } from '../logger.js';

let stopEmbedded: (() => Promise<void>) | undefined;

export const DEFAULT_DB_NAME = 'purr';
const PUBLIC_DNS = ['1.1.1.1', '8.8.8.8'];

/** True when the URI names no database (`…mongodb.net/?…` or no path at all). */
export function uriHasNoDbName(uri: string): boolean {
  const afterHosts = uri.replace(/^mongodb(\+srv)?:\/\/[^/]*/, '');
  const db = afterHosts.replace(/^\//, '').split('?')[0] ?? '';
  return db === '';
}

/** `mongodb+srv://` needs a DNS SRV lookup; some local resolvers (VPNs, DNS proxies) refuse it. */
const isSrvLookupError = (err: unknown) =>
  /querySrv|querytxt/i.test(String((err as { message?: string })?.message ?? '')) ||
  ['ECONNREFUSED', 'ESERVFAIL', 'ETIMEOUT'].includes(String((err as { code?: string })?.code));

/**
 * Connect to MongoDB. With no MONGODB_URI outside production, start an embedded
 * MongoDB (mongodb-memory-server) that persists to apps/api/.data/mongo so
 * local dev works without Docker. Its binary is downloaded on first run.
 */
export async function connectDb(uri = config.MONGODB_URI): Promise<void> {
  let target = uri;
  if (!target) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const here = path.dirname(fileURLToPath(import.meta.url));
    const dbPath = path.resolve(here, '../../.data/mongo');
    mkdirSync(dbPath, { recursive: true });
    const server = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger', port: 27_018 },
    });
    stopEmbedded = async () => {
      await server.stop({ doCleanup: false });
    };
    target = server.getUri('purr');
    logger.info({ dbPath }, 'using embedded MongoDB (dev)');
  }
  // A URI without a database name would silently use "test"; default to "purr".
  const opts = {
    serverSelectionTimeoutMS: 10_000,
    ...(uriHasNoDbName(target) ? { dbName: DEFAULT_DB_NAME } : {}),
  };
  try {
    await mongoose.connect(target, opts);
  } catch (err) {
    if (!target.startsWith('mongodb+srv://') || !isSrvLookupError(err)) throw err;
    logger.warn({ servers: dns.getServers() }, 'SRV lookup failed; retrying with public DNS');
    dns.setServers(PUBLIC_DNS);
    await mongoose.connect(target, opts);
  }
}

export async function disconnectDb(): Promise<void> {
  if (stopEmbedded) {
    // The embedded mongod is killed on stop (Windows): flush first or the last
    // ~100 ms of writes (e.g. everything the seed script just did) are lost.
    await mongoose.connection.db
      ?.admin()
      .command({ fsync: 1 })
      .catch(() => undefined);
  }
  await mongoose.disconnect();
  await stopEmbedded?.();
}
