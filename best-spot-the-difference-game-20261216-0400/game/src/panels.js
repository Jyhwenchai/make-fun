import {illustration, W, H, g, c, p, line, rep, glint, polar, mint, ink, ivory, gold} from './art.js';

export function marker({id,x,y},fresh=false) {
  return `<g class="mark${fresh?' fresh':''}" data-mark="${id}" transform="translate(${x} ${y})">
    <g class="seal">
      ${c(0,0,34,'none','#28132999',12)}
      ${c(0,0,34,'none','#ffe300',9)}
      ${c(0,0,34,'none','#ffffdc',3.5)}
      ${g(24,24,c(0,0,10.5,'#ffe42f',ivory,2)+line('M-5 0L-1 4L6 -4',ink,3.5))}
    </g>
    ${fresh?rep(9,i=>{const [dx,dy]=polar(0,0,51,i*40);return g(dx,dy,glint(0,0,10,i%2?'#fff':gold))}):''}
  </g>`;
}

function lens(side) {
  return `<defs><clipPath id="lens${side}">${c(0,0,38,'white')}</clipPath></defs>
    <g class="lens" visibility="hidden">
      <g clip-path="url(#lens${side})"><use href="#plate${side}-print"/></g>
      ${c(0,0,39,'#b8ffe509',ink,5)+c(0,0,39,'none','#fff1b9',2.5)}
      ${line('M28 28L44 44',ink,12)+line('M29 29L43 43',gold,7)}
      ${line('M-28 -9Q-25 -22 -13 -27','#ffffefb0',4)}
      ${line('M-6 0H6M0 -6V6',ink,3)+line('M-6 0H6M0 -6V6',ivory,1.5)}
    </g>`;
}

export function plates(act,seed,found,preview=false) {
  const marks = act.differences.filter(d=>found.has(d.id)).map(d=>marker(d)).join('');
  return [0,1].map(side=>`<article class="plate" data-side="${side}">
    <div class="nameplate"><span>CLOCKWORK ${side?'II':'I'}</span></div>
    <div class="glass">
      ${illustration(act,!!side,seed,'plate'+side)}
      <svg class="effects" viewBox="0 0 600 560" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
        <g class="spots"></g><g class="marks">${marks}</g>
        ${preview?'':lens(side)}
        <g class="floaters"></g>
      </svg>
    </div>
    ${rep(4,i=>`<i class="screw corner${i}"></i>`)}
  </article>`).join('');
}

function hintGlow({x,y}) {
  return `<g class="spot" transform="translate(${x} ${y})">
    ${c(0,0,87,'#75ffef19','#56ffe738',18)}
    ${c(0,0,89,'none',mint,4)}
    <circle r="98" fill="none" stroke="#e1fff4" stroke-width="3" stroke-dasharray="5 13"/>
    ${rep(8,i=>glint(...polar(0,0,90,i*45),10,'#effff9'))}
  </g>`;
}

export class Panels {
  constructor(container,hunt,seed,mark) {
    container.innerHTML = plates(hunt.act,seed,hunt.found);
    this.nodes = [...container.querySelectorAll('.plate')];
    this.cursor = {side:0,x:300,y:280};
    this.nodes.forEach((plate,side)=>{
      const svg = plate.querySelector('.picture');
      const locate = event=>{
        const box = svg.getBoundingClientRect();
        return {side,x:(event.clientX-box.left)*W/box.width,y:(event.clientY-box.top)*H/box.height};
      };
      svg.addEventListener('pointermove',e=>{
        if(e.pointerType!=='touch') this.look(locate(e));
      });
      svg.addEventListener('pointerleave',()=>this.hide());
      svg.addEventListener('click',e=>mark(locate(e)));
    });
  }

  hide() {
    this.nodes.forEach(n=>n.querySelector('.lens').setAttribute('visibility','hidden'));
  }
  look({side,x,y}) {
    this.hide();
    this.cursor = {side,x,y};
    const lens = this.nodes[side].querySelector('.lens');
    lens.setAttribute('visibility','visible');
    lens.setAttribute('transform',`translate(${x} ${y})`);
    lens.querySelector('use').setAttribute('transform',`scale(1.38) translate(${-x} ${-y})`);
  }
  move(dx,dy,swap=false) {
    const {side,x,y} = this.cursor;
    this.look({side:swap ? 1-side : side,
      x:Math.min(W-6,Math.max(6,x+dx)), y:Math.min(H-6,Math.max(6,y+dy))});
  }
  showHint(spot) {
    this.nodes.forEach((n,i)=>{
      n.querySelector('.spots').innerHTML = spot?.side===i ? hintGlow(spot) : '';
    });
  }
  find(d) {
    this.hide();
    this.nodes.forEach(n=>{
      const layer=n.querySelector('.marks');
      layer.insertAdjacentHTML('beforeend',marker(d,true));
      const seal=layer.lastElementChild;
      setTimeout(()=>{seal.outerHTML=marker(d)},760);
    });
  }
  repeat(d) {
    this.hide();
    this.nodes.forEach(n=>{
      const mark=n.querySelector(`[data-mark="${d.id}"] .seal`);
      mark.animate([{scale:1},{scale:1.18},{scale:1}],{duration:340});
    });
  }
  miss({side,x,y},still=false) {
    this.hide();
    const plate=this.nodes[side], layer=plate.querySelector('.floaters');
    const floater = `<g class="miss" transform="translate(${x} ${y})">
      ${c(0,0,30,'#380d21b3','#ff394f',5)}
      ${line('M-12 -12L12 12M-12 12L12 -12',ivory,11)}
      ${line('M-12 -12L12 12M-12 12L12 -12','#ff2645',7)}
      <text x="${Math.min(W-46-x,Math.max(46-x,0))}" y="${y<77?68:-40}"
        fill="#ff5266" stroke="#330c19" stroke-width="7" paint-order="stroke"
        text-anchor="middle" font-size="40" font-weight="900">-5s</text>
    </g>`;
    layer.insertAdjacentHTML('beforeend',floater);
    const icon = layer.lastElementChild;
    if (!still) {
      plate.animate([0,-5,4,-2,1,0].map(dx=>({translate:dx+'px 0'})),{duration:250});
      setTimeout(()=>icon.remove(),920);
    }
  }
}
