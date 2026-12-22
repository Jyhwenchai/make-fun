import { c, INK, WHITE, local, rect, path, line, oval, poly, grad, linear, radial, glow, gleam, sprite } from './art.js';
import { noise } from './random.js';
import { mod } from './config.js';

// A warm rim and a cool shadow side are shared across every shelf of sandstone.
const sandstone = ['#ffac49','#f6692d','#cf3932','#93213b','#531835','#301636'];
const dusk = ['#ff9657','#f56140','#d64646','#b83251','#812350','#592152'];
const distant = ['#ff9864','#f97c5f','#e75e62','#db515e','#b44163','#993062'];

function formation(x,y,w,h,side,palette,seed,detail=true) {
  const [rim,sun,clay,brick,shade,deep] = palette;
  local(x,y,side*w/100,h/100);
  const crag = 3 + noise(seed) * 10;
  const shape = new Path2D('M-66 2L-56 -14L-45 -21L-42 -32L-38 -35L-36 -57L-30 -61L-31 -76L-28 -78L-30 -93L-26 -97L-9 -98L-5 -100L17 -99L20 -96L29 -96L28 -86L25 -83L24 -60L30 -57L33 -31L41 -29L46 -17L59 -9L72 2Z');
  path(shape,grad(-100,0,clay,brick,shade));
  c.save();
  c.clip(shape);
  // Broken flutes, alternating strata and scree at the foot.
  poly([-26,-98,-36,-65,-23,-61,-32,-24,-53,0,-10,-9,-9,-46,-4,-48,-7,-84,-2,-96],shade);
  poly([-31,-91,-22,-92,-23,-71,-19,-70,-23,-43,-30,-22,-26,-51,-33,-63],deep);
  poly([9,-100,34,-98,35,-43,59,-18,64,1,29,-6,20,-27,23,-49,14,-64],sun);
  poly([1,-96,12,-97,9,-63,13,-57,9,-31,0,-25,4,-52],clay);
  poly([23,-90,39,-92,39,-29,28,-42,29,-55,22,-58],rim);
  for (let i=0; i<6; i++) {
    const ty = -88+i*13+noise(seed+i)*6;
    const slope= -5+noise(seed*3+i)*9;
    poly([-49,ty+slope,34,ty-2,44,ty+2,-50,ty+slope+6],i%2? shade+'58':rim+'4c');
    line([-27,ty+slope+2,27,ty],deep+'4d',.65);
  }
  poly([-34,-92,-27,-99,1,-100,40,-105,40,-90,21,-92,15,-94,-2,-93,-16,-95],sun);
  poly([-19,-99,0,-104,38,-101,34,-93,24,-94,19,-97,-7,-97,-8,-96],rim);
  poly([-58,-16,-32,-26,-11,-30,8,-28,33,-35,49,-16,30,-6,-48,1],brick);
  poly([-53,-15,-27,-21,-23,-24,6,-27,38,-36,38,-32,7,-24,-2,-24,-35,-17],sun);
  poly([-64,2,-48,-14,-14,-20,-4,-22,1,-14,23,-20,43,-30,56,-4,61,5],shade);
  poly([-71,3,-16,-8,-3,-6,15,-8,43,-19,72,3],deep);
  if (detail) {
    for (let i=0; i<39; i++) {
      const px = noise(seed+i*3)*70-36, py = noise(seed*4+i)*87-91;
      const size = noise(i)*crag*.36;
      if(i%3) poly([px,py,px+size,py-1,px+size*.9,py+size*.53,px,py+size],i%2? deep+'66':rim+'55');
      else line([px,py,px+.35,py+size*2,px+2,py+size*2.3],shade,.6);
    }
    poly([17,-86,20,-85,18,-66,20,-63,16,-42],clay);
    poly([-15,-50,-17,-39,-15,-36,-14,-44,-6,-46],deep);
    poly([-13,-80,-12,-77,-13,-59,-9,-76],deep);
    poly([20,-17,27,-22,26,-18,33,-17,28,-13],clay);
  }
  c.restore();
  c.restore();
}

function cloud(x,y,s,flip,shade) {
  local(x,y,flip*s,s);
  path('M-147 7L-84 2Q-67 -7 -51 -6Q-32 -28 -3 -24Q19 -45 49 -16Q68 -19 86 -2L145 7Z',shade);
  path('M-155 8L-49 3L-20 -8L45 -8L10 -3L113 4L158 7Z','#ffca78');
  poly([-50,12,128,13,2,17],'#ffb15e');
  c.restore();
}

function balloon(x,y,s,t) {
  local(x,y+Math.sin(t)*4,s,s);
  line([-14,24,-8,45,8,45,14,24],'#70244a',2.4);
  poly([-9,43,9,43,7,54,-6,54],INK);
  rect(-9,43,18,4,'#ffad49');
  path('M-14 33C-45 6 -51 -49 0 -50C52 -49 44 6 14 33Z',grad(-50,30,'#ff9960','#ff3729','#ab224b'),'#812245',2);
  path('M-7 33C-30 0 -32 -48 0 -50C-14 -40 -12 12 0 33Z','#ffe55a');
  path('M5 33C28 0 31 -48 0 -50C14 -40 12 12 -1 33Z','#ffefae');
  path('M-35 -8Q-6 -1 35 -8L31 5Q0 12 -31 5Z',INK);
  for(let i=-3;i<=3;i++) rect(i*9-4,(i%2?-4:2)-Math.abs(i),9,6,WHITE);
  rect(-13,28,26,6,'#593053');
  c.restore();
}

export function sky(w, cam) {
  const t = w.anim;
  const drift = cam.pan;
  const y = cam.horizon, sunX = 728 + drift*.73, sunY = y - 79;
  rect(0,0,1280,y+40,grad(-10,y+35,'#3d228b',[.22,'#9a3c9d'],[.44,'#f86376'],[.67,'#ff9445'],[.87,'#ffd04f'],'#ff7356'));
  rect(0,0,1280,y+8,radial(sunX,sunY,520,'#fff78b','#ff9939b0','#ff4d3300'));
  for (let i=0; i<18; i++) {
    const a = i*.19+.1;
    poly([sunX,sunY,sunX+800*Math.cos(a),sunY-800*Math.sin(a),
      sunX+800*Math.cos(a+.04),sunY-800*Math.sin(a+.04)],'#ffcc7230');
  }
  for(let i=0;i<24;i++) {
    const x = noise(i)*1280, h = noise(i*4+2)*y*.52;
    if (i%4) oval(x,h,1,1,'#fff7da99');
    else gleam(x,h,noise(i*4)*4+1,'#fff9e2b0');
  }
  for(let i=0;i<6;i++) {
    const x = mod(i*326 + t*1.7 + drift - 330,1900) - 270;
    cloud(x,y*(.14+noise(i+3)*.47),noise(i)*.91+.49, i%2?-1:1,i%2 ? '#ff7e73':'#fc696a');
  }
  glow(sunX,sunY,205,'#ffab23',.5);
  oval(sunX,sunY,84,84,grad(sunY-70,sunY+84,'#ffffdb','#fff982','#ffbd34'));
  for(let i=0;i<6;i++) {
    const top = sunY+8+i*12;
    const size= Math.sqrt(84*84-(top-sunY)**2);
    rect(sunX-size,top,size*2,1+i,'#ffab35');
  }
  for (let i=0;i<13;i++) {
    const x= noise(i)*1400+drift-32;
    const h = y - 49 - noise(i*32)*108;
    poly([x-132,h,x+35,h-4,x+91,h,x-20,h+2],'#ffdf828c');
  }
  balloon(404+drift*1.24,109,.76,t*1.1);
  balloon(927+drift*.9,146,.39,t+3);
  for (let i=0;i<5;i++) {
    const x = 562+noise(i)*98+drift, yy=y-186+noise(i*3)*58;
    const size=3+noise(i)*6;
    local(x,yy,size*.11);
    path('M-10 -3L-4 -3L0 0L6 -5L11 -5L1 3Z','#713054');
    c.restore();
  }
  // Far mesas, isolated towers and the shoulders of the canyon.
  local(drift,y);
  sprite('haze',-124,-128,1528,151,()=>{
    for (let i=-1; i<15; i++) {
      const h = 32+noise(i+4)*62;
      formation(i*99+46,11,70+noise(i*6)*76,h, i<7 ? 1:-1, distant,17+i,false);
    }
  });
  c.restore();
  local(drift*1.3,y);
  sprite('buttes',-124,-240,1528,270,()=>{
    const silhouettes = [[28,259,229],[208,148,126],[318,91,154],[395,92,79],[455,61,117],
      [500,54,88],[553,51,54],[1042,93,118],[954,102,156],[893,52,94],[1165,222,225],[1272,150,175]];
    for (const [x,width,h] of silhouettes) {
      formation(x,18,width,h,x<660?1:-1,dusk,x,false);
    }
  });
  c.restore();
  rect(0,y-34,1280,58,grad(y-34,y+24,'#ff753000','#ff9f49ad'));
  local(drift*1.59,y);
  sprite('rim west',-125,-258,555,320,()=>{
    formation(87,41,383,285,1,sandstone,341);
    formation(245,36,142,182,1,sandstone,767);
  });
  sprite('rim east',890,-258,518,320,()=>{
    formation(1210,47,337,292,-1,sandstone,833);
    formation(1057,38,140,235,-1,sandstone,677);
  });
  c.restore();
}

export function mesa(x,y,w,h,side,seed) {
  local(x,y,side*w/300,h/360);
  sprite('pillar'+(seed%5),-216,-367,440,383,()=>{
      formation(0,0,300,360,1,sandstone,seed%5+77);
  });
  c.restore();
}

export function cactus(x,y,s,flip,flowers) {
  local(x,y,s*flip,s);
  sprite('cactus'+flowers,-75,-212,150,226,()=>{
    oval(0,-1,51,9,'#7c203a99');
    const body = 'M-13 0L-16 -72Q-61 -65 -63 -100V-139C-62 -157 -41 -156 -40 -139L-39 -107Q-40 -92 -16 -96L-16 -175C-15 -197 16 -196 16 -173V-119Q37 -117 36 -132V-160C36 -176 56 -176 57 -161V-126Q57 -95 16 -94L13 0Z';
    path(body,linear(-19,0,16,0,'#064555','#07836d','#17bb77','#8fee68'),'#30203b',4);
    path('M-12 -159L-9 -5M1 -180L2 -9M-59 -132L-56 -102Q-55 -76 -18 -81M22 -107Q47 -110 45 -133L46 -156',null,'#134753',3);
    path('M10 -167L9 -12M-46 -135L-45 -106Q-43 -86 -22 -91M50 -160L50 -134',null,'#bbf873',3);
    path('M-14 -177Q-8 -195 9 -183M-60 -140Q-57 -157 -45 -144',null,'#92ff91',3);
    for(let i=0;i<14;i++) {
      const x = i%2 ? -13:16, v = -27-i*10;
      line([x,v,x*1.3,v-7],i%2?'#063e41':'#fff594',2);
    }
    if (flowers) {
      for(const [xx,yy] of [[-4,-189],[-50,-150]]) {
        oval(xx,yy-5,6,12,'#f93561','#8d194e',2);
        oval(xx-6,yy-2,9,5,'#ff6988','#89224d',2,.6);
        oval(xx+6,yy-2,9,5,'#ff3659','#89224d',2,-.6);
        oval(xx,yy,5,4,'#ffea53');
      }
    }
  },2);
  c.restore();
}

export function shrub(x,y,s,a) {
  local(x,y,s,s);
  oval(0,0,43,6,'#6a1e3688');
  for (let i=-3;i<=3;i++) {
    const v = i*12;
    const t = -15 - noise(i+a)*19;
    poly([0,2,v-6,t*.8,v*1.6,t,v+7,t*.4,11,1], i%2?'#1b4946':'#0e8062');
    poly([5,0,v*1.6,t,v+3,t*.5],i%2?'#0e8062':'#81b953');
  }
  c.restore();
}
