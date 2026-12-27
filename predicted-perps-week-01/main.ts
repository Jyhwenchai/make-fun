// Sandbox entrypoint for predicted-perps-week-01 (Node 22, stdlib only).
// The sandbox runs offline with no secrets; its only job is to copy the
// bind receipt PREDICTED.json from the repository root (/bot) to
// /output/PREDICTED.json, byte for byte. The live bot in node/bot.mjs runs
// outside the sandbox on the entrant's own machine.

import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const botDir: string = process.env.MAKEFUN_BOT_DIR || '/bot';
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR || '/output';

try {
  mkdirSync(outputDir, { recursive: true });
  copyFileSync(join(botDir, 'PREDICTED.json'), join(outputDir, 'PREDICTED.json'));
} catch (err) {
  console.error(`PREDICTED.json could not be copied from ${botDir} to ${outputDir}: ${(err as Error).message}`);
  process.exitCode = 1;
}
