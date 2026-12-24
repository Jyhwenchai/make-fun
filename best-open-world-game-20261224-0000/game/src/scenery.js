import { WORLD } from './config.js'
import { biome, HOMES, CAMPS, TOWERS, STARS, VILLAGE, CHEST, lakeDistance, roadDistance } from './terrain.js'
import { randomStream } from './random.js'

const village = [
  ...HOMES, ['maple',1450,1120,188],
  ['maple',800,1210,229], ['maple',1720,1030,232], ['maple',1000,810,157],
  ['sign',1460,1300,101], ['sign',1110,1370,94,true],
  ['maple',1745,1467,214], ['maple',1110,1610,193]
]

const monuments = [
  ['arch',3640,1190,245], ['arch',3820,1370,183,true],
  ['arch',3380,1575,162], ['rock',3560,1350,84],
  ['sign',1880,1450,90],
  ['sign',2550,475,110], ['sign',2860,2330,92,true],
  ['sign',2560,1720,96], ['pine',2680,1630,209,true],
  ['pine',2790,1780,190], ['pine',1775,1810,168],
  ['maple',1640,1780,226], ['rock',1970,1830,43],
  ['arch',4090,900,185], ['arch',1575,258,152],
  ['sign',3520,1640,86,true], ['sign',2940,1960,94],
  ['pine',3270,2290,238], ['maple',2450,2370,214]
]

const clearings = [...TOWERS,...TOWERS.map(t => t.ember),...CAMPS,...STARS,CHEST,VILLAGE]
function hidesFeature(x,y) {
  if (x>1790 && x<2660 && y>1480 && y<2120) return true
  if (x>615 && x<1710 && y>710 && y<1650) return true
  return clearings.some(p => Math.abs(x-p.x)<134 && y>p.y-72 && y<p.y+205)
}

export function scatterVale(seed) {
  const rand = randomStream(seed*5789)
  const objects = []
  function put(key,x,y,h,flip = false) {
    objects.push({key,x,y,h,flip})
  }
  for (const obj of [...village,...monuments]) put(...obj)
  for (let i=0; i<3300; ++i) {
    const x = rand()*(WORLD.width+820)-410
    const y = rand()*(WORLD.height+760)-435
    const land = biome(x,y)
    if (roadDistance(x,y) < 88 || lakeDistance(x,y)<24 || hidesFeature(x,y)) continue
    const dice = rand()
    if (land === 'pine' || land === 'wild') {
      const h = 90+rand()*147, flip = rand()>.5
      if (land==='pine' || dice<.75) put('pine',x,y,h,flip)
    }
    else if (land === 'snow') {
      const h = dice<.4?24+rand()*62:98+rand()*74
      if (dice<.14 || dice>.79) put(dice<.4?'rock':'frost',x,y,h)
    }
    else if (dice<.12 && land !== 'wheat') put('pine',x,y,90+rand()*132,rand()>.5)
    else if (dice>.94) put('maple',x,y,97+rand()*131,rand()>.5)
    else if (dice<.22) put('rock',x,y,24+rand()*37)
  }
  for (let i=0; i<31000; ++i) {
    const x = rand()*WORLD.width, y = rand()*WORLD.height
    const land = biome(x,y)
    if (land === 'lake' || lakeDistance(x,y)<12 || roadDistance(x,y)<49) continue
    if (land === 'wheat' && roadDistance(x,y)>74) {
      put('wheat',x,y,29+rand()*29,rand()>.5)
    } else if (rand() < .5) {
      const type = land === 'snow' || rand() < .14 ? 'rock' : rand() < .64 ? 'flowers' : 'poppies'
      put(type,x,y,11+rand()**2*36,rand()>.5)
    }
  }
  for (let i=0; i<7500; ++i) {
    const x = rand()*WORLD.width, y = rand()*WORLD.height
    const d = roadDistance(x,y)
    if (d>47 && d<74 && lakeDistance(x,y)>4) put(rand()<.67?'flowers':'rock',x,y,7+rand()*22)
  }
  // Loose bands of firs silhouette the far bank and the edges of the valley.
  for (let i=0; i<860; ++i) {
    const x = rand() * 9100 - 2200
    const y = -110 - rand()*1230
    put('pine',x,y,80+rand()*147,rand()<.5)
  }
  objects.sort((a,b) => a.y-b.y)
  return objects
}

export function depthList(game, view, scenery) {
  const {quest:q} = game
  const items = []
  const insert = obj => {
    const p = view.project(obj)
    if (p.z<=0 || p.y<view.top || p.y>1140) return
    const h = obj.h * Math.min(1.5,p.z**.84)
    if (h < 12 || p.y-h>805 || p.x<-h || p.x>1280+h) return
    items.push({ ...obj, sx:p.x, sy:p.y, size:h, z:p.z })
  }
  for (const obj of scenery) {
    if (obj.y>view.y+view.bottom+120) break
    if (obj.y<view.y-2200 || (obj.h<60 && obj.y<view.y-1040)) continue
    insert(obj)
  }
  TOWERS.forEach((t,i) => {
    insert({ ...t, key:'tower', h:285, i, lit:q.lit.has(i) })
    if (!view.title && !q.lit.has(i) && !q.carried.has(i)) insert({ ...t.ember, key:'fire', h:63, i })
  })
  STARS.forEach((s,i) => {
    if (!view.title && !q.badges.has(i)) insert({ ...s, key:'star', h:43, i })
  })
  CAMPS.forEach(p => insert({ ...p, key:'camp', h:91 }))
  if (!q.chest) insert({ ...CHEST, key:'chest', h:69 })
  for (const wolf of game.wolves) insert({ ...wolf, key:'wolf', h:86 })
  insert({ ...game.player, key:'hero', h:132 })
  return items.sort((a,b) => a.y-b.y)
}
