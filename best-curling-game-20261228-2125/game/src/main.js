import { STEP, TEAM } from './config.js';
import { createGame, currentNumber, tick } from './match.js';
import { installHooks, setScene } from './scenes.js';
import { createAudio } from './audio.js';
import { bindInput } from './input.js';
import { createRenderer } from './render.js';
import { selftest } from './selftest.js';

const canvas = document.getElementById('ice');
const status = document.getElementById('announce');
const game = createGame();
const audio = createAudio();
const input = bindInput(canvas, game, audio);
const render = createRenderer(canvas);
let accumulator = 0;
let lastFrame = null;
let previous = '';

function present() {
  const key = [game.phase, game.paused, game.end, game.thrown, game.muted].join('-');
  if (key !== previous) {
    previous = key;
    input.refresh();
    const scores = 'Red ' + game.score.red + ', yellow ' + game.score.yellow + '.';
    const messages = {
      start: 'Alpine Curling. Press Enter to start.',
      aim: 'End ' + game.end + '. ' + scores + ' Your turn. Stone ' + currentNumber(game) + ' of 4.',
      ai: 'Yellow is aiming.',
      moving: TEAM[game.team].name + ' stone in motion.',
      settled: game.reason || 'Stone stopped.',
      end: 'End complete. ' + scores + ' Press Enter for the next end.',
      match: 'Match complete. ' + scores + ' Press Enter to play again.',
    };
    const description = game.paused ? 'Paused. Press P to resume.' : messages[game.phase];
    status.textContent = description;
    canvas.setAttribute('aria-label', description);
  }
  audio.update(game);
  render(game, input.ui);
}

function resetClock() {
  accumulator = 0;
  lastFrame = null;
}

function frame(timestamp) {
  const dt = lastFrame === null ? 0 : Math.max(0, Math.min(0.25, (timestamp-lastFrame)/1000));
  lastFrame = timestamp;
  if (!game.paused) {
    accumulator += dt * (game.showcase ? 0.18 : 1);
    while (accumulator >= STEP) {
      tick(game, audio.play);
      accumulator -= STEP;
    }
  }
  present();
  requestAnimationFrame(frame);
}

setScene(game, 'start');
installHooks(game, () => {
  input.release();
  resetClock();
  present();
});
window.__curling.selftest = selftest;
document.addEventListener('visibilitychange', resetClock);
present();
requestAnimationFrame(frame);
