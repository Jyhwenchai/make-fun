import { fanPose, containsCard, inspectPose, intentPose } from './layout.js';

export function attachControls(canvas,app,action,wake) {
  function pointAt(e) {
    const r=canvas.getBoundingClientRect();
    return { x:(e.clientX-r.left)*1280/r.width, y:(e.clientY-r.top)*800/r.height };
  }
  function inspect(e) {
    const p=pointAt(e);
    const zone=app.zones.findLast(z=>Math.abs(p.x-z.x)<=z.w/2 && Math.abs(p.y-z.y)<=z.h/2);
    app.hot=zone?.id;
    const enabled=app.scene==='battle' && !app.stack.length && app.phase==='human';
    const index=enabled && !zone ? cardUnderPointer(app,p) : -1;
    if(app.hover!==index) app.hoverStart=app.now;
    app.hover=index;
    app.intentHover=enabled && app.b.intent && containsCard(p,intentPose);
    canvas.style.cursor=zone || index>=0?'pointer':app.intentHover?'help':'default';
  }
  canvas.addEventListener('pointermove',inspect);
  canvas.addEventListener('pointerleave',()=>{
    app.hot=null;
    app.hover=-1;
    app.intentHover=false;
  });
  canvas.addEventListener('click',e=>{
    wake();
    inspect(e);
    if(app.hot) action(app.hot);
    else if(app.hover!==-1) action('card',app.hover);
  });
  window.addEventListener('keydown',e=>{
    if (e.altKey||e.ctrlKey||e.metaKey||e.repeat) return;
    const key=e.key.toLowerCase();
    const command=keyCommand(app,key);
    if(command) {
      e.preventDefault();
      wake();
      action(...command);
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && app.scene==='battle' && !app.stack.length) action('pause');
  });
}

function cardUnderPointer(app,p) {
  const n=app.b.players[0].hand.length;
  if(app.hover>=0 && p.y<528 && containsCard(p,inspectPose(fanPose(app.hover,n)))) return app.hover;
  for(let i=n-1;i>=0;i--) {
    if (containsCard(p,fanPose(i,n))) return i;
  }
  return -1;
}

function keyCommand(app,key) {
  const dialog=app.stack.at(-1);
  if(key==='m') return ['sound'];
  if(key==='h') return [dialog==='help'?'close':'help'];
  if(dialog) {
    if(key==='escape' || key==='p' && dialog==='pause') return ['close'];
    if(dialog==='help') {
      if(key==='arrowright') return ['more'];
      if(key==='arrowleft') return ['prev'];
    }
    if(dialog==='pause' && key==='r') return ['ask'];
    if(key==='enter') return [dialog==='restart'?'restart':dialog==='leave'?'home':'close'];
    return;
  }
  if(app.scene==='title') {
    if(key==='enter'||key===' ') return ['start'];
    if(key==='arrowright'||key==='arrowleft') return ['tier'+Math.max(0,Math.min(2,app.level+(key==='arrowright'?1:-1)))];
  } else if(app.scene==='battle') {
    if(key==='escape' && app.discard) return ['cancel'];
    if(key==='escape'||key==='p') return ['pause'];
    if(key==='r') return ['ask'];
    if(key===' ') return ['pass'];
    if(/^[1-7]$/.test(key)) return ['card',Number(key)-1];
  } else {
    if(key==='enter'||key==='r'||key===' ') return ['restart'];
    if(key==='escape') return ['home'];
    if(key==='arrowright'&&app.scene==='win'&&app.level<2) return ['next'];
  }
}
