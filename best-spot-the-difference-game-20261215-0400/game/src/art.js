 // Shared drawing tools. Each painting owns its paint servers, including thumbnails.
export const repeat = (n, draw) => Array.from({length: n}, (_, i) => draw(i)).join('')
export function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export const g = (transform, content, attrs = '') =>
  `<g transform="${transform}" ${attrs}>${content}</g>`
export const at = (x, y, content, scale = 1, angle = 0) =>
  g(`translate(${x} ${y}) rotate(${angle}) scale(${scale})`, content)
const style = (fill, stroke, w) =>
  `fill="${fill}"` + (stroke ? ` stroke="${stroke}" stroke-width="${w}"` : '')
export const p = (d, fill, stroke, w = 2) => `<path d="${d}" ${style(fill, stroke, w)}/>`
export const line = (d, stroke, w = 2) => p(d, 'none', stroke, w)
export const oval = (x, y, rx, ry, ...args) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${style(args[0], args[1], args[2] ?? 2)}/>`
export const dot = (x, y, r, ...args) => oval(x, y, r, r, ...args)
export const box = (x, y, width, height, r, fill, stroke, w = 2) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${r}" ${style(fill, stroke, w)}/>`
export const ref = name => `url(#@${name})`
export function grad(id, colors, kind = 'vertical') {
  const tag = kind === 'radial' ? 'radialGradient' : 'linearGradient'
  const dir = kind === 'vertical' ? 'x2="0" y2="1"' : ''
  return `<${tag} id="@${id}" ${dir}>` + colors.map((color, i) => {
    const [value, alpha = 1] = color.split('/')
    return `<stop offset="${i / (colors.length - 1)}" stop-color="${value}" stop-opacity="${alpha}"/>`
  }).join('') + `</${tag}>`
}

export const glint = (x, y, s, color = '#fffbd7') =>
  at(x, y, p('M0 -12Q1 -1 8 0Q1 1 0 12Q-1 1 -8 0Q-1 -1 0 -12Z', color), s)

export function painting(scene, variant, prefix, seed) {
  // A fresh stream per painting keeps every fleck in the same place on both sides.
  const rand = random(seed)
  const paper = `<pattern id="@paper" patternUnits="userSpaceOnUse" width="67" height="53">` +
    repeat(85, i => oval(67 * rand(), 53 * rand(), 0.3 + rand() * 1.8, .6,
      i % 2 ? '#fff7d3' : '#2e194d')) + '</pattern>'
  const art = scene.paint(id => variant === true || variant === id, rand)
  return (`<defs>${paper}</defs><g stroke-linejoin="round" stroke-linecap="round">${art}</g>` +
    `<g opacity=".12">${box(0, 0, 600, 600, 0, ref('paper'))}</g>`).replaceAll('@', prefix + '-')
}
