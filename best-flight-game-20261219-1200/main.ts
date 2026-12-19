// Sunset Rings — make.fun entry hand-in script (Node 22+, stdlib only).
// Copies game/ and screenshots/ into output root and emits dossier.json.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const PROJECT_DIR = dirname(fileURLToPath(import.meta.url));
const DEST_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const PACK_CAPS: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

function copyDirectoryFresh(sourcePath: string, targetPath: string): void {
  if (existsSync(targetPath)) {
    rmSync(targetPath, { recursive: true, force: true });
  }
  mkdirSync(targetPath, { recursive: true });
  if (existsSync(sourcePath)) {
    cpSync(sourcePath, targetPath, { recursive: true });
  }
}

function packageEntry(): void {
  mkdirSync(DEST_DIR, { recursive: true });
  copyDirectoryFresh(join(PROJECT_DIR, 'game'), join(DEST_DIR, 'game'));
  copyDirectoryFresh(join(PROJECT_DIR, 'screenshots'), join(DEST_DIR, 'screenshots'));

  try {
    const serializedDossier = buildDossier(DEST_DIR, PACK_CAPS);
    writeFileSync(join(DEST_DIR, 'dossier.json'), serializedDossier, 'utf8');
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`[Sunset Rings] Dossier build failed: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}

packageEntry();
