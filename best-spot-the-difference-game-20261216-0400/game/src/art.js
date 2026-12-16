// The engraving tools shared by the three machines. All measures are in plate units.
export const W = 600, H = 560;
export const ink = '#091d30', gold = '#ffc457', ivory = '#fff4bc', mint = '#95ffe1';

export function randomStream(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const rep = (n, draw) => Array.from({length:n}, (_,i) => draw(i)).join('');
export function polar(x, y, radius, degrees) {
  const a = degrees * Math.PI / 180;
  return [x + Math.sin(a)*radius, y - Math.cos(a)*radius];
}
const color = value => value.startsWith('$') ? 'url(#' + value.slice(1) + ')' : value;
const paint = (fill, edge, width=1.5) =>
  `fill="${color(fill)}"` + (edge ? ` stroke="${color(edge)}" stroke-width="${width}"` : '');
export const p = (d, ...style) => `<path d="${d}" ${paint(...style)}/>`;
export const line = (d, edge, width=1.5) => p(d,'none',edge,width);
export const r = (x,y,w,h,rx,...style) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${paint(...style)}/>`;
export const c = (x,y,rad,...style) => `<circle cx="${x}" cy="${y}" r="${rad}" ${paint(...style)}/>`;
export const e = (x,y,rx,ry,...style) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${paint(...style)}/>`;
export const g = (x,y,s,angle=0,sx=1,sy=sx) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${sx} ${sy})">${s}</g>`;
export const op = (alpha,body) => `<g opacity="${alpha}">${body}</g>`;
export const lettering = (x,y,size,str,fill=ivory) => `<text fill="${fill}" x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="900" font-family="Georgia,serif">${str}</text>`;
export function gradient(id, stops, direction='down') {
  const kind = direction==='radial' ? 'radialGradient' : 'linearGradient';
  const axis = direction==='down' ? 'x2="0" y2="1"' : direction==='diagonal' ? 'x2="0.4" y2="1"' : '';
  return `<${kind} id="${id}" ${axis}>` + stops.map((stop,i) => {
    const [tone,a=1] = stop.split('/');
    return `<stop offset="${i/(stops.length-1)}" stop-color="${tone}" stop-opacity="${a}"/>`;
  }).join('')+`</${kind}>`;
}

function materials() {
  return gradient('gold',['#fff7ad','#ffcf5c','#c07028','#f5b646','#91411e'],'diagonal')
    + gradient('pole',['#75301c','#e58b2b','#fff59b','#ec9c32','#8c4018'],'across')
    + gradient('brass',['#ffe791','#ec992d','#b34e18','#6a2821'])
    + gradient('coral',['#ffad68','#ff5346','#ca2249','#771442'],'diagonal')
    + gradient('cream',['#fffbda','#ffe8a0','#d48545'])
    + gradient('turquoise',['#96ffdc','#18d1bd','#057e8e','#064764'],'diagonal')
    + gradient('blue',['#6edfff','#2677c7','#233995','#221e56'])
    + gradient('green',['#97ed85','#14a575','#066563','#052f42'],'diagonal')
    + gradient('enamel',['#225c62','#103046','#061d31'])
    + gradient('purple',['#f4a2ff','#b15dd4','#682780','#3c194c'])
    + gradient('moon',['#fffeed','#fff7bc','#ffcc74'])
    + gradient('light',['#fffcab/.97','#ffbf32/.47','#ff9923/.13','#ff981b/0'],'radial')
    + gradient('shine',['#bdffef/.8','#39ffdf/.28','#18ebe3/0'],'radial')
    + gradient('shade',['#021429/.88','#021429/0'],'radial')
    + `<pattern id="grain" width="5" height="5" patternUnits="userSpaceOnUse">${c(1,1,.65,'#fffce1')+c(3,3,.7,ink)}</pattern>`;
}

// Scope paint servers to this SVG, including when the same scene is used as an album print.
export function illustration(act, variant, seed, prefix, extra='') {
  const content = '<defs>'+materials()+'</defs><g id="print">'+act.draw(variant,randomStream(seed))
    + op(.105,r(0,0,W,H,0,'$grain'))+'</g>';
  const unique = content.replaceAll('id="','id="'+prefix+'-').replaceAll('url(#','url(#'+prefix+'-');
  return `<svg class="picture" viewBox="0 0 ${W} ${H}" role="img" aria-label="${act.name} · Clockwork ${variant?'II':'I'}" stroke-linecap="round" stroke-linejoin="round">${unique}${extra}</svg>`;
}

export function glint(x,y,size,col=ivory) {
  return g(x,y,p('M0 -11Q1 -1 8 0Q1 1 0 11Q-1 1 -8 0Q-1 -1 0 -11',col),0,size/10);
}
export function bulb(x,y,rad=3,col=ivory) {
  return c(x,y,rad*4.6,'$light') + c(x,y,rad,col)+c(x-.24*rad,y-.27*rad,rad*.52,'#fffdee');
}
export function skyDust(rand,n,maxY) {
  return rep(n,i=>{
    const x=rand()*600,y=rand()*maxY,size=rand()*1.4+.45;
    return i%9===0 ? glint(x,y,size*3) : c(x,y,size,i%4===0?mint:ivory);
  });
}
export function moon(x,y,rad) {
  return c(x,y,rad*2.1,'$light')+c(x,y,rad*1.26,'none','#ffe89555',1)
    + c(x,y,rad*1.11,'none','#ffeba19a',1.3)+c(x,y,rad,'$moon',ivory,2)
    + g(x,y,op(.35,c(15,-15,6,'#f7c176')+c(9,-23,2,'#f7c176')+c(18,6,4,'#f7c176')+c(-25,5,6,'#f7c176')),0,rad/40);
}
export function clouds(x,y,scale,col) {
  return g(x,y,p('M-122 0Q-113 -6 -73 -8Q-59 -26 -36 -19C-10 -64 27 -43 36 -26Q65 -30 76 -10Q109 -9 125 0L56 1Q33 8 -8 5L-75 7L-67 2Z',col)
    + e(50,12,38,1.5,col)+e(-62,15,22,1,col),0,scale,scale*.74);
}
export function city(rand,horizon,tone) {
  return rep(19,i=>{
    const y=horizon-rand()*64;
    return g(i*34-9,y,r(-18,0,36,114,2,tone)
      +p(i%3?'M-20 0L-6 -12L15 -12L20 0Z':'M-18 1Q-6 -9 0 -38Q5 -13 19 1Z',tone)
      +op(.7,rep(8,k=>r(-12+(k%3)*10,6+Math.floor(k/3)*13,4,7,1,rand()>.6?ivory:'#50bdc6'))));
  });
}
export const rivet = (x,y,size=3) => c(x,y,size,'$gold',ink,1)+c(x-.25*size,y-.28*size,size*.38,ivory);
export function gear(x,y,rad,teeth=10,metal='$gold',hub=ink) {
  const points = [];
  for(let i=0; i<teeth; i++) {
    for(const [t,k] of [[0,.79],[.21,.79],[.26,1],[.7,1],[.75,.79]]) {
      const point=polar(0,0,rad*k,(i+t)*360/teeth);
      points.push(point.map(a=>a.toFixed(2)).join(','));
    }
  }
  return g(x,y,p('M'+points.join('L')+'Z',metal,ink,1.2)
    +c(0,0,rad*.62,hub,'#8e481f',1)+c(0,0,rad*.49,'none',gold,1));
}
export function leaf(x,y,a,s,tone='$green',edge='#063844') {
  return g(x,y,p('M0 0Q-20 -21 2 -48Q18 -19 0 0',tone,edge,1.2)
    +line('M0 -2Q-3 -22 2 -41M-2 -16L-9 -26M-1 -20L6 -29','#c2f47d88',1.4),a,s);
}
export function flower(x,y,size,tone='$coral',petals=6) {
  return g(x,y,rep(petals,i=>g(0,0,p('M0 0Q-12 -6 -6 -16Q0 -23 6 -16Q11 -7 0 0',tone,'#791e36',1)
    +line('M0 -3L0 -10','#ffdb86',1.4),i*360/petals))+c(0,0,6,'$brass',ink,1)+c(-1,-1,3,ivory),0,size/19);
}
export function bush(x,y,scale,tone='$green') {
  return g(x,y,rep(7,i=>leaf(0,0,i*24-72,.73+.48*Math.sin(i*.52),i%2?tone:'$turquoise')),0,scale);
}
export function chain(x,y,length) {
  return line(`M${x} ${y}v${length}`,ink,4)+line(`M${x} ${y}v${length}`,gold,1.5)
    +rep(Math.floor(length/9),i=>e(x,y+5+i*9,2.3,4.6,'none','#ffc65b',1.2));
}
export function stringLights(x,y,dx,dy,bend,n) {
  return line(`M${x} ${y}q${dx/2} ${dy/2+bend} ${dx} ${dy}`,ink,3)+rep(n,i=>{
    const t=(i+.5)/n,px=x+t*dx,py=y+t*dy+2*t*(1-t)*bend;
    return r(px-2.5,py,5,5,1,ink)+bulb(px,py+7,3.8,[ivory,'#ff7865',mint][i%3]);
  });
}
