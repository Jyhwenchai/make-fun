const controls = new Set([
  'ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD',
  'ShiftLeft','ShiftRight','Space','Enter','NumpadEnter','KeyE','KeyM','KeyR','KeyP','Escape','KeyH',
]);

function actions(w) {
  if (w.overlay==='restart') return ['cancel','retry'];
  if (w.overlay==='pause') return ['resume','restart'];
  if (w.overlay==='help') return ['back'];
  if (w.screen==='title') return ['start','help'];
  if (w.screen==='finish') return ['again','home'];
  return [];
}

export function bindControls(canvas, current, ui, audio, dispatch) {
  const held=new Set();
  let use=false;
  function focusLost() {
    held.clear();
    use=false;
    const w=current();
    if (!w.overlay && (w.screen==='countdown' || w.screen==='race')) dispatch('pause');
  }
  function press(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || !controls.has(e.code)) return;
    e.preventDefault();
    audio.unlock();
    if(e.repeat) return;
    held.add(e.code);
    const w=current();
    const code=e.code;
    ui.hover='';
    if (code==='KeyM') { ui.muted=audio.toggleMute(); return; }
    if (code==='Escape' || code==='KeyP') {
      if (w.overlay==='restart') dispatch('cancel');
      else if (w.overlay) dispatch('resume');
      else if (w.screen==='race' || w.screen==='countdown') dispatch('pause');
      else if (w.screen==='finish') dispatch('home');
      return;
    }
    if (code==='KeyR' && w.screen!=='title') {
      if(w.overlay!=='restart') dispatch('restart');
      return;
    }
    const menu=actions(w);
    if (menu.length) {
      if (code==='KeyH' && w.screen==='title') dispatch('help');
      if (code==='Space' || code.endsWith('Enter')) dispatch(menu[w.choice]);
      if (code.startsWith('Arrow') || ['KeyW','KeyS','KeyA','KeyD'].includes(code)) {
        w.choice=(w.choice+1)%menu.length;
        audio.cue('move');
      }
    } else if (w.screen==='race' && (code==='KeyE' || code.endsWith('Enter'))) use=true;
  }
  function hit(e) {
    const b=canvas.getBoundingClientRect();
    const x=(e.clientX-b.left)*canvas.width/b.width;
    const y=(e.clientY-b.top)*canvas.height/b.height;
    return ui.buttons.find(button => x>=button.x && x<=button.x+button.width &&
      y>=button.y && y<=button.y+button.h)?.id || '';
  }
  window.addEventListener('keydown',press);
  window.addEventListener('keyup',e=>held.delete(e.code));
  window.addEventListener('blur',focusLost);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) focusLost();});
  canvas.addEventListener('pointermove',e=>{
    const id=hit(e);
    if(ui.hover!==id && id) audio.cue('move');
    ui.hover=id;
    canvas.style.cursor=id?'pointer':'default';
  });
  canvas.addEventListener('pointerleave',()=>{ui.hover='';});
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    audio.unlock();
    const id=hit(e);
    if(id) dispatch(id);
  });

  const down=(...keys)=>keys.some(code=>held.has(code));
  return () => {
    const control={
      gas:down('KeyW','ArrowUp'), brake:down('KeyS','ArrowDown'),
      turn:Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')),
      drift:down('Space','ShiftLeft','ShiftRight'), use,
    };
    use=false;
    return control;
  };
}
