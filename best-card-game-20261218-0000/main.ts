// Package Lantern Duel on Node 22.18+. The game itself is served directly from game/.
import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const limits = {
  game_max_files: 993, game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000, text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
};

function packageDuel() {
  mkdirSync(destination, { recursive: true });
  for (const folder of ['game', 'screenshots']) {
    const source = new URL('./' + folder + '/', import.meta.url);
    cpSync(source, resolve(destination, folder), { recursive: true });
  }
  const frames = readdirSync(resolve(destination, 'screenshots')).sort();
  const required = ['1-cover.jpg', '2-title.jpg', '3-win.jpg', '4-loss.jpg'];
  if (frames.join() !== required.join()) throw Error('Check the four screenshots in ' + destination);
  const bytes = buildDossier(destination, limits);
  if (Buffer.byteLength(bytes) > 1536 * 1024) throw Error('Dossier exceeds 1.5 MiB');
  writeFileSync(resolve(destination, 'dossier.json'), bytes);
}

packageDuel();
