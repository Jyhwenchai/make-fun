import { WIDTH, HEIGHT } from './config.js';
import { drawStart } from './title.js';
import { drawRink } from './rink.js';
import { drawPlay } from './playfield.js';
import { drawHUD } from './hud.js';
import { drawPause, drawSummary } from './overlays.js';

export function createRenderer(canvas) {
  const c = canvas.getContext('2d', { alpha: false });
  function resize() {
    const scale = Math.min(2, Math.max(1, window.devicePixelRatio * canvas.clientWidth / WIDTH));
    canvas.width = Math.round(WIDTH*scale);
    canvas.height = Math.round(HEIGHT*scale);
    c.setTransform(canvas.width/WIDTH, 0, 0, canvas.height/HEIGHT, 0, 0);
    c.imageSmoothingQuality = 'high';
  }
  resize();
  window.addEventListener('resize', resize);
  return (g, ui) => {
    if (g.phase === 'start') {
      drawStart(c, g, ui);
      return;
    }
    drawRink(c, g.time);
    drawPlay(c, g);
    drawHUD(c, g, ui);
    if (g.paused) drawPause(c, g, ui);
    else if (g.phase === 'end' || g.phase === 'match') drawSummary(c, g, ui);
  };
}
