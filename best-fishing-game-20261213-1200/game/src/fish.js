import { icon } from './spots.js';

// Spot weights are shallows, pier, channel. Time and range are preferred,
// with a smaller chance of straying into adjacent water. The mouth is the
// hook position in each 220 × 120 illustration.
function species(name, stars, kg, cm, price, fight, spots, hours, bait, range, colors, mouth) {
  return { name, stars, kg, cm, price, fight, spots, hours, bait, range, colors, mouth };
}
export const fish = [
  species('Sunveil Koi', 3, [2.8,10], [49,91], 13, .67, [5,9,1], [0,4], 1, 1, ['#ad2530','#ff7c25','#ffe897'], [10,61]),
  species('Reedcrest', 1, [.55,2.1], [24,42], 9, .16, [36,17,0], [0,1,3], 0, 0, ['#164d49','#88b447','#ffe69a'], [13,62]),
  species('Opal Dace', 1, [.23,.95], [15,29], 14, .05, [48,10,0], [1,2], 0, 0, ['#2666a7','#6ae6de','#ffe7d0'], [11,58]),
  species('Ink Whisker', 2, [1.6,6.4], [39,82], 9, .48, [0,24,36], [3,4], 0, 2, ['#292d68','#887cc0','#ffc2a6'], [12,65]),
  species('Ribbon Eel', 2, [1,4.9], [63,131], 12, .52, [5,14,22], [0,4], 2, 1, ['#174465','#24b7ad','#f7f28e'], [8,54]),
  species('Petal Trout', 2, [1.2,4.5], [31,62], 10, .35, [11,25,12], [1,2,3], 1, 1, ['#932b53','#fa7993','#ffe69f'], [13,59]),
  species('Cloud Carp', 1, [1.1,3.8], [29,58], 7, .29, [20,28,8], [0,2], 1, 1, ['#4a5786','#8dbae0','#ffecc4'], [14,63]),
  species('Pearlback', 3, [4.1,11.5], [66,120], 10, .76, [0,3,10], [0,1], 1, 2, ['#18606c','#75d1cc','#fffadf'], [8,65]),
  species('Squall Gar', 3, [3.5,9.3], [67,125], 12, .72, [2,5,10], [2,3], 0, 2, ['#293963','#4879b4','#eed95e'], [6,65]),
  species('Starwing Ray', 4, [6,14.2], [70,154], 14, .86, [0,1.5,4], [0,4], 2, 2, ['#402979','#ba71ed','#ffc19f'], [14,55]),
  species('Gilt Regent', 4, [5.2,13.7], [60,117], 16, .88, [1.3,3,1], [0,3], 1, 1, ['#b74225','#ffb01f','#fffbb3'], [7,42]),
  species('Night Beacon', 5, [8,17.8], [89,169], 20, 1, [0,0,4.5], [4], 2, 2, ['#222055','#294aa1','#79ffea'], [29,70]),
];
export const rarity = ['','Common','Uncommon','Rare','Mythic','Legendary'];
export const stars = n => `<span class="stars" aria-label="${n} stars">${icon('star',18).repeat(n)}</span>`;
export const art = (id, locked = false) => `<svg class="fish-art ${locked ? 'locked' : ''} ${fish[id].stars >= 3 ? 'rare' : ''}" viewBox="0 0 220 120" aria-hidden="true">
  <use href="#${locked ? 'shadow' : 'fish'}${id}"/></svg>`;

const path = (d, fill, attrs = '') => `<path fill="${fill}" d="${d}" ${attrs}/>`;
const stroke = (d, color, width = 1) => path(d, 'none', `stroke="${color}" stroke-width="${width}" stroke-linecap="round"`);
const disk = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const repeat = (n, paint) => Array.from({length:n}, (_,i) => paint(i)).join('');
function eye(x,y,r) {
  return disk(x,y,r+2,'#5d2322') + disk(x,y,r+1,'#ffc345') + disk(x,y,r,'#151022')
      + disk(x-1.1,y-r*.45,r*.4,'#fffeda') + disk(x+r*.54,y+r*.45,r*.18,'#ff944a');
}

// The keeper's koi has a double tail, a white saddle and long, trailing barbels.
function koi() {
  const body = 'M10 55Q18 36 48 29C86 10 120 28 147 47Q163 58 175 52L176 66C137 67 117 96 69 90Q30 88 15 69L6 64L12 60Q1 53 10 55Z';
  const tail = 'M148 56C180 59 167 11 217 9C198 17 215 47 181 58Q197 62 206 83Q210 93 219 98C179 98 181 76 155 69Z';
  const dorsal = 'M46 31C54 23 51 14 78 13Q108 12 126 2Q121 12 106 18C133 16 133 34 156 38Q142 43 120 38Z';
  const fin = 'M50 68C77 60 83 91 125 98Q111 100 97 97Q109 103 128 106C83 118 61 97 50 68Z';
  const lower = 'M97 77Q107 114 161 104Q140 99 129 75M128 69Q136 89 171 81L146 61Z';
  const barbels = 'M11 62Q2 87 44 106Q54 110 53 116M15 63Q0 95 12 105M11 61Q22 72 60 62C78 58 86 72 91 85';
  const silhouette = [tail,dorsal,lower,body,fin].map(d=>path(d,'currentColor')).join('') + stroke(barbels,'currentColor',1.3);
  const fins = d => path(d,'url(#silk)','stroke="#af3721" stroke-width=".9"');
  const paint = fins(dorsal) + stroke('M57 30Q58 18 76 15Q104 15 120 7M72 24Q80 17 97 16M90 25Q118 16 136 33','#ffe385',1.5)
    + fins(lower) + fins(tail)
    + path('M168 53C181 44 183 13 217 9C202 15 197 45 182 49Q201 30 201 23Q188 52 170 58M170 65Q191 67 202 88Q196 82 192 81L203 94Q185 91 170 65','#fff2c8')
    + stroke('M170 56Q199 38 202 20M176 58Q204 49 207 21M169 64Q195 66 208 91M174 70Q191 86 199 89','#ffba48',1.2)
    + path(body,'url(#body0)','stroke="#b6441d" stroke-width="1.2"')
    + `<g clip-path="url(#skin0)">`
    + path('M22 35Q71 13 148 46Q119 38 101 55T149 65Q124 79 68 74L35 86L15 64Q48 53 22 35','#ff6618')
    + path('M-8 54Q17 70 24 51T49 25L68 24Q49 35 72 47T72 66Q62 74 92 77Q135 84 165 42L192 36L150 91L76 103L21 84Z','#fff1c7')
    + path('M94 21Q90 36 112 40Q124 45 121 56Q107 45 91 50Q84 48 87 40L77 12M126 27Q132 46 153 48Q139 56 146 63Q120 53 134 47Z','#fff4d5')
    + path('M24 72Q43 78 60 76Q47 62 55 56Q73 69 111 62T151 53L140 64Q109 70 106 82L69 83Z','#ed431b')
    + path('M5 65Q53 87 120 73L178 62L114 105L24 95Z','#b5423080')
    + path('M40 26H172V75H40Z','url(#scales)')
    + stroke('M9 54Q28 35 55 30Q73 23 101 27M33 42Q44 39 51 38M108 29L128 36','#ffe67e',2)
    + '</g>'
    + path('M45 40Q44 59 29 67Q52 65 51 42L46 55Q51 38 45 40','#c63817')
    + stroke('M41 46Q44 59 30 65M10 60Q13 63 24 62M15 69Q27 76 44 77','#fff6ca',1.6)
    + path('M7 61Q13 64 26 61Q18 67 12 66Z','#711b20')
    + eye(28,49,4.4) + fins(fin)
    + path('M55 69Q65 79 80 91T116 106Q92 110 74 100Q66 93 55 69','#fff0bf')
    + stroke('M53 68Q82 70 94 87M53 69Q75 79 81 88T109 102M54 69Q82 98 98 101M54 71Q68 95 83 100','#ffcc53',1.4)
    + stroke(barbels,'#ae361f',2.1) + stroke(barbels,'#ffcd51',1.3);
  return [body, silhouette, paint];
}
// Hand-drawn outlines, fin shapes, facial proportions and lateral markings.
const outlines = [
  null,
  ['M12 62Q31 30 84 31Q114 27 163 54L167 68Q119 96 60 92Q23 87 12 62',
   'M45 38L50 22 56 34 68 12 74 27 82 9 92 26 105 16 111 32 119 24 129 42M106 79l39 14-7-20M153 55Q179 43 209 31L193 61L206 92L159 69',
   [34,53,5], 'M61 30l9 32 4-33M87 29l8 42 5-41M114 33l8 31 4-26M139 39l3 25 6-19'],
  ['M10 58Q48 30 85 40Q128 50 172 56L172 64Q103 72 73 79T10 58',
   'M77 41l22-19 16 23M98 74l22 12-4-19M161 57Q184 54 210 28L188 60L210 94Q179 67 163 64',
   [33,54,4], 'M32 63Q92 49 171 58Q79 60 27 70'],
  ['M11 65Q12 40 68 37C102 28 122 51 170 52L171 71Q112 67 68 87Q15 92 11 65',
   'M62 43Q72 16 94 15L90 32L116 41 117 47M64 82Q92 102 152 73L146 65M151 55Q211 11 202 50L197 62Q223 114 159 68',
   [31,55,3.6], 'M28 68Q56 63 98 65Q65 67 50 79L19 72'],
  ['M7 54Q37 28 76 47C130 70 136 108 209 26Q167 125 97 82Q62 64 28 64Q10 66 7 54',
   'M46 44Q61 24 118 54T199 32Q156 109 110 78M73 71Q103 118 168 88L129 83',
   [26,50,3], 'M10 59Q50 48 104 77T198 48Q157 116 94 77Q49 56 10 59'],
  ['M12 59Q55 35 86 38Q129 36 168 55L170 67Q124 78 98 83T36 77Q18 72 12 59',
   'M73 41Q85 15 104 23L123 42M136 46L148 35L154 51M114 78L142 91L134 73M159 54L204 32L196 58L206 87L159 66',
   [34,54,4], 'M18 61Q79 47 173 58L170 63Q91 55 27 69'],
  ['M13 63Q42 25 87 27Q137 29 166 54L167 66Q113 102 65 92T13 63',
   'M50 39Q101 -3 143 43L127 48M88 78Q140 112 138 76M151 54Q177 35 207 36L188 61L209 88Q169 83 160 69',
   [34,55,5], 'M30 49Q75 25 131 43Q78 32 45 53L67 52L36 59'],
  ['M4 65L44 43Q73 31 159 53L196 32L175 64Q105 74 71 82T30 67Z',
   'M131 49L151 21L159 57M147 65L162 81L126 73M164 53Q186 47 215 12L186 63Q209 101 167 65',
   [42,54,3.5], 'M27 56L77 37L159 51L72 48Z'],
  ['M5 62L27 52L76 45Q89 36 169 54L167 68Q63 89 51 67L7 69Z',
   'M117 46Q151 8 159 58M119 74Q161 98 158 66M156 57Q187 41 207 32L194 62L208 90L158 66',
   [48,56,3.4], 'M74 36l4 26 11-19-3 27 19-35 9 25 7-19 6 27 8-24-33-15'],
  ['M13 55Q31 52 44 42Q90 16 142 56Q134 84 79 83Q43 82 13 55',
   'M27 56Q71 44 107 4Q100 26 139 57Q175 71 217 44Q188 74 137 63Q100 77 116 117Q64 84 22 65',
   [40,52,3], 'M24 64Q88 59 104 15Q96 59 150 60Q98 67 109 106Q84 63 24 64'],
  ['M5 40Q18 52 77 37Q138 24 174 51L172 71Q94 104 36 75Q14 65 5 40',
   'M89 37Q143 11 164 30L154 32 174 47M61 74Q138 112 170 68M151 56Q196 17 210 39L205 57L208 80Q178 80 158 69',
   [29,52,4.6], 'M20 45Q88 43 138 32L117 27L56 35Z'],
  ['M24 50Q71 10 109 27Q132 31 161 57L164 72Q126 75 110 94Q49 113 24 73L55 64Z',
   'M82 34L83 7L96 21L115 8L119 27L143 23L144 39L157 40L145 55M136 71L165 96L115 86M147 56Q194 37 193 17Q229 71 198 99L149 72',
   [56,49,6], 'M66 34L78 52L79 28L94 47L102 24L114 46L127 30L110 13L66 22'],
];

function drawFish(id) {
  if (!id) return koi();
  const [body, fins, [x,y,r], marks] = outlines[id];
  const [dark,mid,light] = fish[id].colors;
  const whiskers = id === 3 ? 'M31 68Q8 74 5 108M25 69Q51 71 66 108M15 62Q55 55 80 72T111 74'
    : id === 10 ? 'M8 43L1 31M12 44L4 25'
    : id === 11 ? 'M85 31C56 -6 23 3 13 31'
    : id === 7 ? 'M32 65l-1 15m6-15 2 12' : '';
  const fin = id === 9 ? '' : `M${x+18} ${y+10}q15-6 28 14l-10-1 12 8q-26-2-30-21Z`;
  const silhouette = path(body,'currentColor')+path(fins,'currentColor')+path(fin,'currentColor')+stroke(whiskers,'currentColor',2);
  let paint = path(fins,`url(#fin${id})`,`stroke="${dark}" stroke-width="1.5"`)
    + stroke(whiskers,light,2) + path(body,`url(#body${id})`,`stroke="${dark}" stroke-width="1.3"`)
    + `<g clip-path="url(#skin${id})">`
    + path(marks,[1,8,11].includes(id) ? dark : light,'opacity=".84"')
    + path('M48 21H180V77H48Z','url(#scales)','opacity=".6"');
  if ([4,5,7,8,9,10,11].includes(id)) {
    paint += repeat(20,i => disk(58+(i%10)*10+(i<10?0:5), (i < 10 ? 48 : 62)+4*Math.sin(i*2),1.2+i%3*.5,id===5?dark:light));
  }
  paint += stroke(`M${x+10} ${y-8}q4 20-12 26M${x-32} ${y+8}q18 7 28 2`,dark,1.5)
     + stroke(`M${x+15} ${y-4}q3 15-11 24`,light,1.5) + '</g>'
     + (fin ? path(fin,`url(#fin${id})`,`stroke="${dark}" stroke-width="1"`) : '') + eye(x,y,r);
  if (id === 7) paint += repeat(9,i=>path(`M${52+i*12} ${48+Math.abs(4-i)*2}l7-6 5 6-5 4Z`,'#fffac5'));
  if (id === 9) paint += repeat(8,i=>disk(100-Math.sin(i)*5,21+i*11,2,light));
  if (id === 11) paint += disk(13,31,10,'#7affee52')+disk(13,31,6,'#aefff6') + path('M29 53l10 10 0-6 5 7 3-3 3 4-8 2-4-2-2 4-7 1','#fff8d7');
  return [body,silhouette,paint];
}
function gradient(id,colors) {
  return `<linearGradient id="${id}" x2="0" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
}
export function fishLibrary() {
  return `<defs>
    <pattern id="scales" patternUnits="userSpaceOnUse" width="12" height="12">
      ${stroke('M-2 0Q6 3-2 6Q6 9-2 12M10 0Q18 3 10 6Q18 9 10 12M4 -3Q12 0 4 3Q12 6 4 9Q12 12 4 15','#fff097',.8)}
    </pattern>
    ${gradient('silk',['#ffb443','#ff521b','#b81628','#ff7121','#ffd76f'])}
    ${fish.map(({colors:[a,b,c]},i)=>{
      const [body,silhouette,paint] = drawFish(i);
      return `${gradient('body'+i,[a,b,b,c,c,a])}${gradient('fin'+i,[c,b,a,b,c])}
        <clipPath id="skin${i}">${path(body,'#fff')}</clipPath>
        <g id="shadow${i}">${silhouette}${i === 11 ? disk(13,31,6,'currentColor') : ''}</g>
        <g id="fish${i}">${paint}</g>`;
    }).join('')}</defs>`;
}
