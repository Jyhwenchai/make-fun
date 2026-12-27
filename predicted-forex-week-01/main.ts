// Northstar Forex sandbox entrypoint (Node 22+ stdlib only, offline).
// Copies PREDICTED.json from MAKEFUN_BOT_DIR (default /bot) to
// MAKEFUN_OUTPUT_DIR (default /output) without reading any secrets.
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ARTIFACT_NAME = 'PREDICTED.json';

function copyBindingFile(): void {
  const sourceDir = resolve(process.env.MAKEFUN_BOT_DIR?.trim() || '/bot');
  const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR?.trim() || '/output');
  const sourcePath = join(sourceDir, ARTIFACT_NAME);
  const targetPath = join(outputDir, ARTIFACT_NAME);

  let stats;
  try {
    stats = statSync(sourcePath);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Missing or unreadable ${ARTIFACT_NAME} at ${sourcePath}: ${detail}. ` +
      'Bind the agent once and commit PREDICTED.json at the repository root.',
    );
  }

  if (!stats.isFile()) {
    throw new Error(`Expected ${sourcePath} to be a regular file, not a directory or special file.`);
  }

  mkdirSync(outputDir, { recursive: true });
  if (sourcePath !== targetPath) {
    copyFileSync(sourcePath, targetPath);
  }

  console.log(`Copied ${sourcePath} -> ${targetPath}`);
}

try {
  copyBindingFile();
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Northstar Forex sandbox entrypoint failed: ${message}`);
  process.exitCode = 1;
}
