// Small vocabulary for drawing the engraved frames and all the art at any scale.
export let g = document.getElementById('duel').getContext('2d', { alpha:false });
export const tau = Math.PI * 2;
export const serif = '"Times New Roman", Georgia, serif';
export const sans = 'Arial, sans-serif';
export const gold = '#f6ce7a', cream = '#fff2c8', ink = '#060e1c';

export function at(x, y, scale, angle, paint) {
  if (!scale) return;
  g.save();
  g.translate(x,y);
  g.rotate(angle);
  g.scale(scale,scale);
  paint();
  g.restore();
}

export function fade(alpha, paint) {
  g.save();
  g.globalAlpha *= Math.min(1,Math.max(0,alpha));
  paint();
  g.restore();
}

const atlas = new Map();
export function layer(name, w, h, paint, scale = 1) {
  if (atlas.has(name)) return atlas.get(name);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const parent = g;
  g = canvas.getContext('2d');
  g.scale(scale, scale);
  paint();
  g = parent;
  atlas.set(name, canvas);
  return canvas;
}

function stops(gradient, colors) {
  colors.forEach((color,i) => gradient.addColorStop(i/(colors.length-1),color));
  return gradient;
}
export const line = (x1,y1,x2,y2,...colors) => stops(g.createLinearGradient(x1,y1,x2,y2),colors);
export const vert = (top,bottom,...colors) => line(0,top,0,bottom,...colors);
export const sun = (x,y,r,...colors) => stops(g.createRadialGradient(x,y,0,x,y,r),colors);
export const brass = (t,b) => vert(t,b,'#fff5ae','#d88b2d','#ffdf82','#ae601c','#ffeaa0');
export function path(d, fill, stroke, width = 1) {
  const shape = typeof d === 'string' ? new Path2D(d) : d;
  if (fill) {
    g.fillStyle = fill;
    g.fill(shape);
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke(shape);
  }
  return shape;
}

export const poly = (points, fill, stroke, width) => path('M'+points.join(' ')+'Z',fill,stroke,width);
export function rect(x,y,w,h,r,fill,stroke,width) {
  const p = new Path2D();
  p.roundRect(x,y,w,h,r);
  return path(p,fill,stroke,width);
}
export function orb(x,y,r,fill,stroke,width) {
  const p = new Path2D();
  p.arc(x,y,r,0,tau);
  return path(p,fill,stroke,width);
}
export function glow(x,y,r,color) {
  orb(x,y,r,sun(x,y,r,color,color.slice(0,7)+'00'));
}
export function diamond(x,y,w,h,fill,stroke,width) {
  poly([x,y-h,x+w,y,x,y+h,x-w,y],fill,stroke,width);
}
export function shine(x,y,r,color = cream) {
  at(x,y,r/10,0,()=>path('M0 -14 Q1 -1 10 0 Q1 1 0 14 Q-1 1 -10 0 Q-1 -1 0 -14',color));
}
const widths=new Map();
export function text(value,x,y,size,fill=cream,opts={}) {
  g.save();
  g.translate(x,y);
  g.textAlign = opts.align || 'center';
  g.textBaseline = 'middle';
  g.font = (opts.italic?'italic ':'') + (opts.weight || 'bold') + ' ' + size + 'px ' + (opts.font || sans);
  if (opts.track) g.letterSpacing = opts.track + 'px';
  if (opts.max) {
    const key=[g.font,opts.track,value].join('|');
    if(!widths.has(key)) {
      if(widths.size>500) widths.clear();
      widths.set(key,g.measureText(value).width || 1);
    }
    g.scale(Math.min(1,opts.max / widths.get(key)),1);
  }
  if (opts.stroke) {
    g.lineJoin = 'round';
    g.strokeStyle = opts.stroke;
    g.lineWidth = opts.width || 3;
    g.strokeText(value,0,1);
  }
  g.fillStyle = fill;
  g.fillText(value,0,1);
  g.restore();
}
export const display = (value,x,y,size,fill,opts) => text(value,x,y,size,fill,{font:serif,...opts});

export function shadow(blur = 0, y = 0, color = '#000b') {
  g.shadowBlur = blur;
  g.shadowOffsetY = y;
  g.shadowColor = color;
}
export function twin(x, draw) {
  for (const side of [-1,1]) {
    g.save();
    g.translate(x,0);
    g.scale(side,1);
    draw(side);
    g.restore();
  }
}
export const noise = i => Math.abs(Math.sin(i*315.92 + 1.268) * 7930.231) % 1;
