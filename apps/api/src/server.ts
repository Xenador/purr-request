import { createApp } from './app.js';
import { config } from './config.js';
import { connectDb, disconnectDb } from './db/connect.js';
import { logger } from './logger.js';

await connectDb();
const app = createApp();
const server = app.listen(config.PORT, () => {
  logger.info(`purr api listening on :${config.PORT}`);
});
server.keepAliveTimeout = 65_000; // longer than typical proxy idle timeouts
server.headersTimeout = 66_000;

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down');
  server.closeAllConnections(); // SSE connections would otherwise hold the server open
  server.close();
  await disconnectDb();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
