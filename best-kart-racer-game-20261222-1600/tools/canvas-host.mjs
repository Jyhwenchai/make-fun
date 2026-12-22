// Optional offline capture host for node-canvas 3. The game never imports it.
// Adapt the subset of the browser Path2D API used by the hand-drawn sprites.
import { createRequire } from 'node:module';
const { createCanvas, DOMMatrix } = createRequire(import.meta.url)('canvas');

class CanvasPath {
  commands = [];

  constructor(source) {
    if (!source) return;
    const tokens=source.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+)/g);
    let x=0, y=0, startX=0, startY=0, command='';
    for (let i=0;i<tokens.length;) {
      if (/[a-zA-Z]/.test(tokens[i])) command=tokens[i++];
      const key=command.toUpperCase(), relative=key!==command;
      const dx=relative?x:0, dy=relative?y:0;
      const next=()=>Number(tokens[i++]);
      if (key==='Z') {
        this.commands.push(['closePath']);
        x=startX;
        y=startY;
        continue;
      }
      if (key==='H') { this.commands.push(['lineTo',x=dx+next(),y]); continue; }
      if (key==='V') { this.commands.push(['lineTo',x,y=dy+next()]); continue; }
      const method={M:'moveTo',L:'lineTo',Q:'quadraticCurveTo',C:'bezierCurveTo'}[key];
      if (!method) throw Error('Unsupported path command '+command);
      const coords=[method];
      const count=key==='C'?3:key==='Q'?2:1;
      for (let j=0;j<count;j++) coords.push(x=dx+next(),y=dy+next());
      if (key==='M') {
        startX=x;
        startY=y;
        command=relative?'l':'L';
      }
      this.commands.push(coords);
    }
  }

  addPath(path,matrix) {
    if (matrix.a!==1 || matrix.b || matrix.c || matrix.d!==1) throw Error('Expected a translation');
    for (const cmd of path.commands) {
      this.commands.push(cmd.map((v,i)=>i ? v+(i%2?matrix.e:matrix.f) : v));
    }
  }

  trace(ctx) {
    ctx.beginPath();
    for (const [op,...args] of this.commands) ctx[op](...args);
  }
}

export function installCanvas() {
  const canvas=createCanvas(1280,800);
  const proto=Object.getPrototypeOf(canvas.getContext('2d'));
  for (const name of ['fill','stroke','clip']) {
    const fn=proto[name];
    proto[name]=function(...args) {
      if (args[0] instanceof CanvasPath) args.shift().trace(this);
      return fn.apply(this,args);
    };
  }
  const document={getElementById:()=>canvas,createElement:()=>createCanvas(2,2)};
  Object.assign(globalThis,{DOMMatrix,Path2D:CanvasPath,document});
  return canvas;
}
