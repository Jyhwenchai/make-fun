import { TIERS } from './config.js'

const storageKey = 'drowned-index.progress.1'

export function readLog() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (Number.isInteger(saved?.unlocked) && TIERS[saved.unlocked] && Array.isArray(saved.best)) {
      return {
        unlocked:saved.unlocked,
        best:saved.best.map(b => b && Number.isFinite(b.time) && ['A','B','S'].includes(b.rank) ? b : null),
        lang:saved.lang===1 ? 1 : 0,
        muted:!!saved.muted
      }
    }
  } catch { /* Private windows may not expose storage. */ }
  return { unlocked:0, best:[], lang:0, muted:false }
}

export function writeLog({ unlocked, best, lang, muted }) {
  try { localStorage.setItem(storageKey, JSON.stringify({ unlocked, best, lang, muted })) }
  catch { /* Unlocks still work in memory for the rest of this session. */ }
}

export function recordEscape(g) {
  const { time, rank } = g.run.result
  const index = g.run.difficulty
  g.newTier = index === g.unlocked && index + 1 < TIERS.length
  if (g.newTier) g.unlocked++
  const old = g.best[index]
  if (!old || time < old.time) g.best[index] = { time, rank }
  writeLog(g)
}
