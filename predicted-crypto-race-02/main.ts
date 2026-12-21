// Offline entrypoint for predicted-crypto-race-02. Preserve the original receipt bytes.

import { mkdirSync, readFileSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function isObject(value: unknown) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

try {
  const bytes = readFileSync(join(BOT_DIR, 'PREDICTED.json'));
  const binding = JSON.parse(bytes.toString('utf8'));
  if (typeof binding?.handle !== 'string' || !binding.handle.trim()
      || !isObject(binding.order) || !isObject(binding.receipt)) {
    throw new Error('Expected a non-empty handle and both order and receipt objects');
  }
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(join(OUTPUT_DIR, 'PREDICTED.json'), bytes);
} catch (err) {
  const message = err instanceof SyntaxError ? 'Invalid JSON' : (err as Error).message;
  writeSync(2, `PREDICTED.json ${message}\n`);
  process.exit(1);
}
