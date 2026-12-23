// Sandbox entrypoint for predicted-stocks-week-01 (program/v1, Node 22, standard library only).
// Validates and copies PREDICTED.json from the repository root (/bot) to /output/PREDICTED.json.
// Live trading runs on your own infrastructure using node/bot.mjs.
// This sandbox runs with no network and env_secrets: false.

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const source = join(BOT_DIR, 'PREDICTED.json');

try {
  const data = JSON.parse(readFileSync(source, 'utf8'));
  if (typeof data?.handle !== 'string' || !data.handle.trim()) {
    throw new Error('Missing handle');
  }
  for (const key of ['order', 'receipt']) {
    if (!data[key] || typeof data[key] !== 'object' || Array.isArray(data[key])) {
      throw new Error(`Missing or invalid ${key}`);
    }
  }
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyFileSync(source, join(OUTPUT_DIR, 'PREDICTED.json'));
} catch (err) {
  console.error(`Cannot validate or copy ${source}: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
