// Independent streams keep drawing and physics deterministic at different frame rates.
export function randomStream(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function noise(n) {
  const hash = Math.sin(n * 67.345 + 34.5) * 43758.545;
  return hash - Math.floor(hash);
}
