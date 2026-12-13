// Node 22, no build step. The page and the ranked output share a single scoring pass.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRadar, dataScript, parseSnapshot, validateBoard } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const shotNames = ['1-board.png', '2-detail.png', '3-filtered.png'];

function arg(name: string, fallback: string): string {
  const flag = '--' + name;
  const index = process.argv.indexOf(flag);
  if (index >= 0 && process.argv[index + 1]) return process.argv[index + 1]!;
  return process.argv.find(a => a.startsWith(flag + '='))?.slice(flag.length + 1) ?? fallback;
}

function copyFolder(folder: string, out: string) {
  const source = join(root, folder);
  const files = readdirSync(source, { withFileTypes: true })
    .filter(f => f.isFile() && !f.name.startsWith('.')).map(f => f.name).sort();
  if (folder === 'screenshots' && files.join('/') !== shotNames.join('/')) {
    throw new Error(`Expected screenshots/ to contain ${shotNames.join(', ')}`);
  }
  mkdirSync(join(out, folder), { recursive: true });
  for (const file of files) copyFileSync(join(source, file), join(out, folder, file));
}

const input = arg('input', '/input');
const file = input.endsWith('.json') ? input : join(input, 'snapshot.json');
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
if (!existsSync(file)) {
  process.stderr.write(`token radar: no snapshot at ${file}. Pass --input <snapshot.json|directory>\n`);
  process.exit(2);
}
const snapshot = parseSnapshot(readFileSync(file, 'utf8'));
const { board, radar } = buildRadar(snapshot);
validateBoard(board, snapshot);

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), JSON.stringify({ rows: board }) + '\n');
writeFileSync(join(out, 'data.js'), dataScript(radar));
copyFolder('dashboard', out);
copyFolder('screenshots', out);

// Build last, after all the source and image bytes are in their final locations.
const dossier = buildDossier(out, {
  text_max_bytes: 65_536,
  screenshots: { max: 3, max_bytes: 524_288 },
  dashboard: { max_files: 400, max_bytes: 4_194_304 },
});
writeFileSync(join(out, 'dossier.json'), dossier);
const covered = board.filter(row => row.watchlist).length;
console.log(`Token Launch Radar ${radar.model_version} · ${radar.as_of} · ${radar.snapshot_size} protocols`);
console.log(`${board.length} board rows · watchlist ${covered}/${radar.watchlist_size} · ${radar.early_size} early · ${radar.total_comps} live comps · ${radar.live_size} shown separately`);
console.log(`Wrote board.json, data.js, dashboard/, screenshots/ and dossier.json to ${out}`);
