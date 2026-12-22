// Small drawing vocabulary shared by the scenery, vehicles and instruments.
export const canvas = document.getElementById('game');
export let c = canvas.getContext('2d', { alpha:false });
c.lineJoin = 'round';
c.lineCap = 'round';
export const INK = '#1c1234';
export const WHITE = '#fffbed';
export const YELLOW = '#ffdc25';
export const TAU = Math.PI * 2;

function paint(fill, border, thickness) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (border) { c.lineWidth = thickness; c.strokeStyle = border; c.stroke(); }
}

export function poly(points, fill, border, thickness = 2) {
  c.beginPath();
  for (let i=0; i<points.length; i+=2) c.lineTo(points[i], points[i+1]);
  c.closePath();
  paint(fill, border, thickness);
}

export function line(points, color, width = 2) {
  c.beginPath();
  for (let i=0; i<points.length; i+=2) c.lineTo(points[i], points[i+1]);
  paint(null, color, width);
}

const outlines = new Map();
export function path(d, color, outline, width = 2) {
  let p=d;
  if (typeof d === 'string') {
    if (!outlines.has(d)) outlines.set(d,new Path2D(d));
    p=outlines.get(d);
  }
  if (color) { c.fillStyle = color; c.fill(p); }
  if (outline) { c.lineWidth = width; c.strokeStyle = outline; c.stroke(p); }
}

export function oval(x,y,rx,ry,color,stroke,width=2,angle=0) {
  c.beginPath();
  c.ellipse(x,y,rx,ry,angle,0,TAU);
  paint(color,stroke,width);
}

export function box(x,y,w,h,r,col,border,width = 2) {
  c.beginPath();
  c.roundRect(x,y,w,h,r);
  paint(col,border,width);
}

export function rect(x,y,w,h,col) {
  c.fillStyle = col;
  c.fillRect(x,y,w,h);
}

function stops(gradient, colors) {
  colors.forEach((s,i) => {
    if (Array.isArray(s)) gradient.addColorStop(s[0],s[1]);
    else gradient.addColorStop(i/(colors.length-1),s);
  });
  return gradient;
}

export const linear = (x,y,X,Y,...colors) => stops(c.createLinearGradient(x,y,X,Y),colors);
export const grad = (y,Y,...colors) => linear(0,y,0,Y,...colors);
export const radial = (x,y,r,...colors) => stops(c.createRadialGradient(x,y,0,x,y,r),colors);
export function glow(x,y,r,color,alpha = 1) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha *= alpha;
  rect(x-r,y-r,r*2,r*2,radial(x,y,r,color,color+'00'));
  c.restore();
}
export function local(x=0,y=0,sx=1,sy=sx,rot=0) {
  c.save();
  c.translate(x,y);
  if (rot) c.rotate(rot);
  c.scale(sx,sy);
}
export function star(x,y,r,color,stroke,width = 2,pts=5,rot=0,inner=.49) {
  const points=[];
  for (let i=0;i<2*pts;i++) {
    const a = rot + i*Math.PI/pts, l = i%2 ? inner*r : r;
    points.push(x+Math.sin(a)*l, y-Math.cos(a)*l);
  }
  poly(points, color, stroke, width);
}
export function gleam(x,y,r,fill='#ffffef') {
  poly([x,y-r, x+r*.17,y-r*.17, x+r*.77,y, x+r*.17,y+r*.17, x,y+r, x-r*.17,y+r*.17, x-r*.77,y, x-r*.17,y-r*.17],fill);
}
export function check(x,y,cols,rows,size,a=WHITE,b=INK) {
  rect(x,y,cols*size,rows*size,a);
  for (let i=0;i<rows;i++) for(let j=i%2;j<cols;j+=2) rect(x+j*size,y+i*size,size+.2,size+.2,b);
}

export function text(s,x,y,size,fill,align='center',weight=800,italic=false) {
  c.font = (italic?'italic ':'') + weight + ' ' + size + 'px Arial, sans-serif';
  c.textAlign=align;
  c.textBaseline='middle';
  c.fillStyle=fill;
  c.fillText(s,x,y);
}

// Keep repeated scenery in transparent surfaces at a fixed design resolution.
// Animated geometry and frame-dependent lighting are always drawn live.
const sprites = new Map();
export function sprite(key, x, y, width, height, draw, scale=1) {
  let surface=sprites.get(key);
  if (!surface) {
    surface=document.createElement('canvas');
    surface.width=Math.ceil(width*scale);
    surface.height=Math.ceil(height*scale);
    const target=c;
    c=surface.getContext('2d');
    c.lineCap=c.lineJoin='round';
    c.scale(scale,scale);
    c.translate(-x,-y);
    draw();
    c=target;
    sprites.set(key,surface);
  }
  c.drawImage(surface,x,y,width,height);
}
