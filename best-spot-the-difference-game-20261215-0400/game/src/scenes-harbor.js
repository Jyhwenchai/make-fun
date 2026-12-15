import { at, g, p, box, dot, oval, line, grad, ref, repeat, glint } from './art.js'

export const harbor = {
  name: 'Harbor at Dawn', seconds: 150, paint,
  differences: [
    { id: 'band', x: 97, y: 189, r: 35, label: 'A new lighthouse stripe!' },
    { id: 'jib', x: 305, y: 325, r: 44, label: 'The sail changed color!' },
    { id: 'bell', x: 483, y: 475, r: 33, label: 'The cat lost its bell!' },
    { id: 'gull', x: 227, y: 115, r: 32, label: 'An extra gull flew in!' },
    { id: 'window', x: 521, y: 213, r: 32, label: 'The upstairs light went out!' },
    { id: 'flag', x: 433, y: 59, r: 32, label: 'A pennant changed color!' },
    { id: 'cask', x: 156, y: 478, r: 41, label: 'One barrel rolled away!' }
  ]
}

const ink = '#3a2946', wood = '#683549', cream = '#fff1c4'
const paints = grad('sky', ['#459ace', '#92d6e4', '#ffc1a3', '#ff926a']) +
  grad('aura', ['#fffbd4', '#ffdf72/.72', '#ffae59/0'], 'radial') +
  grad('sun', ['#fffde2', '#fff5a3', '#ffdc71']) +
  grad('sea', ['#72dacc', '#259eb0', '#15557e', '#1c345c']) +
  grad('red', ['#f64c3c', '#ff7350', '#df3445', '#9d2843'], 'horizontal') +
  grad('white', ['#ffcd87', '#fff6d5', '#f7c79d', '#ad7997'], 'horizontal') +
  grad('pier', ['#f5a362', '#d36542', '#93413a']) +
  grad('fur', ['#ffb13d', '#ee6528']) +
  grad('barrel', ['#ea8946', '#ffb864', '#c96139', '#703744'], 'horizontal')

function sky(change) {
  const cloud = p('M-99 8Q-97 -1 -69 1Q-67 -15 -44 -10C-33 -46 9 -42 20 -18Q49 -27 54 -4Q82 -6 99 8Q37 16 -99 8', '#ffae95') +
    p('M-97 7Q-96 1 -69 1Q-67 -15 -44 -10C-33 -46 9 -42 20 -18Q49 -27 54 -4Q82 -6 94 6Q62 -2 43 4Q29 -13 12 -3Q-14 -31 -40 -5L-51 -2Q-73 6 -97 7', '#fff2cd') +
    line('M-64 17H23M37 14H76', '#ffefc1', 3)
  const gull = p('M-21 -6Q-7 -9 0 1Q8 -12 21 -9Q9 -5 1 7L-2 7Q-10 -2 -21 -6Z', ink) +
    line('M-20 -8Q-7 -11 0 -1Q9 -13 20 -11', '#fff8db', 2.3)
  return box(0, 0, 600, 310, 0, ref('sky')) +
    dot(311, 211, 198, ref('aura')) +
    g('translate(311 212)', repeat(18, i => at(0,0,
      p('M-4 -63L-14 -233L12 -233L5 -63Z', '#fff7be'), 1, 20*i)), 'opacity=".14"') +
    dot(311, 211, 64, ref('sun'), '#fffbcc', 3) +
    at(18, 79, cloud, .82) + at(202, 166, cloud, .65) + at(582, 90, cloud, 1.2) +
    at(449, 148, cloud, .89) + at(109, 226, cloud, 1.6) +
    line('M210 210h59m-14 8h30m62 -32h76m-86 8h35m-88 57h56', '#fff3b3', 4) +
    at(173, 90, gull, .72, -8) + (change('gull') ? at(227, 119, gull, .94, 12) : '') +
    at(288, 139, gull, .63, -12) + at(369, 103, gull, .76, 4) +
    p('M0 239L101 210L151 232L190 225L238 249L269 259L310 269L352 250L393 249L431 220L490 232L600 195V326H0Z', '#b97991') +
    p('M0 231L140 245L180 254L234 264L274 275L307 281L360 266L400 264L516 236L600 219V321H0Z', '#735683')
}

function pennants(change) {
  const colors = ['#ea4440','#ffd046','#219b9d','#ff7549','#ffce42','#2492b7']
  const y = x => 62 - (x - 300) ** 2 * .00095
  return line('M-20 -35Q300 159 620 -35', ink, 3.5) + repeat(14, i => {
    const x = 431 + 42 * (i-10)
    const color = i === 10 && change('flag') ? '#1c91ae' : colors[i % colors.length]
    return at(x, y(x), p('M-16 0L-3 36L16 0Z', color, ink, 1.6) +
      line('M-13 4H13M-11 9L-4 27', '#fff5cd', 1.6) + dot(0, 0, 2, '#fff4a8'), 1, (300-x)*.102)
  })
}

function house(x, base, width, color, roof, floors, change = false) {
  const h = 41*floors + 8
  return at(x, base,
    box(-27, -h, 60, h, 0, color, ink) +
    p(`M17 ${-h}H34V0H17Z`, '#a45763') +
    box(-19, -h-27, 9, 27, 0, ink) + box(-21, -h-29, 13, 5, 1, roof, ink) +
    p(`M-34 ${-h+2}l28 -27h25l21 27Z`, roof, ink, 3) +
    line(`M-31 ${-h-1}l25 -23h23`, '#ffba74', 3) +
    repeat(4, i => line(`M${-21+12*i} ${-h-4}l8 -12`, wood, 1.7)) +
    line(`M-23 ${-h+3}H30`, '#773347', 3) +
    repeat(floors,i=>line(`M-27 ${-h+37+41*i}h59`,wood,1.5)) +
    repeat(floors, i => repeat(2, j => {
      const lit = !(change && !i && j === 1)
      return at(-14 + 22*j, -h + 20 + 41*i,
        box(-8,-11,16,23,3,lit ? '#ffdc62' : '#365476', ink, 2.6) +
        line('M-7 -2H7M0 -9V10', lit ? '#a35441' : ink, 1.8) +
        line('M-10 13H10', cream, 3))
    })), width/60)
}

function shore(change) {
  const fir = p('M0 0L1 -62Q16 -44 13 -3Z', '#1d5160', ink) +
    p('M0 -62L-16 -6L1 -8Z', '#35716b')
  return repeat(8, i => at(340 + i*39, 300, fir, 1+i%4*.42)) +
    repeat(6, i => house(369+i*45, 293 - i*10, 38, i%2 ? '#f6a272' : '#e8c49b', '#a53e50', 2+i%2)) +
    house(400, 297, 46, '#e98858', '#99334c', 2) + house(448, 298, 55, '#ffc371', '#c83c45', 2) +
    house(511, 297, 72, '#f19273', '#b53a54', 2, change('window')) +
    house(587, 295, 77, '#f9ca89', '#cd4142', 3) +
    repeat(3,i=>at(427+51*i,257-i%2*11,
      box(0,0,27,8,2,'#86424a',ink,1.5) +
      repeat(6,j=>dot(j*5,-1-j%2*4,4,j%3?'#358469':'#ff5573',ink,1.1)))) +
    line('M344 295L480 302M390 293v10m35 -9v11m30 -9v11',ink,4) +
    repeat(4, i => at(551 + i*20, 306, fir, 1.45 - i*.23)) +
    p('M344 306L366 290L403 288L414 275L440 272L457 281L513 289L528 275L582 264L600 271V322H344Z', '#244359', ink) +
    p('M0 219L43 243L85 251L130 254L178 272L194 290L240 304H0Z', '#35435e') +
    repeat(4, i => at(5+18*i, 280, fir, 1.55 - i*.2))
}

function lighthouse(change) {
  return at(97, 0,
    line('M0 51V85', ink, 3) + dot(0, 51, 4, '#ffcb59', ink) +
    box(-20, 101, 40, 44, 0, '#fa8040', ink, 3) +
    p('M-29 104Q-24 91 -1 77Q22 87 29 104Z', ref('red'), ink, 3) +
    line('M-20 99Q-11 88 -3 86', '#ffa56b', 4) +
    dot(0, 121, 39, ref('aura')) + dot(0, 121, 11, '#fffcd1') +
    line('M-20 105V140M20 105V140M-10 106V139M10 106V139M-24 105H24', ink, 3) +
    p('M-22 143H22L39 278H-39Z', ref('white'), ink, 3.4) +
    p('M-26 176Q0 171 26 176L30 205Q0 199 -30 205Z', change('band') ? '#237d9b' : ref('red'), ink, 1.5) +
    p('M-33 230Q0 225 33 230L37 258Q0 252 -37 258Z', ref('red'), ink, 1.5) +
    p('M-23 148H23L25 163Q-9 154 -24 161Z', '#a65758') +
    line('M-31 139V126H31V139M-22 128V138M-10 128V138M0 128V138M10 128V138M22 128V138', ink, 2.8) +
    box(-34, 139, 68, 10, 3, '#41506a', ink, 3) + line('M-30 141H30', '#ffc789') +
    box(-8, 209, 11, 15, 5, '#345e72', ink) + line('M-5 213V218', '#ffdf79', 3) +
    box(-9, 258, 17, 20, 7, ink)) +
    house(151, 277, 51, '#fff3c1', '#ed5345', 1) +
    p('M-5 263L24 245L53 253L75 264L126 269L167 279L195 286L215 303L225 313H-5Z', '#23646c', ink, 2.5) +
    repeat(10, i => at(7+22*i, 279+3.6*i, p('M-22 4L-6 -15L11 -16L28 4L1 8Z', i%2 ? '#434870' : '#313456', ink) +
      p('M-6 -14L10 -16L22 -2L9 -8Z', '#a66b78'), 1.1)) +
    line('M0 305q25 -8 42 2t34 0t45 1m9 0q19 -6 33 0t38 1h18', '#92e7da', 4)
}

function water(rand) {
  return box(0, 303, 600, 297, 0, ref('sea')) +
    repeat(106, i => {
      const y = 307 + i*1.6
      const x = rand()*600, size = rand()*31 + 9
      return oval(x,y,size, .7+rand()*1.9, ['#d1f9db','#3a82a2','#7ae4d0','#1f6b93'][i%4])
    }) +
    repeat(29, i => oval(313+(rand()-.5)*80, 305+i*3, 7+rand()*33, 1.6, i%3 ? '#ffcb73' : '#fffdd3')) +
    repeat(23, i => at(rand()*590, 315+rand()*135,
      line('M-17 1Q-8 5 0 -1Q8 4 16 1', '#a6f6e4', 2.5), .5+rand()*.9)) +
    repeat(11, i => glint(rand()*600, 319+rand()*129, .34+rand()*.41))
}

function boat(x,y,size,main,jib,inlay) {
  return at(x,y,
    oval(0,8,86,7,'#135a78') + oval(-9,18,44,3,'#34798f') +
    line('M-70 13H-25M10 15H51M-40 21H17', '#ffb477', 2.4) +
    line('M-72 -16L-8 -150L69 -12M-78 -13H79', ink, 2) +
    line('M-8 -16V-153', ink, 5.5) + line('M-9 -16V-151', '#ffba6d', 2) +
    p('M-6 -153q19 -5 35 8q-18 0 -35 7Z', '#f44a30', ink) +
    p('M-14 -136Q-76 -70 -76 -33L-14 -27Z', main, ink, 2.6) +
    p('M-18 -124Q-63 -74 -69 -44L-18 -37Z', '#fff5cf') +
    line('M-43 -86Q-39 -71 -19 -68M-58 -61Q-47 -51 -19 -51','#eb9360', 2) +
    p('M-1 -130Q49 -88 63 -37L-1 -27Z', jib, ink, 3) +
    (inlay ? p('M3 -95L34 -84Q48 -65 58 -43L4 -36Z',inlay,ink,1.6) +
      line('M9 -91L31 -82M7 -41L49 -47',cream,2.5) : '') +
    line('M4 -118Q39 -83 56 -43L5 -35', '#ffe593', 3.5) +
    p('M4 -112Q19 -74 14 -41L5 -40Z', '#fff7c0') +
    box(-31,-24,52,13,3,cream,ink) + line('M-23 -19H-17M-6 -19H1M10 -19H15', ink, 5) +
    p('M-82 -16Q-15 -9 82 -20L64 3Q-19 13 -64 4Z', '#b33147', ink, 3) +
    p('M-75 -14Q-23 -7 77 -17L68 -6Q0 3 -68 -4Z', '#fff1ca') +
    repeat(5,i => dot(-47 + i*22, -7 - (i-2)**2*.48, 3.5, ink)) +
    line('M-94 4Q-80 -1 -72 5T-42 7M28 7Q47 4 61 5T91 1', '#fff9d2', 3),size)
}
function cask(x,y,s) {
  return at(x,y,
    oval(1,51,45,10,wood) +
    p('M-36 -43Q-51 6 -36 45Q0 63 36 45Q51 6 36 -43Z',ref('barrel'),ink,3) +
    line('M-24 -39Q-33 10 -24 48M-8 -39Q-12 5 -8 52M9 -39Q15 6 9 50M23 -41Q34 -4 24 46',wood) +
    repeat(2,i=> at(0,-25+48*i,
      p('M-41 -6Q0 5 41 -6V4Q0 15 -41 4Z','#496078',ink) +
      line('M-38 -4Q-10 2 16 0','#a8dbcd') + dot(24,4,2,cream))) +
    oval(0,-43,36,8,'#ffc26c',ink,3) + oval(0,-43,28,4,wood),s)
}

function cat(change) {
  const outline = '#542c39'
  const tail = 'M32 -4C102 16 92 -78 64 -56Q55 -47 72 -37'
  return at(483,472,
    line(tail,outline,28) + line(tail,'#f28532',21) +
    line('M57 -8L64 9M70 -22L85 -11M74 -34L89 -35','#b54129',8) +
    line('M66 -55Q56 -48 70 -39',cream,18) +
    p('M-22 -22Q-46 -2 -34 27H37Q50 -1 20 -26Z',ref('fur'),outline,3) +
    p('M0 -20Q-22 -10 -16 27H20Q19 0 0 -20Z',cream) +
    p('M-38 -18Q-54 -32 -42 -84L-17 -69Q0 -74 19 -68L43 -80Q54 -35 38 -19Q2 4 -38 -18Z',ref('fur'),outline,3.3) +
    p('M-39 -74L-25 -63L-42 -51ZM39 -71L25 -61L42 -50Z','#fd8c80',outline,1.5) +
    p('M-18 -68Q-14 -53 -9 -56L-9 -70L-4 -70Q-1 -46 4 -54L5 -70L11 -69Q9 -52 16 -56L20 -67Z','#b8442e') +
    p('M-46 -39l14 5l-13 3l13 6l-9 2ZM45 -39l-14 4l14 3l-13 6l10 2Z','#a83928') +
    p('M-31 -23Q-18 -25 -10 -36Q0 -45 11 -35Q21 -25 34 -23Q8 4 -31 -23Z',cream) +
    [-1,1].map(d => g(`scale(${d} 1)`,
      oval(20,-42,8.8,10,ink) + dot(18,-46,3.2,'#fff') + oval(23,-31,6,3,'#fc8663') +
      line('M33 -28L56 -33M34 -22L53 -19',outline,2.2) +
      oval(23,23,14,9,cream,outline,2.5) + line('M19 30v-6m7 6v-5','#e89e79'))).join('') +
    p('M-5 -33Q0 -36 5 -33L0 -28Z','#bc4d52',outline,1.7) +
    line('M0 -29Q-4 -21 -10 -27M0 -29Q5 -21 10 -27',outline,2.5) +
    p('M-27 -12Q0 -3 28 -13L25 -4Q0 6 -24 -3Z','#16a6bb',ink,2.5) +
    (change('bell') ? '' : dot(0,3,11,'#ffcf35',ink,2.5) + dot(-3,0,3,'#fff9be') +
      dot(1,7,2.8,wood) + line('M1 7v6',wood,2)))
}

function pier(change,rand) {
  const post = box(-14,-38,28,99,5,'#88433f',ink,3) + oval(0,-37,14,6,'#ffb368',ink) +
    repeat(3,i=>line(`M-14 ${-21+6*i}l28 4`,'#ffc073',4))
  const crate = box(-67,0,134,108,3,ref('pier'),ink,4) +
    repeat(5,i=>box(-57+23*i,9,22,84,0,'none',wood)) +
    p('M-59 15l8 -8l108 78l-9 10Z','#f8904a',wood) +
    repeat(4,i=>dot(i%2?59:-59,i<2?6:97,3,ink))
  const light = oval(0,-50,13,17,'none',ink,4) +
    p('M-18 -45H18L22 0H-22Z','#ffae37',ink,3) +
    dot(0,-22,55,ref('aura')) + oval(0,-19,10,17,cream) +
    p('M-23 -42L-11 -58H11L23 -42Z','#63516a',ink,3) +
    line('M-14 -42L-15 0M14 -42L15 0',ink,3) + box(-26,-1,52,10,2,'#52506a',ink,3)
  return at(36,420,post) + at(564,402,post) +
    line('M36 419Q114 523 207 445M564 400Q495 468 391 442',ink,8) +
    line('M36 418Q114 522 207 444M564 399Q495 467 391 441','#ed9c51',4) +
    p('M-5 452L610 428V606H-5Z',ref('pier'),ink,4) +
    repeat(5,i=> at(0,458+36*i, line('M0 0L610 -24',wood,4)+line('M0 3L610 -21','#ffc280',2)+
      repeat(6,j=>line(`M${j*113+(i%2)*48} ${-4.5*j}l-3 30`,wood,2)))) +
    repeat(49,i=>at(rand()*610,459+rand()*141,
      line('M-18 0Q6 -3 24 0',i%3?'#ffb66e':'#803640',1.5),.6+rand()*.55)) +
    at(-1,470,crate,.86) + (change('cask') ? '' : cask(156,476,.60)) +
    cask(79,503,1.2) + at(76,435,light,.96) +
    at(598,468,crate,.8) + at(488,499,crate) +
    oval(491,505,64,7,wood) + cat(change) +
    at(495,544,p('M-29 0Q-9 -22 11 -5L25 -14V14L11 5Q-9 22 -29 0Z',wood) +
      dot(-17,-2,3,'#ffb059')+line('M-10 -6Q-4 0 -10 6','#ffb059',2.5),.9,-9) +
    repeat(5,i=>oval(176,570-i*5,56-i*2,15,'none',ink,8)+oval(176,570-i*5,56-i*2,15,'none','#f7ad59',5)) +
    at(370,527,post) + at(12,551,post) +
    line('M-10 536Q156 654 369 505Q526 634 611 518',ink,13) +
    line('M-10 536Q156 654 369 505Q526 634 611 518','#ffb65e',7) + at(574,564,light,.84)
}

function wharf() {
  const float = dot(0,0,39,'none',ink,25) + dot(0,0,39,'none','#f34732',19) +
    repeat(4,i=>at(0,0,p('M-12 -46Q0 -50 12 -46L7 -29Q0 -31 -7 -29Z',cream,ink,2),1,i*90)) +
    line('M-40 -8Q-38 -24 -26 -30M18 36Q25 32 30 28','#ffbb70',3)
  const bottle = p('M-8 -44H8V-26Q19 -18 18 -12V16Q0 22 -18 16V-12Q-18 -18 -8 -26Z','#359e95',ink,3) +
    box(-11,-2,23,16,2,'#f8cd8e',ink,1.6)+dot(0,6,5,'#e4553b')+
    box(-7,-53,14,10,2,'#f0974d',ink)+box(-11,-45,22,7,3,'#59e2c4',ink) +
    line('M-12 -9v-5l7 -9M-5 -29v-6','#a5ffd4',3)
  return oval(291,526,49,7,'#8b434a')+at(286,512,bottle,.94,11) +
    at(31,552,float,1.06,19) +
    at(223,502,p('M-21 0L-6 -5L1 -21L7 -5L24 -2L9 6L13 21L0 12L-14 21L-9 6Z','#f65a41',ink,2) +
      dot(0,1,4,'#ffbc63')+line('M-14 0l5 -1M1 -13v4M5 8l3 5',cream,2),.83,-21)
}

function paint(change, rand) {
  return `<defs>${paints}</defs>` + sky(change) + shore(change) + water(rand) +
    lighthouse(change) + pennants(change) +
    boat(406,346,.49,'#168995','#ffb531') + boat(71,380,.65,'#f8b648','#ef5540') +
    boat(273,394,1.08,'#f67341','#248ab0',change('jib') ? '#e74c47' : '#20a7b9') +
    pier(change,rand) + wharf()
}
