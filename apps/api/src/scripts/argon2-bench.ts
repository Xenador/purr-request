/** `pnpm --filter @purr/api argon2:bench` — measure verify time on this machine (target 50–100 ms). */
import argon2 from 'argon2';
import { ARGON2_OPTIONS } from '../services/auth.service.js';

const hash = await argon2.hash('benchmark-password', ARGON2_OPTIONS);
const runs = 10;
const times: number[] = [];
for (let i = 0; i < runs; i++) {
  const t = performance.now();
  await argon2.verify(hash, 'benchmark-password');
  times.push(performance.now() - t);
}
times.sort((a, b) => a - b);
console.log(
  `argon2id m=${ARGON2_OPTIONS.memoryCost}KiB t=${ARGON2_OPTIONS.timeCost} p=${ARGON2_OPTIONS.parallelism}: ` +
    `median ${times[runs >> 1]?.toFixed(1)} ms, max ${times[runs - 1]?.toFixed(1)} ms`,
);
