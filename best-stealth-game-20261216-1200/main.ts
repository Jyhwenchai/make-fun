// Package the offline game and its four in-browser captures for make.fun.
import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts'

const project = fileURLToPath(new URL('.', import.meta.url))
const destination = process.env.MAKEFUN_OUTPUT_DIR || '/output'
const limits: DossierCaps = {
  text_max_bytes: 160 * 1024,
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
}

function packageHeist(out: string) {
  mkdirSync(out, { recursive: true })
  for (const folder of ['game', 'screenshots']) {
    cpSync(join(project, folder), join(out, folder), { recursive: true })
  }
  const shots = readdirSync(join(out, 'screenshots')).sort()
  if (shots.length !== 4 || shots[0] !== '1-cover.jpg') {
    throw new Error('Expected the cover and three gameplay captures')
  }
  const dossier = buildDossier(out, limits)
  if (dossier.length > 1536 * 1024) throw new Error('Dossier exceeds 1.5 MiB')
  writeFileSync(join(out, 'dossier.json'), dossier)
}

packageHeist(destination)
