// Sandbox entrypoint for predicted-crypto-race-01 (program/v1, Node 22, standard library only).
// Validate and copy the original receipt bytes offline. No trading credentials are needed.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

try {
  const bytes = readFileSync(join(BOT_DIR, 'PREDICTED.json'));
  const { handle, order, receipt } = JSON.parse(bytes.toString('utf8'));
  if (typeof handle !== 'string' || !handle.trim() ||
      ![order, receipt].every(value => value && typeof value === 'object' && !Array.isArray(value))) {
    throw new Error('Expected a nonempty handle and order and receipt objects');
  }
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(join(OUTPUT_DIR, 'PREDICTED.json'), bytes);
} catch (err) {
  console.error('PREDICTED.json validation or copy failed', err instanceof Error ? err.message : err);
  process.exit(1);
}
