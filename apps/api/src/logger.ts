import { pino } from 'pino';
import { config } from './config.js';

const level = config.LOG_LEVEL ?? (config.NODE_ENV === 'test' ? 'silent' : 'info');

export const logger = pino({
  level,
  // Never log credentials or cookies.
  redact: [
    'req.headers.cookie',
    'req.headers.authorization',
    'res.headers["set-cookie"]',
    'password',
  ],
  ...(config.NODE_ENV === 'development'
    ? { transport: { target: 'pino-pretty', options: { colorize: true, singleLine: true } } }
    : {}),
});
