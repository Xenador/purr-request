import compression from 'compression';
import cookieParser from 'cookie-parser';
import express, { type Request } from 'express';
import mongoose from 'mongoose';
import { pinoHttp } from 'pino-http';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { logger } from './logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { bootstrapRouter } from './routes/bootstrap.js';
import { eventsRouter } from './routes/events.js';
import { focusRouter } from './routes/focus.js';
import { meRouter } from './routes/me.js';
import { tasksRouter } from './routes/tasks.js';
import { mountWeb, securityHeaders } from './web.js';

export interface AppOptions {
  sseHeartbeatMs?: number;
  /** Serve apps/web/dist (default: in production). */
  serveWeb?: boolean;
}

/** Middleware order per conventions.md §4. */
export function createApp(opts: AppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY);

  app.use(securityHeaders());
  app.use(
    compression({
      // Never compress the SSE stream (it would buffer events).
      filter: (req, res) => !req.path.startsWith('/api/events') && compression.filter(req, res),
    }),
  );
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = (req.headers['x-request-id'] as string | undefined) ?? randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
      // Never log bodies (auth included); keep only method/url/status.
      serializers: {
        req: (req: Request & { raw?: Request }) => ({
          id: req.id,
          method: req.method,
          url: req.url,
        }),
      },
      autoLogging: { ignore: (req) => req.url === '/api/health' },
    }),
  );

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: mongoose.connection.readyState === 1 });
  });
  app.use('/api/auth', authRouter());
  app.use('/api/bootstrap', bootstrapRouter());
  app.use('/api/tasks', tasksRouter());
  app.use('/api/me', meRouter());
  app.use('/api/focus', focusRouter());
  app.use('/api/events', eventsRouter(opts.sseHeartbeatMs));

  // Production: the same server serves the built web app (one origin).
  if (opts.serveWeb ?? config.NODE_ENV === 'production') mountWeb(app);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
