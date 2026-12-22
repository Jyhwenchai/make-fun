import { INK, WHITE, rect, poly, line, grad, glow } from './art.js';
import { FORK, turn, GRID, CUT_RATIO } from './track.js';
import { mod } from './config.js';
import { noise } from './random.js';
import { ahead } from './camera.js';

function ribbon(a,b,from,to,col) {
  poly([a.x+from*a.w,a.y, a.x+to*a.w,a.y, b.x+to*b.w,b.y, b.x+from*b.w,b.y],col,col,1);
}

function laneStripe(cam,z,length,x,width,col) {
  ribbon(cam.project(z),cam.project(z+length),x-width,x+width,col);
}

function startingLines(cam) {
  const z = ahead(cam,0);
  if (z < -4 || z>210) return;
  const rows=3;
  for(let j=0;j<rows;j++) {
    const a=cam.project(z-.8+.75*j), b=cam.project(z-.05+.75*j);
    for(let i=0;i<24;i++) ribbon(a,b,(i-12)/12,(i-11)/12,(i+j)%2?INK:WHITE);
  }
  for (const [x,dist] of GRID) {
    const d=z+dist;
    if(d < -3) continue;
    const left=x-.226, right=x+.226;
    laneStripe(cam,d-1.36,.19,x,.231,'#fff1cc');
    for (const sx of [left,right]) {
      laneStripe(cam,d-1.27,1.1,sx,.006,'#ffedce');
      laneStripe(cam,d+1.88,.83,sx,.006,'#ffedce');
    }
    laneStripe(cam,d+2.52,.19,x,.231,'#ffedce');
  }
}

// The inside apron fans out ahead of the alternate path. The player commits
// at the painted divider and the camera then follows the canyon walls.
function split(cam) {
  const z = ahead(cam,FORK);
  if (cam.p.cut || z < -64 || z>145) return;
  // Keep the far end in view while the nearer strips pass behind the camera.
  for (let j=60;j>0 && z+j > -4;j-=2) {
    const a=cam.project(z+j-2), b=cam.project(z+j);
    const xa=a.x+a.w*(.71+j*.049), xb=b.x+b.w*(.71+(j+2)*.049);
    const l=xa-a.w*.33, r=xb-b.w*.33;
    poly([l,a.y,xa+a.w*.33,a.y,xb+b.w*.33,b.y,r,b.y],'#8b5667','#8b5667',2);
    line([xa+a.w*.33,a.y,xb+b.w*.33,b.y],j%4 ? WHITE:'#ff3d41',a.w*.08);
    if(j>9) line([l,a.y,r,b.y],YELLOW,a.w*.026);
  }
  for(let j=-25;j<15;j+=6) {
    if(z+j < -4) continue;
    const x=.65+Math.max(j,0)*.045;
    const v=cam.project(z+j,x);
    const size=cam.full*v.f;
    poly([v.x-.14*size,v.y,v.x+.03*size,v.y-.056*size,v.x+.14*size,v.y,
      v.x+.07*size,v.y,v.x+.03*size,v.y-.025*size,v.x-.06*size,v.y],'#ffd02c');
  }
  if(z > -3 && z<60) laneStripe(cam,Math.max(-3,z-42),Math.min(42,z+3),.39,.009,'#ffcd49');
}

const YELLOW = '#ffdb36';
export function boostPad(cam,obj) {
  const z=ahead(cam,obj.s);
  if(z>170 || z < -9.6 || cam.p.cut) return;
  const x=obj.lane, start=Math.max(-3,z);
  if(z+7<=start) return;
  laneStripe(cam,start,z+7-start,x,.19,INK);
  laneStripe(cam,start+.12,z+6.84-start,x,.181,'#ff5922');
  for (const side of [-1,1]) laneStripe(cam,start,z+7-start,x+side*.17,.012,'#ffe629');
  for(let i=0;i<3;i++) {
    const a=z+i*2.05+.42;
    if(a < -4) continue;
    const points=[[x-.15,0],[x,.95],[x+.15,0],[x+.15,.84],[x,1.9],[x-.15,.84]].flatMap(([v,d]) => {
      const p=cam.project(a+d,v);
      return [p.x,p.y];
    });
    poly(points,'#fffba5',YELLOW,2);
  }
  const p=cam.project(z+3.5,x);
  glow(p.x,p.y,p.w*.26,'#ffae24',.26);
}

function sand(cam) {
  rect(0,cam.horizon+5,1280,630,grad(cam.horizon,700,'#ff9647','#ffad39','#aa3333'));
  for (let j=0;j<34;j++) {
    const x= noise(j)*1340;
    const y= cam.horizon + 6 + noise(j*3.4)*92;
    const a= 80+noise(j+6)*199;
    poly([x-a,y,x-a*.45,y-3,x+a*.2,y-6,x+a,y],j%2?'#ffa23d':'#de4e3580');
  }
  for(let i=0;i<310;i++) {
    const z = mod(i*4.38-cam.s,90);
    const p=cam.project(z);
    const x=p.x + p.w*(i%2?1:-1)*(1.1+noise(i)*4);
    if(x<-100 || x>1380) continue;
    const w=(noise(i*2+9)*88+30)*p.f;
    poly([x-w,p.y,x+w,p.y-5*p.f,x+w*.5,p.y+3*p.f],i%3?'#a433346e':'#ffdc6c');
  }
}

function rails(a,b,sign,alt) {
  const x=a.x+a.w*1.109*sign, X=b.x+b.w*1.109*sign;
  const h=a.w*.088,H=b.w*.088;
  poly([x,a.y-h,x,a.y,X,b.y,X,b.y-H],alt?'#f6d9b4':'#c1363c',INK,1);
  poly([x,a.y-h,x,a.y-h*.78,X,b.y-H*.78,X,b.y-H],alt?WHITE:'#ff5948');
  poly([x,a.y-h*.31,x,a.y,X,b.y,X,b.y-H*.31],'#591c4d88');
}

function striations(cam) {
  for(let i=0; i<270; i++) {
    const z=mod(i*3.87-cam.s,40)-3;
    const x=noise(i+37)*1.94-.97;
    const a=cam.project(z,x), b=cam.project(z+noise(i*5)*3+.21,x);
    if (a.x < -90 || a.x > 1370) continue;
    const width = (.5+noise(i*7)*2.7) * a.f;
    poly([a.x-width,a.y,a.x+width,a.y,b.x,b.y],i%2?'#180f303d':'#ffa3a132');
  }
  for (let i=0;i<8;i++) {
    const z=mod(i*5.4-cam.s,48)-3;
    const x=noise(i+64)*1.7-.85;
    const a=cam.project(z,x);
    if (Math.abs(turn(a.s))<.3) continue;
    for(const side of [-1,1]) {
      const coords=[];
      for(let v=0;v<7;v++) {
        const p=cam.project(z+v*1.3,x+side*.087+v*v*.003);
        coords.push(p.x,p.y);
      }
      line(coords,'#1c193b37',a.w*.019);
    }
  }
}

export function road(cam,objects) {
  sand(cam);
  const shade = cam.p.cut ? grad(cam.horizon,780,'#ffb065','#8d5064','#422446')
    : grad(cam.horizon,800,'#d77871',[.18,'#865269'],[.46,'#594363'],'#342747');
  const segments = [];
  const left=[], right=[];
  // Anchor the strip boundaries to track metres. This keeps the curbs moving
  // continuously, even while the viewer crosses a boundary between segments.
  const ratio=cam.p.cut ? CUT_RATIO:1;
  let a=cam.project((240-mod(cam.s,4))*ratio);
  for (let j=240-mod(cam.s,4); j*ratio>-6;) {
    j-=j>40?4:2;
    const b=cam.project(j*ratio);
    segments.push([a,b]);
    left.push(b.x-b.w*1.108,b.y);
    right.unshift(b.x+b.w*1.108,b.y);
    a=b;
  }
  poly([...left,...right],shade);
  for (const [a,b] of segments) {
    const alt=mod(Math.floor((b.s+.01)/4),2)===0;
    for(const side of [-1,1]) {
      ribbon(a,b,.985*side,1.083*side,alt?'#fff1d8':'#fb3544');
      ribbon(a,b,.982*side,.992*side,alt?'#fac09b':'#aa1232');
      ribbon(a,b,1.07*side,1.092*side,alt?'#ffcc9e':'#cc1734');
      ribbon(a,b,.954*side,.962*side,'#fff5bc');
    }
    if (!cam.p.cut && mod(Math.floor(b.s),12)<5 && mod(b.s)>10 && mod(b.s)<1410) {
      for(const side of [-1,1]) ribbon(a,b,.331*side,.342*side,'#f9c6a788');
    }
    if(!alt) ribbon(a,b,-.95,.95,'#dfa4ba08');
  }
  striations(cam);
  startingLines(cam);
  split(cam);
  for(const obj of objects) if (obj.kind==='pad') boostPad(cam,obj);
  for (const [a,b] of segments) {
    const bend = turn(b.s);
    if (cam.p.cut || Math.abs(bend)<.37 || b.z>130) continue;
    if(b.s > FORK-46 && b.s < FORK+23) continue;
    rails(a,b,-Math.sign(bend),mod(Math.floor(b.s/4),2)===0);
  }
}
