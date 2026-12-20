// Separate random streams keep decoration and audio from steering the Reader.
export function randomStream(seed) {
  let state = (Number(seed) | 0) || 1
  return () => {
    state = Math.imul(state, 1664525) + 1013904223 | 0
    return (state >>> 0) / 4294967296
  }
}
