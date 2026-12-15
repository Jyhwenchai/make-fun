import { at, g, p, box, dot, oval, line, grad, ref, repeat, glint } from './art.js'

export const market = {
  name: 'Night Market', seconds: 180, paint,
  differences: [
    { id: 'lamp', x: 109, y: 109, r: 31, label: 'A lantern changed color!' },
    { id: 'sign', x: 193, y: 311, r: 32, label: 'A different shop seal!' },
    { id: 'stripe', x: 436, y: 237, r: 34, label: 'The awning lost a stripe!' },
    { id: 'basket', x: 386, y: 464, r: 35, label: 'Flowers in the basket!' },
    { id: 'star', x: 304, y: 53, r: 30, label: 'A star winked out!' },
    { id: 'apple', x: 76, y: 434, r: 31, label: 'Someone took an apple!' },
    { id: 'tail', x: 534, y: 159, r: 39, label: 'The cat flicked its tail!' },
    { id: 'hat', x: 279, y: 367, r: 30, label: 'A new hat in the crowd!' },
    { id: 'dumpling', x: 548, y: 403, r: 30, label: 'One more dumpling!' }
  ]
}

const ink = '#201736', brass = '#ffc261', lilac = '#9273b5', peach = '#ffab79'
const paints = grad('sky', ['#171749','#473788','#b6568e','#ff975e']) +
  grad('road', ['#ffa657','#b65775','#593565','#262042']) +
  grad('red', ['#ff9960','#ff4039','#c81445'],'radial') +
  grad('gold', ['#fff8aa','#ffba2e','#fa5b2e'],'radial') +
  grad('aqua', ['#ccf788','#27cfab','#138296'],'radial') +
  grad('halo', ['#ffba4f/.85','#ff8025/0'],'radial') +
  grad('haze', ['#fbe5f5/.52','#fa9b7b/0'],'radial') +
  grad('cedar',['#e37938','#a73135','#672141']) +
  grad('cherry',['#ff7048','#ec2e31','#a9123c']) +
  grad('citrus',['#ffdf47','#ff940f','#ec5527'])

function pagoda(x, y, s) {
  return at(x,y, line('M0 25V-26',ink,3) + repeat(4,i=>dot(0,-5*i,5-i,ink)) +
    repeat(4,i=>at(0,i*45,
      box(-29,8,58,46,0,'#462153',ink) +
      repeat(5,k=>box(-25+k*11,22,6,14,1,k%2?'#ff9763':'#ffce58')) +
      p('M-57 8Q-32 15 0 -9Q30 15 57 8L42 22H-42Z',ink) +
      line('M-49 14Q-11 23 31 16L48 14','#ac5484',2.4),.72+.13*i)),s)
}

function town(change,rand) {
  return box(0,0,600,360,0,ref('sky')) +
    repeat(68,i=>dot(600*rand(),185*rand(),rand()*1.35+.4,i%2?'#ffe89a':lilac)) +
    dot(359,58,94,ref('haze')) + dot(359,58,31,'#fff5bb') + dot(365,53,26,'#ffedab') +
    dot(371,40,6,'#fbdc98') + dot(348,64,4,'#fbdc98') + dot(357,72,2,'#fbdc98') +
    (change('star')?'':glint(304,53,1.2,brass)) +
    [[64,18],[266,85],[209,22],[186,109],[394,29],[434,98],[536,56],[334,132]]
      .map(([x,y])=>glint(x,y,.72)).join('') +
    line('M266 124h84m-20 -7h86m-262 41h82m97 30h134','#c974aa',3) +
    repeat(19,i=>at(i*34,353,
      box(-20,-140,38,140,0,'#63356a') +
      repeat(12,j=>box(-14+10*(j%3),-130+21*Math.floor(j/3),5,10,1,j%4?'#f79a68':'#391c4d')),
      .65+rand()*.56)) + pagoda(260,188,.86) + pagoda(345,236,.56) +
    pagoda(406,123,1.25) +
    [0,1].map(side=>g(side?'translate(600 0) scale(-1 1)':'translate(0 0)',
      repeat(6,i=>at(205-i*43,358-i*4,
        box(-24,-193,70,195,0,i%2?'#592056':'#733052',ink) +
        repeat(12,j=>box(-20+j%4*16,-183+Math.floor(j/4)*36,11,24,1,j%5?'#ff9451':'#a53d51',ink)) +
        p('M-46 -190L-14 -225L30 -211L73 -185L41 -187V-174L-23 -184Z','#25193f',ink,3) +
        line('M-37 -191L-10 -220L31 -207L62 -190','#955993',3) +
        line('M-25 -152L52 -145M-24 -120L53 -111',ink,6),.54+i*.19)))).join('')
}

function lantern(x,y,s,tone) {
  return at(x,y, dot(0,0,56,ref('halo')) +
    line('M0 20V48',brass,3) + p('M-2 35L-5 52H5L2 35Z','#ed4740',ink,1) +
    box(-12,-34,24,65,3,'#491d3d',ink) +
    box(-22,-27,44,52,18,ref(tone),ink,2.6) +
    repeat(5,i=>line(`M-19 ${i*8-17}q19 5 38 0`,'#852437',1.3)).replaceAll('<path','<path opacity=".62"') +
    line('M-10 -26H10M-9 25H9','#ffe17e',2.7) +
    line('M-14 -13Q-11 -20 -6 -20','#fff5a9',3.5) + dot(1,33,4,brass,ink,1.2),s)
}

function strings(change) {
  const heights = [32,74,112,139,153,151,137,114,79,38]
  const colors = ['gold','red','gold','aqua','red','gold','red','aqua','gold','red']
  return line('M0 90Q300 334 600 90M0 46Q300 265 600 46',ink,3) +
    repeat(27,i=>{
      const x = 4+23*i, y = 212-.00136*(x-300)**2
      return dot(x,y,12,ref('halo'))+dot(x,y,3.6,i%3?'#fff5a3':'#ff7462')
    }) +
    line('M0 -18Q300 240 600 -18', ink,4) +
    heights.map((h,i)=>{
      const x=51+58*i, y=111-129*((x-300)/300)**2
      return line(`M${x} ${y}V${h+34}`,ink,2.5) + dot(x,y,3,brass,ink,1.3) +
        lantern(x,h+34, i===0||i===9?1.14:1-.044*Math.min(i,9-i),
          i===1&&change('lamp')?'aqua':colors[i])
    }).join('')
}

function street(rand,change) {
  const person = (coat,hair) => oval(0,0,13,17,hair,ink,2) +
    p('M-2 12Q-22 14 -22 45L-19 69L-5 71L-2 55L3 71L20 69Q25 18 8 13Z',coat,ink) +
    line('M-17 24Q-8 16 9 17',peach,2) + line('M-10 39V62',ink,2) +
    line('M-9 44H10','#b65e67',6)+line('M-8 43H9',peach,1.2)+
    dot(0,31,5,'none','#f07868',1.3) + dot(0,31,2,brass)
  return box(0,348,600,252,0,ref('road')) +
    repeat(115,i=>{
      const x=rand()*600, y=354+246*rand()
      return box(x-18,y,11+rand()*48,(y-310)*.038,4,['#8c3e6a','#ffa359','#463061','#cf5e54'][i%4])
    }) +
    repeat(9,i=>at(232+i*19,339+i%4*6,person(i%2?'#5f2b5d':'#35224a','#402550'),.49+i%4*.08)) +
    at(324,358,person('#9e3852','#302247'),1.2) +
    at(356,390,person('#44234d','#28183b'),1.6) +
    at(279,376,person('#37335f','#30193a'),1.15) +
    (change('hat') ? at(279,367,p('M-24 2L0 -15L24 2Q0 8 -24 2Z','#ffc36c',ink,2.6)) : '') +
    at(240,410,person('#482148','#291931')+dot(0,-18,9,ink),1.7)
}

function awning(change,right) {
  const hue=right?'#167e85':'#c92642', light=right?'#51cbba':'#ff5546'
  return at(right?385:-22,201,
    box(9,0,213,23,3,ref('cedar'),ink,4) +
    repeat(8,i=>{
      const x=i*33, colored=i%2
      const stripe = colored && !(right&&i===1&&change('stripe'))
      const a=x*.754+14
      return p(`M${a} 11h25L${x+33} 61H${x}Z`,stripe?light:'#ffcf80',ink,1.8) +
        line(`M${a+5} 15l${x-a+1} 39`,stripe?hue:'#ffebac',2.6) +
        line(`M${x+7} 57h22`,stripe?hue:'#ff9955',2.2) +
        p(`M${x} 61h33v12q-3 18 -17 17q-14 -1 -16 -17Z`,colored?hue:'#ffab58',ink,2.5) +
        dot(x+16,76,3,colored?brass:'#ea7539')
    }))
}

function roofCat(change) {
  return at(493,181,
    line(change('tail')?'M18 11Q66 14 45 -12Q31 -24 32 -6':'M19 12Q63 15 49 -26Q41 -46 36 -29',ink,12) +
    p('M-20 19Q-28 -4 -14 -12Q-29 -20 -22 -52L-10 -42Q0 -47 11 -42L23 -53Q30 -24 13 -13Q29 0 19 19Z','#302141',ink,3) +
    p('M-18 -43l8 5l-9 4ZM18 -44l-8 7l10 4Z', '#cb5868') +
    repeat(2,i=>oval(i?10:-10,-29,6,7,brass)+oval(i?10:-10,-29,2,5,ink)) +
    line('M-15 -11Q0 -6 15 -11M-24 15H-13M11 15H22','#f65844',6) + dot(1,-6,4,'#ffd956'))
}

function shopSign(change) {
  return at(193,311,
    line('M-19 -24v-29M19 -24v-29',ink,4) +
    dot(0,0,34,ref('cedar'),ink,4)+dot(0,0,28,'#482045',brass,2) +
    (change('sign') ?
      repeat(5,i=>at(0,0,oval(0,-11,6,10,brass),1,i*72)) + dot(0,0,6,'#ed473a') :
      p('M-22 0Q-8 -21 9 -5L20 -12V12L9 5Q-9 21 -22 0Z',brass) + dot(-11,-2,3,ink)))
}
function fruitCrate(x,y,kind,change) {
  const apple = kind==='cherry'
  return at(x,y,box(-55,-27,110,99,3,'#542441',ink,3) +
    repeat(12,i=>{
      if(apple && i===2 && change('apple')) return ''
      return at((i%4-1.5)*25,Math.floor(i/4)*17-29,
        oval(0,0,14,13,ref(kind),ink,1.7) + line('M-6 -8l-3 3','#fff391',2.8) +
        (apple?line('M0 -10l-2 -8',ink,2.6)+p('M-2 -13Q0 -23 11 -19Q6 -10 -2 -13Z','#94bd40',ink,1.3):''),1,i%2?-8:10)
    }) +
    repeat(2,i=>box(-58,14+27*i,116,25,1,ref('cedar'),ink,3)+line(`M-52 ${19+27*i}h94`,peach)) +
    box(-25,23,50,30,2,'#ffdc85',ink,2.6) +
    line('M-16 30H-5L-9 45M1 38H16M8 31V44',ink,3) +
    repeat(4,i=>dot(i%2?-48:48,i<2?27:53,2.6,ink)))
}

function cooking(change) {
  const steam = line('M0 0C-22 -21 22 -28 1 -48S-9 -73 2 -79','#ffe8bc',4)
  const bun = p('M-15 4Q-17 -7 -2 -17Q15 -11 15 5Q9 13 -7 11Q-16 10 -15 4Z','#ffe1a3',ink) +
    line('M-7 -7L-3 -12L0 -6L3 -12L7 -7','#d16447',2)
  return g('translate(0 0)',at(443,382,steam,.8) + at(469,371,steam,.52) + at(558,381,steam,1.23),'opacity=".75"') +
    at(458,384,
      oval(0,3,44,12,'#ffa62b',ink,3) +
      repeat(4,i=>oval(-24+16*i,2,8,5,'#8dc63f',ink,1.3)) +
      line('M23 -1L45 -44M29 0L55 -39',brass,4) +
      p('M-45 2Q0 22 45 2Q37 31 11 34H-10Q-37 30 -45 2Z','#f64b3c',ink,3) +
      line('M-30 19Q0 30 30 19',brass,4)) +
    box(508,390,111,54,5,'#ad4642',ink,2.5) +
    at(523,397,bun) + at(579,397,bun) + (change('dumpling')?at(550,402,bun):'') +
    oval(562,421,57,10,brass,ink) +
    box(505,416,115,32,3,ref('cedar'),ink,3) + line('M509 423H597M509 437H600',brass,2.5)
}

function bicycle(change) {
  const wheel = dot(0,0,41,'none',ink,9)+dot(0,0,37,'none','#ffb982',2.2) +
    repeat(9,i=>at(0,0,line('M-36 0H36','#dda8a2',1.6),1,i*20)) + dot(0,0,6,brass,ink)
  const tubes = 'M408 537L432 464H448M424 490L462 540L506 476L523 537L462 540M500 461L523 537M424 489L506 480'
  return oval(467,581,112,7,ink) +
    at(408,537,wheel)+at(523,537,wheel) + line(tubes,ink,9) + line(tubes,'#40caca',4.5) +
    dot(462,540,13,'#e56b40',ink,3) + line('M462 540l8 16h9',brass,4) +
    box(482,453,42,11,5,ink,'#ea7058') + line('M448 464h-15M526 481H566',ink,7) +
    (change('basket') ? repeat(5,i=>at(365+i*10,469-i%3*6,
      line('M0 0l6 23','#74b554',4)+dot(0,0,8,i%2?brass:'#ef5255',ink)+dot(0,0,3,'#fff9ae'))):'') +
    p('M357 479H423L413 509H369Z','#df7440',ink,3) +
    repeat(4,i=>line(`M${369+14*i} 482l${6-4*i} 23`,woodColor,3)) +
    line('M364 486H416M368 496H414','#ffbf61',3)
}
const woodColor = '#923544'

function counter() {
  // Narrow curtains catch the light behind the bowls.
  const curtain = repeat(4,i=>at(419+i*46,283,
    p('M-21 0H21L22 45L-20 43Z',i%2?'#8e344b':'#592442',ink,2.4) +
    line('M-16 37H15',peach,1.6) + dot(0,20,9,'none',brass,1.7) +
    p('M-5 16H6Q3 29 -5 16Z',brass)))
  const skewers=repeat(4,i=>at(136+i*13,398,line('M0 0v-51',brass,3) +
    repeat(3,k=>dot(0,-44+k*10,6,['#fd7246','#ffe8ad','#9fbb5a'][k],ink,1.5)),1,4*i-4))
  return curtain + box(0,380,201,7,0,ref('cedar'),ink,2.5) + skewers +
    box(124,391,64,29,4,ref('cedar'),ink,3) + line('M129 397H182',brass,2) +
    repeat(3,i=>at(19+i*36,405,oval(0,-7,16,5,brass,ink,2) +
      p('M-17 -8Q0 0 17 -8L11 12H-10Z',i%2?'#de3655':'#1e9699',ink,2) +
      dot(0,3,4,'#ffdf85')))
}

function edgeDetails() {
  const sprig = repeat(7,i=>at(0,0,
    p('M0 0Q-31 -26 -3 -71Q10 -48 0 0Z',i%2?'#248b82':'#83a349',ink,2) +
    line('M-3 -13l-1 -39','#ffd552',1.6),.82+i%3*.22,i*23-70))
  return at(23,595,sprig) + at(606,556,sprig,.85) +
    repeat(3,i=>at(90+i*24,569+i%2*9,
      dot(0,0,15,ref('citrus'),ink,2)+p('M0 -14q4 -14 16 -6q-5 10 -16 6','#68ae65',ink))) +
    at(582,513,lantern(0,0,1.08,'gold')) + line('M582 478V447',ink,3) +
    repeat(6,i=>glint(273+(i%3)*27,460+i*22,.4,peach))
}

function stalls(change) {
  return [-12,202,399,586].map((x,i)=>at(x,237,
    box(i%2?-200:0,0,211,253,0,'#39152d') +
    box(-8,-52,17,320,0,ref('cedar'),ink,3))).join('') +
    dot(112,369,148,ref('halo')) + dot(515,350,145,ref('halo')) +
    repeat(8,i=>at(7+26*i,369,box(-10,-15,20,31,4,'#99333d',ink)+
      box(-9,-17,18,18,3,i%2?'#e58243':'#eea558',ink)+dot(0,-9,5,'#c3453f'))) +
    repeat(2,i=>at(i?385:-15,418,box(0,0,229,148,2,ref('cedar'),ink,4)+
      repeat(7,j=>line(`M${j*34} 10v135`,'#622348',3)) +
      box(-4,0,238,13,1,'#ffc36f',ink,3))) +
    counter() + cooking(change) + roofCat(change) + awning(change,false) + awning(change,true) +
    repeat(4,i=>lantern(15+40*i,311,.65,i%2?'gold':'red')) +
    shopSign(change) + lantern(597,307,.94,'red') +
    fruitCrate(63,463,'cherry',change) + at(182,495,fruitCrate(0,0,'citrus',change),1,-8) +
    bicycle(change) + edgeDetails()
}

function paint(change,rand) {
  return `<defs>${paints}</defs>`+town(change,rand)+street(rand,change)+strings(change)+stalls(change)
}
