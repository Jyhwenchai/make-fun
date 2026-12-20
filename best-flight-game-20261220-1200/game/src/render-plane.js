import { clamp, mix, TAU } from './math.js'
import { path, dot, oval, rect, line, poly, glow, horizontal, vertical, lettering } from './paint.js'

const seam = '#551329'
const cream = '#fff7da'

function propeller(c, time, revs) {
  c.save()
  c.translate(0, -84)
  c.scale(1, .82)
  if (revs > 3) {
    dot(c,0,0,87,'#26395722','#fff2ce9a',2)
    const blade = c.createConicGradient(time * 33, 0, 0)
    for (let i=0; i<=12; i++) blade.addColorStop(i/12,['#ffffff00','#202c4466','#71889904','#ffe6c944'][i%4])
    dot(c,0,0,85,blade)
    for (let j=0; j<3; j++) {
      c.rotate(TAU/3)
      c.beginPath()
      c.arc(0,0,82,0,.72)
      c.strokeStyle = '#fff9e697'
      c.lineWidth = 3
      c.stroke()
    }
  } else {
    for (let i=0; i<3; i++) {
      c.rotate(TAU/3)
      rect(c,-7,-91,14,98,6,'#22334a')
      rect(c,-7,-86,14,9,2,'#ffba50')
    }
  }
  c.restore()
}

function skiAssembly(c, s) {
  c.save()
  c.scale(s, 1)
  for (const points of [[19,-15,73,75],[16,72,75,84],[28,7,158,-32]]) {
    line(c,points,'#191c30',8)
    line(c,points,'#abc4ce',2.4)
  }
  path(c,'M61 12 Q69 0 78 13 L94 117 Q94 127 84 130 L69 127 Q61 122 63 96Z','#11172b','#19293f',4)
  path(c,'M61 11 L77 19 L90 115 Q81 124 66 115Z',horizontal(c,63,90,'#692033','#da2630','#680e1e'))
  line(c,[66,38,70,108,84,116],'#ffa17a',2)
  line(c,[37,8,75,88,66,25],'#222a41',7)
  line(c,[37,7,74,88,66,25],'#bfc7c4',2)
  dot(c,76,90,6,'#151c33','#95afbe',2)
  c.restore()
}

function airfoil(c, s, time) {
  c.save()
  c.scale(s,1)
  const d = 'M14 -62 L258 -56 Q290 -55 293 -41 L291 -6 Q288 4 269 4 L27 26 L9 9Z'
  c.save()
  c.translate(0,6)
  path(c,d,'#7b0a25','#4e1830',3)
  c.restore()
  path(c,d,vertical(c,-64,22,'#fff4d4','#ff6a3f','#ff2b23','#dd1125','#8f0b22'),seam,2)
  c.save()
  c.clip(new Path2D(d))
  for (const [x,w] of [[195,9],[214,35]]) {
    poly(c,[x,-65,x+w,-65,x+w+6,18,x+6,18],vertical(c,-58,8,'#fffcd8','#fff8e7','#d6cdd0'))
  }
  poly(c,[247,-64,255,-61,261,17,253,15],'#f99527')
  poly(c,[17,-12,287,-27,295,8,11,35],'#7b002420')
  for (const x of [65,116,176,265]) line(c,[x,-61,x+3,14],'#54132c66',1.3)
  line(c,[32,-3,287,-22],'#640d26ab',2.2)
  line(c,[32,0,287,-19],'#ffb38688',1)
  for (let i=45;i<268;i+=9) dot(c,i, 1-i*.075,1.1,'#59182c85')
  path(c,'M43 -55 L264 -51 Q281 -50 287 -46 L267 -46Z','#fffbdbaa')
  // Post service insignia, enamel over a white roundel.
  c.translate(143,-29)
  c.scale(1,.78)
  dot(c,0,0,28,'#fffaeb',seam,1.4)
  rect(c,-20,-15,40,30,4,'#d71f2a')
  path(c,'M-21 -13 L0 4 L21 -13 M-21 14 L-7 -2 M7 -2 L21 14',null,'#fff8e6',3.2)
  c.restore()
  const light = s === -1 ? '#ff321a' : '#40ffbd'
  const flash = Math.sin(time*6+s) > .66
  rect(c,286,-37,10,24,5,'#31112a')
  dot(c,292,-25,5,light)
  glow(c,293,-25,flash ? 33:16,light,.84)
  dot(c,293,-25,flash ? 5:2.6,'#ffffdc')
  c.restore()
}

function cockpitAndCowling(c) {
  const red = horizontal(c,-48,48,'#4a0c29','#d71423','#ff603a','#fe2a1f','#b5061f','#500c23')
  path(c,'M-43 -89 C-43 -132 43 -132 43 -89 L49 -52 L-49 -52Z',red,seam,3)
  path(c,'M-41 -97 Q0 -128 42 -97 Q2 -119 -41 -92Z','#ffd096')
  path(c,'M-44 -89 Q-59 -28 -36 49 L-14 164 Q0 185 14 164 L36 49 Q59 -27 44 -89 Q0 -113 -44 -89',red,seam,3.4)
  path(c,'M-42 -82 Q-44 -39 -30 18 L-14 109 L-27 33 L-33 -62Z','#ffb275a8')
  for (const s of [-1,1]) {
    c.save()
    c.scale(s,1)
    path(c,'M39 10 Q28 45 14 151 L11 155 Q20 20 39 10',cream)
    path(c,'M34 49 L14 151 L22 138Z','#ffb33d')
    for (let y = -82; y < -57; y+=6) line(c,[36,y,44,y+2],'#4a1024',3.2)
    c.restore()
  }
  path(c,'M-32 2 L-15 151 L-8 162 L-11 85Z','#62052566')
  path(c,'M-6 2 L-3 132 L4 145 L12 26Z','#ff87588c')
  // Bowed glass, reflected horizon and tubular window frames.
  const glass = 'M-39 -44 Q-37 -86 0 -88 Q37 -86 39 -44 L34 3 Q32 22 0 30 Q-32 22 -34 3Z'
  path(c,glass,vertical(c,-86,29,'#fff6c5','#99e8fe','#2582a5','#083750','#0c1632'),'#51162a',7)
  path(c,glass,null,'#f3c1a4',2)
  path(c,'M-32 -45 L-26 -68 Q-6 -92 27 -65 L16 -48 L1 -52 L-12 -47Z','#b5f8ff77')
  path(c,'M-30 -51 L-16 -69 L-27 -29 L-31 -15Z','#f4ffffc2')
  path(c,'M-31 -16 L-18 -32 L-5 -19 L10 -34 L31 -10 L26 3 L-26 5Z','#25314799')
  for(const d of ['M-36 -44 Q0 -57 36 -44','M-34 -4 Q0 10 34 -4','M-22 -73 L-16 -13 L-12 20','M22 -73 L16 -13 L12 20']) {
    path(c,d,null,'#1b2033',6)
    path(c,d,null,'#eed4b8',1.4)
  }
  path(c,'M-25 17 Q0 30 25 17 L18 27 Q0 37 -18 27Z','#ff6845')
  glow(c,-26,-62,30,'#fff4ae',.52)
}

function tailAssembly(c, bank) {
  const d = 'M-14 100 L-101 123 Q-115 130 -109 153 L-92 158 L-12 146 L0 164 L12 146 L92 158 L109 153 Q115 130 101 123 L14 100Z'
  c.save()
  c.translate(0,5)
  path(c,d,'#620f28',seam,3)
  c.restore()
  path(c,d,vertical(c,104,158,'#ff8856','#ff3723','#c60b20'),seam,2)
  c.save()
  c.clip(new Path2D(d))
  for (const s of [-1,1]) {
    c.scale(s,1)
    poly(c,[65,110,79,112,85,161,69,158],cream)
    line(c,[12,130,114,145],'#8d172d',1.7)
    line(c,[15,104,109,129],'#ffdab6',3)
    c.scale(s,1)
  }
  c.restore()
  c.transform(1,0,bank*.44,1,-bank*61,0)
  path(c,'M-10 145 L-10 61 Q-9 50 9 54 L18 64 L13 148 L4 169 L-4 167Z',
    horizontal(c,-12,18,'#98102b','#ff3722','#e6111c','#791126'),seam,2.8)
  path(c,'M-9 72 L16 79 L15 92 L-10 84Z',cream)
  line(c,[3,59,2,161],'#ffbe7f',3)
  dot(c,0,56,4,'#fffde0')
}

function vortices(c, bank, power) {
  for(const s of [-1,1]) {
    const x = s*280, y = -3
    c.save()
    c.translate(x,y)
    c.rotate(-bank * .58)
    const tint = vertical(c,0,340,'#ffffffd9','#eaf8ffa3','#e6f3ff00')
    path(c,'M0 0 Q-13 112 -92 347 L-34 344 Q-2 140 2 4Z',tint)
    path(c,'M0 0 Q3 158 -53 357',null,tint,power ? 6 : 2)
    c.restore()
  }
}

export function drawPlane(c, f, cam) {
  const p = f.plane
  const {track,title} = cam
  const final = f.phase === 'landing' || f.phase === 'rollout'
  const bank = p.bank
  const size = f.mode === 'results' ? .9 : title ? 1.12 : mix(final ? .72 : .81, 1.03, track)
  const bob = Math.sin(f.time*3) * 2 + Math.sin(f.time*46) * (p.stall ? 3 : .45)
  c.save()
  c.translate(cam.planeX,cam.planeY + bob)
  c.scale(size,size)
  c.rotate(bank * .62)
  c.transform(1,0,-bank*.17,clamp(1 - p.vy * .009, .87,1.17),0,0)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  if (p.speed > 103) vortices(c, bank, p.boost)
  propeller(c,f.time,p.speed)
  skiAssembly(c,-1)
  skiAssembly(c,1)
  airfoil(c,-1,f.time)
  airfoil(c,1,f.time)
  cockpitAndCowling(c)
  tailAssembly(c,bank)
  c.restore()
}
