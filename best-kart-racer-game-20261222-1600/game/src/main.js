import { canvas } from './art.js';
import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { race, step } from './world.js';
import { bindControls } from './input.js';
import { render } from './render.js';
import { snapshot } from './shots.js';

const params=new URLSearchParams(location.search);
const seed=Number(params.get('seed') || Date.now()) >>> 0;
const ui={buttons:[],hover:'',muted:false};
const audio=createAudio();
const status=document.querySelector('output');
const shot=snapshot(params.get('shot'),seed);
let world=shot || race(seed,audio.cue);
let accumulator=0;
let last=0;
let lastAnnouncement='';

function dispatch(action) {
  ui.hover='';
  ui.buttons.length=0;
  canvas.style.cursor='default';
  world.choice=0;
  if (['start','again','retry','home'].includes(action)) {
    world=race(seed,audio.cue);
    accumulator=0;
    last=0;
    if (action!=='home') {
      world.screen='countdown';
      audio.cue('beep');
    } else audio.cue('select');
    return;
  }
  audio.cue('select');
  if (action==='restart') world.previous=world.overlay;
  if (action==='cancel') world.overlay=world.previous;
  else if (['pause','restart','help'].includes(action)) world.overlay=action;
  else world.overlay='';
}

function announce() {
  const k=world.cars[0];
  const message=world.overlay || ({
    title:'Dune Dash GP. Press Enter to race or H for controls.',
    countdown:String(Math.ceil(world.countdown)),
    race:'Lap '+k.lap+' of 3, position '+k.rank+' of 8. '+(k.item || ''),
    finish:'Finished in position '+k.rank+'. Press Enter to race again.',
  })[world.screen];
  if (message!==lastAnnouncement) {
    status.textContent=message;
    lastAnnouncement=message;
  }
}

function run() {
  const poll=bindControls(canvas,()=>world,ui,audio,dispatch);
  let drawKey='';
  function frame(timestamp) {
    if (!last) last=timestamp;
    accumulator+=Math.min(.2,(timestamp-last)/1000);
    last=timestamp;
    while (accumulator>=STEP) {
      step(world,poll(),STEP);
      accumulator-=STEP;
    }
    audio.mix(world);
    const key=[world.screen,world.overlay,world.anim,world.choice,ui.muted,ui.hover].join('/');
    if (key!==drawKey) {
      render(world,ui);
      announce();
      drawKey=key;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) {
  render(shot,ui);
  announce();
} else run();
