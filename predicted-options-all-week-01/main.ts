// Offline sandbox entrypoint for Northstar Options (predicted-options-all-week-01).
// Uses Node 22 standard library only; reads no secrets and performs no network I/O.
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const BIND_FILENAME = 'PREDICTED.json';

function run(): void {
  const botDir = process.env.MAKEFUN_BOT_DIR?.trim() || '/bot';
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR?.trim() || '/output';
  const sourcePath = join(botDir, BIND_FILENAME);
  const destinationPath = join(outputDir, BIND_FILENAME);

  let sourceStat;
  try {
    sourceStat = statSync(sourcePath);
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Missing or unreadable ${BIND_FILENAME} at "${sourcePath}": ${detail}`);
  }

  if (!sourceStat.isFile()) {
    throw new Error(`Expected "${sourcePath}" to be a regular file.`);
  }

  try {
    mkdirSync(outputDir, { recursive: true });
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to create output directory "${outputDir}": ${detail}`);
  }

  if (resolve(sourcePath) !== resolve(destinationPath)) {
    try {
      copyFileSync(sourcePath, destinationPath);
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to copy "${sourcePath}" to "${destinationPath}": ${detail}`);
    }
  }
}

try {
  run();
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
}
