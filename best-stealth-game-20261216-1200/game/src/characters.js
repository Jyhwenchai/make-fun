import { box, diamond, glint, glow, gradient, ink, ivory, line, oval, path, poly, text, withPose } from './paint.js'
import { jewel } from './treasures.js'

export function velvetThief(c, p, time, scale=1) {
  withPose(c,p.x,p.y,scale,p.facing)
  const walk = p.moving ? Math.sin(p.stride/39*Math.PI) : 0
  const wind = Math.sin(time*5)*3
  oval(c,-2,8,34,11,'#010419b5')
  const amethyst = gradient(c,-26,-61,12,-6,'#ae98ff','#5931b0','#180f52')
  const trim = '#c2caff'
  // Two split scarf tails follow the last turn, visible even when crouched.
  if (p.sneak) c.scale(1,.82)
  c.translate(0, -Math.abs(3*walk)+Math.cos(time*3)*1.2)
  c.save()
  c.rotate(wind*.016)
  path(c,'M-10 -30C-36 -16 -48 -51 -78 -35L-67 -31L-79 -22C-44 -35 -42 2 -12 -19Z','#c3135a','#3b1049',2)
  path(c,'M-8 -31C-40 -18 -48 -55 -81 -43L-70 -36L-80 -29C-53 -42 -42 -5 -11 -19Z','#ff245d','#680c45',1.6)
  path(c,'M-12 -30C-44 -20 -48 -54 -81 -43Q-57 -56 -35 -37Q-23 -29 -12 -33Z','#ff98af')
  path(c,'M-19 -26Q-36 -25 -51 -8L-61 -8L-48 -3Q-41 -3 -32 -11L-16 -12Z','#fe3674')
  c.restore()
  for (const f of [-1,1]) {
    const dx = f*(11+5*walk)
    const y = 6+f*walk*5
    box(c,dx-6,y-16,12,18,'#170e39',ink,3,5)
    oval(c,dx+2,y+1,9,5,'#1e1839',ink,2)
  }
  path(c,'M-28 -27Q-28 -12 -39 -1Q-14 11 17 -1L12 -27Z',amethyst,ink,3)
  path(c,'M-27 -21Q-26 -9 -33 -3L-22 -2L-5 -27Z','#9166f3')
  path(c,'M-38 -1Q-22 5 2 2',null,trim,1.3)
  oval(c,1,-12,15,13,'#15132e','#090923',2)
  path(c,'M-8 -23L9 -4L15 -10L0 -24Z','#813f61')
  line(c,'#d6955e',3,-10,-8,12,-10)
  box(c,1,-12,6,6,'#ffd982',ink,1,1)
  oval(c,17+walk*6,-15,6,8,'#342064',trim,1.6)
  oval(c,-16-walk*5,-14,7,9,'#4a2b8c','#aaa5fa',1.3)
  // A folded velvet hood frames the mask.
  path(c,'M-27 -26Q-36 -42 -24 -56Q-16 -66 -26 -70Q5 -77 23 -57Q37 -42 23 -26Q10 -16 -13 -20Z',amethyst,ink,4)
  path(c,'M-25 -28Q-18 -52 5 -57Q20 -57 26 -42Q26 -20 6 -19Q-12 -18 -25 -28Z','#08081d','#956deb',2)
  path(c,'M-27 -28Q-38 -45 -23 -57Q-15 -66 -26 -70Q5 -77 23 -57Q28 -51 28 -40',null,trim,2.1)
  path(c,'M-26 -69Q-3 -64 11 -56Q-11 -59 -25 -33Q-24 -58 -10 -61Z','#8560df')
  path(c,'M-24 -28Q-11 -53 6 -55Q19 -53 26 -42Q21 -61 4 -61Q-17 -57 -24 -28Z','#c8baff')
  path(c,'M-8 -42Q-2 -38 4 -38L1 -32Q-7 -31 -8 -42M11 -38L20 -43Q19 -31 13 -33Z','#aaffff')
  glow(c,4,-37,14,'#70faff',.25)
  path(c,'M-22 -31Q2 -21 21 -29L20 -20Q8 -12 -6 -17L-22 -22Z','#ef1b56','#560c4e',1.6)
  path(c,'M-21 -31Q3 -22 22 -29Q13 -20 4 -20Q-13 -21 -21 -31Z','#ff6881')
  diamond(c,9,-20,4,6,'#fcd178','#b7543a',1)
  if (p.loot) {
    // Keep the stolen gem visible even under the top edge of the HUD.
    const closeToWall=p.y<217 && !p.sneak
    jewel(c,closeToWall?-31:1,closeToWall?-53:-97,closeToWall?32:46,time)
  }
  c.restore()
}

function handLantern(c,x,y) {
  withPose(c,x,y)
  glow(c,0,13,44,'#ffbc32',.69)
  path(c,'M-6 4Q0 -11 6 4',null,'#43212b',2)
  box(c,-10,5,20,21,'#ffc331','#442429',2.5,5)
  box(c,-6,7,12,16,'#fffba2','#ffe589',2,4)
  path(c,'M-13 6L-7 1L7 1L13 6Z','#704138','#ffd478',1.5)
  box(c,-11,24,22,4,'#60342c','#ffc35b',1,2)
  glow(c,0,13,22,'#ffdf55',.65)
  c.restore()
}

export function sentry(c, g, t, scale=1) {
  const facing = Math.cos(g.face) > 0 ? 1 : -1
  const away = Math.sin(g.face) < -.78
  withPose(c,g.x,g.y,scale,facing)
  const step = Math.sin(g.step*Math.PI)
  const brass = gradient(c,-15,-1,14,-1,'#edac3c','#fff18a','#e99728')
  const red = gradient(c,-21,0,22,0,'#911d37','#ec3938','#a2172c')
  oval(c,1,8,30,10,'#02051aba')
  for (const f of [-1,1]) {
    const x = f*(8+step*3)
    const y = f*step*3+3
    box(c,x-5,y-15,11,18,'#182142',ink,3,3)
    oval(c,x+2,y+3,8,5,'#191934',ink,2)
  }
  c.translate(0,-Math.abs(step)*2)
  path(c,'M-21 -25Q-18 -36 0 -36Q23 -36 18 -21L20 -6Q0 0 -19 -5Z',red,ink,3)
  path(c,'M-9 -31L13 -8L18 -15L-1 -33Z','#fff1b8')
  box(c,-18,-15,37,6,'#391933')
  box(c,1,-15,8,6,'#693424','#ffd863',1.6)
  for (const y of [-26,-20]) oval(c,1,y,2,2,'#ffdf82')
  const lift = -30 + Math.sin(t*4+step)*2 + Math.sin(g.face)*8 - (away?9:0)
  line(c,ink,15,16,-26,29,lift)
  line(c,'#db2f32',10,16,-26,29,lift)
  line(c,ink,15,-16,-24,-20,-12)
  line(c,'#c51d35',11,-16,-24,-20,-12)
  for (const f of [-1,1]) {
    box(c,f*17-7,-33,15,7,brass,'#76312a',1,3)
    for(let j=-4;j<7;j+=4) line(c,'#ffc14a',2,f*17+j,-27,f*17+j,-23)
  }
  handLantern(c,31,lift)
  oval(c,-19,-12,6,6,ivory,ink,1.7)
  oval(c,30,lift-2,6,6,ivory,ink,1.5)
  c.save()
  c.translate(Math.abs(Math.cos(g.face))*3,0)
  if (away) {
    box(c,-19,-56,37,28,'#472d36',ink,3,10)
    path(c,'M-17 -40Q-17 -28 -5 -32Q4 -26 9 -32Q17 -28 18 -43L15 -21L-14 -25Z','#281b30')
    path(c,'M-14 -27Q0 -21 14 -27',null,brass,3)
    for(const a of [-18,18]) oval(c,a,-39,4,5,'#f9ac6d')
  } else {
    box(c,-18,-55,37,28,'#dd8a56',ink,3,10)
    box(c,-12,-51,31,22,'#ffbf7e',null,0,9)
    oval(c,-16,-39,5,5,'#f9ac6d')
    for (const a of [-4,12]) {
      oval(c,a+1,-41,2.4,3.3,ink)
      line(c,ink,2.6,a-4,-45-(a<0?2:0),a+4,-45-(a>0?2:0))
    }
    path(c,'M4 -37C-1 -41 -6 -32 -11 -37Q-8 -27 4 -33Q15 -27 19 -37Q14 -33 12 -36Q6 -39 4 -37Z','#3f2634')
  }
  path(c,'M-19 -48L-24 -68Q0 -80 23 -68L19 -48Z','#142043',ink,3)
  path(c,'M-22 -65Q-4 -73 20 -66L18 -57L-20 -56Z','#263359')
  path(c,'M-22 -66Q-31 -84 -13 -84Q-4 -83 -5 -73Q-17 -81 -22 -66Z','#ea3341','#ff9874',1)
  line(c,brass,4,-19,-55,19,-55)
  if (away) {
    path(c,'M-20 -51Q0 -44 20 -51',null,'#ecb050',2)
    box(c,-5,-58,10,6,'#966134',ivory,1,1)
  } else {
    path(c,'M-20 -53Q-10 -49 25 -52Q21 -43 2 -46L-19 -49Z','#0d132c','#f3b646',1.5)
    diamond(c,3,-61,6,9,brass,'#b16c2e',1.3)
    glint(c,3,-62,4,'#fff4ba')
  }
  c.restore()
  c.restore()
}

export function suspicion(c,g,alert) {
  if (!g.sees && g.mode === 'patrol' && !g.memory) return
  const danger = g.sees && alert >= 58
  const x = g.x, y = Math.max(126,g.y-105)
  withPose(c,x,y)
  const col = danger ? '#ff3847' : '#ffd02d'
  glow(c,0,0,48,col,.54)
  diamond(c,0,0,28,31,ink,ink,5)
  diamond(c,0,0,26,29,danger?'#e52541':'#ffcb3b',danger?'#ff94a4':'#fff59b',2.7)
  text(c,danger?'!':'?',0,2,danger?42:36,danger?'#fff':ink)
  if (danger) {
    for (const d of [-1,1]) {
      line(c,'#ff4b48',4,d*29,-12,d*38,-19)
      line(c,'#ff4b48',3,d*32,1,d*43,2)
    }
  }
  c.restore()
}
