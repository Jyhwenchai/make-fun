// Alpine Post ships as an offline site and four frames from its flight recorder.
import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts'

const source = fileURLToPath(new URL('.', import.meta.url))
const destination = process.env.MAKEFUN_OUTPUT_DIR || '/output'
const limits: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000
}

function packageFlight() {
  mkdirSync(destination, { recursive: true })
  for (const folder of ['game', 'screenshots']) {
    cpSync(join(source, folder), join(destination, folder), { recursive: true })
  }
  const pictures = readdirSync(join(destination, 'screenshots')).sort()
  if (pictures.length !== 4 || pictures[0] !== '1-cover.jpg') {
    throw new Error('Expected the four Alpine Post frames, starting with 1-cover.jpg')
  }
  const dossier = buildDossier(destination, limits)
  if (Buffer.byteLength(dossier) > 1572864) throw new Error('Dossier exceeds 1.5 MiB')
  writeFileSync(join(destination, 'dossier.json'), dossier)
}

packageFlight()
