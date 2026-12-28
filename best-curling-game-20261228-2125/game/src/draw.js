// Small canvas primitives shared by the ice, the scoreboard and the menus.
export function gradient(c, x, y, x2, y2, ...stops) {
  const paint = c.createLinearGradient(x, y, x2, y2);
  stops.forEach((s, i) => {
    if (Array.isArray(s)) paint.addColorStop(s[0], s[1]);
    else paint.addColorStop(i / (stops.length - 1), s);
  });
  return paint;
}

export const vertical = (c, y, h, ...colors) => gradient(c, 0, y, 0, y + h, ...colors);

export function box(c, x, y, w, h, r, fill, stroke, width = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
}

export function circle(c, x, y, r, fill, stroke, width = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
}

export function path(c, coords, fill, stroke, width = 1, close = true) {
  c.beginPath();
  c.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  if (close) c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
}

export function line(c, points, color, width = 1) {
  path(c, points, null, color, width, false);
}

export function halo(c, x, y, radius, color) {
  const glow = c.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'transparent');
  circle(c, x, y, radius, glow);
}

// Coordinates refer to the optical center of the capital letters. Preserve
// spacing across machines with different installed sans-serif fonts.
export function label(c, copy, x, y, size, color, opts = {}) {
  const {
    align = 'center', weight = 700, italic = false, tracking = 0, max = 9999,
    scale = 1, bold = 0, shadow = 0,
  } = opts;
  c.save();
  c.font = (italic ? 'italic ' : '') + weight + ' ' + size + 'px Arial, "Liberation Sans", sans-serif';
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const str = String(copy);
  const widths = tracking ? Array.from(str, ch => c.measureText(ch).width) : null;
  const total = widths ? widths.reduce((a, b) => a + b, 0) + (widths.length - 1) * tracking :
    c.measureText(str).width;
  const cap = c.measureText('H').actualBoundingBoxAscent || size * 0.71;
  c.translate(x, y);
  c.scale(Math.min(scale, max / (total || 1)), 1);
  let start = align === 'left' ? 0 : align === 'right' ? -total : -total * 0.5;
  if (shadow) { c.shadowColor = '#020d23ac'; c.shadowOffsetY = shadow; }
  c.fillStyle = c.strokeStyle = color;
  c.lineWidth = bold || 1;
  c.lineJoin = 'round';
  function drawWord(word) {
    if (bold) c.strokeText(word, start, cap / 2);
    c.fillText(word, start, cap / 2);
  }
  if (widths) {
    Array.from(str).forEach((ch, i) => {
      drawWord(ch);
      start += widths[i] + tracking;
    });
  } else drawWord(str);
  c.restore();
}

export function star(c, x, y, r, paint) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.beginPath();
  c.moveTo(0, -1);
  c.quadraticCurveTo(0.10, -0.13, 0.78, 0);
  c.quadraticCurveTo(0.10, 0.13, 0, 1);
  c.quadraticCurveTo(-0.10, 0.13, -0.78, 0);
  c.quadraticCurveTo(-0.10, -0.13, 0, -1);
  c.fillStyle = paint;
  c.fill();
  c.restore();
}

export function surface(w, h, scale, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  paint(c);
  return canvas;
}
