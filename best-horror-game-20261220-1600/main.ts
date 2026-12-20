// The Drowned Index · Author 8gpVnLydrFdh6boVx7Q9xWD4ubXB54hsuJZAqf2MJt5n
// Run locally with MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  buildDossier, DossierError, GAME_PATH_MAX_BYTES, htmlFacts, INDEX_HTML,
  readGameTree, resolveGamePath, sourceImports, type DossierCaps, type GameTree
} from './vendor/makefun-game.ts'

const root = import.meta.dirname
const game = join(root, 'game')
const screenshots = join(root, 'screenshots')
const limits = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: GAME_PATH_MAX_BYTES
} satisfies DossierCaps

// Check the same relative paths the static page will use offline.
function checkArchive(tree: GameTree, problems: string[]) {
  const paths = new Set(tree.files.map(file => file.path))
  function checkReference(from: string, ref: string) {
    const target = resolveGamePath(ref, from)
    if (!target || !paths.has(target)) {
      problems.push(`game/${from} cannot load ${ref}`)
    }
  }

  if (!paths.has(INDEX_HTML)) {
    problems.push(`game/${INDEX_HTML} is missing`)
  } else {
    const html = readFileSync(join(game, INDEX_HTML), 'utf8')
    const { scripts } = htmlFacts(html)
    for (const script of scripts) {
      if (script.src) checkReference(INDEX_HTML, script.src)
    }
  }

  for (const file of tree.files) {
    if (file.cls !== 'source' || !file.path.endsWith('.js')) continue
    const source = readFileSync(join(game, file.path), 'utf8')
    for (const ref of sourceImports(source)) checkReference(file.path, ref)
  }

  // loadArt constructs these URLs at runtime, outside the module graph.
  for (const atlas of ['archive', 'escape', 'characters', 'walls', 'furniture']) {
    checkReference(INDEX_HTML, `./art/${atlas}.png`)
  }
}

type Capture = { name: string, query: string }

function captureOrder(problems: string[]) {
  const manifest: Capture[] = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'))
  const expected = manifest.map(capture => capture.name)
  const names = readdirSync(screenshots, { withFileTypes: true })
    .filter(entry => entry.isFile() && !entry.name.startsWith('.'))
    .map(entry => entry.name)
    .sort()

  // Report all missing or oversized captures together, before copying any.
  const { max, max_bytes } = limits.screenshots
  if (names.length > max) problems.push(`Found ${names.length} screenshots, maximum ${max}`)
  for (const { name, query } of manifest) {
    if (!names.includes(name)) problems.push(`Missing screenshots/${name} for ${query}`)
  }
  for (const name of names) {
    if (!expected.includes(name)) problems.push(`Unexpected screenshot ${name}`)
    const { size } = statSync(join(screenshots, name))
    if (size > max_bytes) {
      problems.push(`screenshots/${name} is ${size} bytes, maximum ${max_bytes}`)
    }
  }

  // buildDossier uses filename order, including for its choice of cover.
  if (expected.some((name, index) => index > 0 && name <= expected[index - 1])) {
    problems.push('Capture names in shots.json must be unique and in filename order')
  }
  if (new URLSearchParams(manifest[0]?.query).get('shot') !== 'cover') {
    problems.push('The first capture in shots.json must be the cover')
  }
  return names
}

function packageArchive(output: string) {
  const tree = readGameTree(game, limits)
  const problems: string[] = []
  checkArchive(tree, problems)
  const captures = captureOrder(problems)
  if (problems.length) throw new Error(problems.join('\n'))

  const gameOut = join(output, 'game')
  const shotsOut = join(output, 'screenshots')
  mkdirSync(gameOut, { recursive: true })
  for (const dir of tree.directories) {
    mkdirSync(join(gameOut, dir), { recursive: true })
  }
  for (const { path } of tree.files) {
    copyFileSync(join(game, path), join(gameOut, path))
  }

  mkdirSync(shotsOut, { recursive: true })
  for (const name of captures) {
    copyFileSync(join(screenshots, name), join(shotsOut, name))
  }

  const bytes = buildDossier(output, limits)
  writeFileSync(join(output, 'dossier.json'), bytes)
  const gameSize = `${tree.files.length} game files (${tree.totalBytes} bytes)`
  console.log(`The Drowned Index · ${gameSize}, ${captures.length} captures, ${bytes.length} dossier bytes`)
}

try {
  packageArchive(resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output'))
} catch (error) {
  const detail = error instanceof Error ? error.message : String(error)
  const limit = error instanceof DossierError && error.limit ? ` (${error.limit})` : ''
  console.error(`The Drowned Index packaging failed${limit}\n${detail}`)
  process.exitCode = 1
}
