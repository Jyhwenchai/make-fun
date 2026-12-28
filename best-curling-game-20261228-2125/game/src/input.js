import { WIDTH, HEIGHT, RED, clamp } from './config.js';
import { buttonAt, enabled, isPlaying } from './controls.js';
import { DRAW_ANGLE } from './physics.js';
import { nextEnd, playShot, startMatch, updateAim } from './match.js';

export function bindInput(canvas, g, audio) {
  const ui = { hover: null, pressed: null, focus: null };
  let drag = null;
  let pointer = null;
  let space = false;
  let holding = false;
  let cursor = null;

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX-rect.left) * WIDTH / rect.width,
      y: (event.clientY-rect.top) * HEIGHT / rect.height,
    };
  }

  function refresh() {
    if (ui.focus && !enabled(g).includes(ui.focus)) ui.focus = null;
    ui.hover = cursor ? buttonAt(g, cursor) : null;
    canvas.style.cursor = ui.hover ? 'pointer' : g.dragging ? 'grabbing' :
      !g.paused && g.phase === 'aim' ? 'grab' :
      !g.paused && g.phase === 'moving' && g.team === RED ? 'pointer' : 'default';
  }

  function release() {
    space = holding = g.sweepHeld = g.dragging = false;
    pointer = drag = ui.pressed = ui.focus = null;
    refresh();
  }

  function cancel() {
    if (drag && g.phase === 'aim') {
      updateAim(g, drag.initial.angle, drag.initial.power, g.aim.turn);
    }
    release();
  }

  function sweep() {
    g.sweepHeld = !g.paused && g.team === RED && (holding || space);
  }

  function changeTurn(sign) {
    if (g.phase === 'aim' && !g.paused) {
      const a = g.aim;
      // Mirror the draw compensation while preserving the player's target.
      updateAim(g, a.angle + DRAW_ANGLE*(sign - a.turn), a.power, sign);
    }
  }

  function activate(name) {
    if (!name) return;
    if (name === 'mute' || name === 'startSound') {
      g.muted = !g.muted;
      audio.mute(g.muted);
    } else if (name === 'start' || name === 'replay' || name === 'restart') {
      release();
      startMatch(g);
    } else if (name === 'next') {
      release();
      nextEnd(g);
    } else if ((name === 'pause' || name === 'resume') && isPlaying(g)) {
      cancel();
      g.paused = !g.paused;
    } else if (name === 'left' || name === 'right') {
      changeTurn(name === 'left' ? -1 : 1);
    }
    audio.play('click');
    refresh();
  }

  function aimAt(p) {
    const dx = p.x - drag.x, dy = p.y - drag.y;
    const length = Math.hypot(dx,dy);
    if (length < 8) {
      if (g.dragging) updateAim(g, drag.initial.angle, drag.initial.power, g.aim.turn);
      g.dragging = false;
      return;
    }
    g.dragging = true;
    // A pull back near the hack has less room than a forward drag.
    const direction = dx < 0 ? -1 : 1;
    const range = clamp(direction < 0 ? drag.x * 0.94 : (WIDTH-drag.x) * 0.94, 112, 325);
    const angle = Math.atan2(direction * dy, Math.abs(dx)) * 0.52;
    updateAim(g, DRAW_ANGLE*g.aim.turn + angle, length / range, g.aim.turn);
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return;
    event.preventDefault();
    audio.unlock(g.muted);
    canvas.focus({ preventScroll: true });
    cursor = point(event);
    ui.focus = null;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    ui.pressed = buttonAt(g, cursor);
    if (ui.pressed === 'sweep' || (!ui.pressed && !g.paused && g.phase === 'moving' && g.team === RED)) {
      holding = true;
      if (g.showcase) {
        g.showcase = false;
        g.shot.sweep = null;
      }
      sweep();
    } else if (!ui.pressed && g.phase === 'aim' && !g.paused) {
      drag = { ...cursor, initial: g.aim };
    }
    refresh();
  });

  canvas.addEventListener('pointermove', event => {
    cursor = point(event);
    if (event.pointerId === pointer && drag && g.phase === 'aim') aimAt(cursor);
    refresh();
  });

  canvas.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return;
    cursor = point(event);
    const button = buttonAt(g, cursor);
    if (drag && g.phase === 'aim' && !g.paused) {
      aimAt(cursor);
      if (g.dragging) {
        playShot(g);
        sweep();
      }
    } else if (button && button === ui.pressed && button !== 'sweep') {
      activate(button);
    }
    if (holding) {
      holding = false;
      sweep();
    }
    drag = pointer = ui.pressed = null;
    if (event.pointerType !== 'mouse') cursor = null;
    refresh();
  });

  canvas.addEventListener('pointerleave', () => { cursor = null; refresh(); });
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId === pointer) cancel();
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('blur', cancel);
  window.addEventListener('blur', cancel);

  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target !== canvas && event.target !== window && event.target !== document.body) return;
    const k = event.key.toLowerCase();
    if (k === 'tab') {
      const names = enabled(g);
      const i = names.indexOf(ui.focus);
      const next = event.shiftKey ? (i < 0 ? names.length : i) - 1 : i + 1;
      ui.focus = names[next] ?? null;
      // At either edge let the browser move focus outside the canvas.
      if (ui.focus) {
        event.preventDefault();
        canvas.focus({ preventScroll: true });
      }
      return;
    }
    const stepKeys = ['w', 's', 'arrowup', 'arrowdown'];
    if (!['a','d','arrowleft','arrowright','p','r','m','escape',' ','enter', ...stepKeys].includes(k)) return;
    event.preventDefault();
    if (event.repeat && !stepKeys.includes(k)) return;
    audio.unlock(g.muted);
    if (k === 'm') activate('mute');
    else if (k === 'r') activate('restart');
    else if (k === 'escape' && drag) cancel();
    else if (k === 'p' || k === 'escape') activate('pause');
    else if (k === 'enter') {
      if (ui.focus === 'left' || ui.focus === 'right') ui.focus = null;
      if (ui.focus) activate(ui.focus);
      else if (g.paused) activate('resume');
      else if (g.phase === 'start') activate('start');
      else if (g.phase === 'end') activate('next');
      else if (g.phase === 'match') activate('replay');
      else if (!drag && g.phase === 'aim') { playShot(g); sweep(); }
    } else if (!g.paused) {
      if (k === ' ') {
        space = true;
        if (g.showcase) { g.showcase = false; g.shot.sweep = null; }
        sweep();
      } else if (g.phase === 'aim') {
        if (k === 'a' || k === 'arrowleft') activate('left');
        else if (k === 'd' || k === 'arrowright') activate('right');
        else {
          const fine = event.shiftKey ? 0.25 : 1;
          const angle = g.aim.angle + (k === 'w' ? -1 : k === 's' ? 1 : 0) * 0.014 * fine;
          const change = (k === 'arrowup' ? 1 : k === 'arrowdown' ? -1 : 0) * 0.01 * fine;
          updateAim(g, angle, clamp(g.aim.power + change, 0.04, 1));
        }
      }
    }
    refresh();
  });
  window.addEventListener('keyup', event => {
    if (event.key === ' ') {
      space = false;
      sweep();
    }
  });
  return { ui, release, refresh };
}
