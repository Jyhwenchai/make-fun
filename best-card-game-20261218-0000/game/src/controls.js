import { at, poly, orb, vert, brass, shadow, twin, diamond, display, text, gold, ink, cream } from './ink.js';
import { icon } from './icons.js';

export function zone(app,id,x,y,w,h) {
  app.zones.push({ id, x, y, w, h });
  return app.hot===id;
}

export function plaque(x,y,w,h,fill,stroke=gold,corner=9) {
  const l=x-w/2,t=y-h/2,r=x+w/2,b=y+h/2,k=corner;
  poly([l+k,t,r-k,t,r,t+k,r,b-k,r-k,b,l+k,b,l,b-k,l,t+k],fill,stroke,2);
}

export function button(app,id,label,x,y,w,h=58,primary=false,opts={}) {
  const lit=!opts.disabled && zone(app,id,x,y,w,h);
  at(x,y,lit?1.035:1,0,()=>{
    shadow(lit?19:9,lit?1:5,lit?'#ffb321aa':'#000b');
    plaque(0,0,w,h,ink,opts.disabled?'#546179':brass(-h/2,h/2));
    shadow();
    const paint=primary ? vert(-h/2,h/2,'#fff8b4','#ffdb66','#ffa12c') : vert(-h/2,h/2,'#194369','#0c273e','#08162e');
    plaque(0,0,w-9,h-9,opts.disabled?'#122033':lit&&primary?'#ffeb90':paint,opts.disabled?'#263145':primary?'#ffdf87':lit?cream:'#956531',7);
    if (!opts.disabled) twin(0,()=>{
      diamond(w/2-14,0,3,6,primary?'#b76817':gold);
    });
    const size=opts.size||Math.min(32,h*.41);
    const c=opts.disabled?'#8ea2af':primary?'#431d0a':cream;
    display(label,0,opts.sub?-9:0,size,c,{max:w-46,track:opts.track||.6});
    if (opts.sub) text(opts.sub,0,14,13,c,{track:2});
  });
}

export function toolButton(app,id,kind,x,y) {
  const lit=zone(app,id,x,y,48,48);
  orb(x,y,22,lit?'#32617a':ink,brass(y-22,y+22),2.1);
  if(kind==='help') display('?',x,y,32,cream);
  else icon(kind,x,y,26,cream);
}

export function divider(x,y,w,color=gold) {
  at(x,y,1,0,()=>twin(0,()=>{
    diamond(w*.245,0,w*.245,1.45,color);
    diamond(w*.5,0,4,4,color);
  }));
  diamond(x,y,8,5,color,ink,1);
}

export function headline(label,x,y,size,w,colors) {
  at(x,y,1,0,()=>{
    const fill=vert(-size*.39,size*.35,...(colors || ['#fffdd5','#ffe598','#ffb73b','#fff7ad']));
    const opts={ max:w, track:1.4, stroke:ink, width:size*.14 };
    shadow(22,10,ink);
    display(label,0,size*.054,size,ink,opts);
    shadow();
    display(label,0,4,size,'#752c12',{...opts,width:5});
    display(label,0,-1,size,fill,{...opts,stroke:'#8d3d19',width:2});
  });
}
