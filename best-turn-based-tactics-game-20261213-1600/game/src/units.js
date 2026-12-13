import {index} from './board.js';

export const heroes = ['bram','wren','solace','kael','mira'];
// Name, class, HP, attack, defense, movement, minimum and maximum reach, initiative, ability.
const roster = {
  bram: ['Bram','Swordsman',34,11,6,4,1,1,5,'Shield Wall',3,'+4 DEF to self and adjacent allies for one round.','shield'],
  wren: ['Wren','Longbow',22,10,2,4,2,3,8,'Piercing Shot',3,'An arrow that ignores all defense.','bow'],
  solace: ['Solace','Pyromancer',20,12,1,4,1,2,6,'Ember Nova',3,'Burn the target and adjacent foes for 2 turns. Splash deals 70%.','fire'],
  kael: ['Kael','Lancer',28,11,4,6,1,1,9,'Sweep',3,'Hit all adjacent foes. Charge adds 3 ATK after moving 4 tiles.','lance'],
  mira: ['Mira','Mender',24,7,3,4,1,2,7,'Mend',2,'Heal a nearby ally and cleanse Burn and Slow.','heal'],
  imp: ['Cinder Imp','Skirmisher',16,8,1,5,1,1,10,null,0,'Claws have a 25% chance to inflict Slow.','claw'],
  slag: ['Slag Knight','Sentinel',36,11,7,3,1,1,4,null,0,'Armored advance. Vulnerable to Piercing Shot.','shield'],
  ash: ['Ash Archer','Marksman',20,9,2,4,2,3,7,null,0,'Cannot fire at an adjacent target.','bow'],
  boss: ['Ember Colossus','Gatekeeper',64,14,6,3,1,2,5,'Magma Slam',0,'Every third turn marks a strike for the next turn.','fire']
};
export function recruit(type,x,y,n = 0,gifts = []) {
  const [name,role,hp,atk,def,mov,min,range,spd,skill,cd,info,icon] = roster[type];
  const ally = heroes.includes(type);
  const bonus = key => ally ? gifts.filter(b => b === key).length : 0;
  const max = hp + 4*bonus('heart');
  const nick = ally ? name : {imp:'Imp',ash:'Archer',slag:'Knight',boss:'Colossus'}[type];
  return {id:type+(n || ''), type, name, label:nick+(n ? ' '+['','I','II','III'][n] : ''), role,
    team:ally ? 'hero' : 'enemy', hp:max,max,atk:atk+bonus('edge'),def,min,range,spd,
    mov:mov+(['wren','kael'].includes(type) ? bonus('wind') : 0), pos:index(x,y),
    skill,cd:cd-bonus('time'),heal:12+6*bonus('well'),info,icon,
    cooldown:0,slow:0,burn:0,wall:false,steps:0,turns:0,done:false};
}

// Cut-paper layers, drawn back to front in an 80-unit square. The same silhouettes
// become head-and-shoulders portraits by cropping the SVG viewport.
const ink = '#201a24', gold = '#ffc35b', steel = '#acdaea', light = '#fff4c8';
const path = (d, fill, width=2.2, stroke=ink) => '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
const flat = (d,fill) => path(d,fill,0);
const line = (d,c=ink,w=2) => path(d,'none',w,c);
const dot = (x,y,r,fill,w=0) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+w+'"/>';
const leather = path('M29 54L24 70L19 74H36L41 63L46 74H62L56 68L53 53Z','#573547')+
  flat('M27 64L36 65L35 68L25 68M46 65L54 63L56 68L48 68',gold);
const eyes = flat('M31 29L41 32L39 35H35ZM48 32L55 29L52 35H49Z', ink);
const spark = (x,y,r,c) => '<g transform="translate('+x+' '+y+') scale('+r+')">'+flat('M0 -8L2 -2L6 0L2 2L0 8L-2 2L-6 0L-2 -2Z',c)+'</g>';
const shield = path('M8 42L24 36L40 43L37 60L24 73L11 60Z',gold)+
  path('M12 45L24 40L36 45L33 58L24 67L15 58Z','#215ea3',1.3)+
  flat('M24 40V67L33 58L36 45Z','#173262')+spark(24,53,1.3,light);
const bow = (color) => line('M57 15L46 42L60 71','#fff0bc',1.5)+
  line('M55 12Q83 41 60 71',ink,7)+line('M55 12Q83 41 60 71',color,3.5)+
  line('M37 41L74 41',ink,4)+line('M37 41L74 41',light,1.6)+path('M69 36L79 41L69 46Z',steel,1.4);
const fire = path('M12 39Q0 34 5 21L10 26Q8 17 18 8Q16 19 24 23L25 17Q36 36 19 40Z','#ff5626',1.9,'#7c2322')+
  flat('M14 38Q7 34 10 28L14 30L17 19Q29 35 18 38Z','#ffcb37')+
  flat('M14 37L17 29L21 36L18 39Z','#fff9be');
const drawings = {
  bram:
    path('M39 33L5 65L21 62L12 70L48 66L64 46Z','#146bca')+
    path('M24 22Q18 9 4 16Q9 -3 30 5Q43 6 43 20Z','#2888f4')+
    flat('M8 10Q17 1 32 9Q21 7 8 13Z','#8ff4ff')+leather+
    path('M29 37L48 34L62 43L54 61H28Z','#455777')+
    path('M36 40L54 39L55 52L43 59L29 48Z',steel)+
    flat('M43 57L44 44L54 40V50Z','#5590ba')+
    path('M56 53L63 31L73 14L77 28L64 56Z','#f6f5e9')+
    flat('M73 20L62 51L66 47L75 28Z','#73b1d8')+
    path('M51 46L72 54L69 59L49 51Z',gold)+dot(58,55,5,'#577694',2)+
    path('M21 26Q25 10 43 10Q58 11 60 25L58 38L45 45L25 38Z','#9ccce5')+
    flat('M25 25Q27 14 41 13L38 24M48 13Q58 16 58 24L52 24Z','#f6ffff')+
    path('M25 26L44 29L60 25L57 35L45 41L30 36Z','#24304e')+
    line('M32 30L40 32M50 32L56 30','#75edff',2.8)+
    path('M19 22L41 24L44 8L49 23L63 21L61 27L49 29L46 43L41 42L40 29L24 27Z',gold,1.6)+
    path('M31 24L14 15L17 24L22 28L16 28L25 35L32 32Z',steel)+shield,
  wren:
    path('M18 31L4 10L11 13L12 6L26 26M25 27L20 5L26 11L30 5L32 27',light)+
    path('M34 33Q22 54 3 58L13 60L5 69Q31 71 46 54Z','#156860')+
    flat('M10 64L28 51L25 60Z','#52dca6')+leather+
    path('M29 36L51 37L57 57L38 64L21 56Z','#13735d')+
    flat('M41 39L53 41L55 53L43 57Z','#5ad394')+
    path('M24 46L52 54L50 58L24 51Z','#95462c',1.5)+
    path('M16 33Q9 14 34 5L53 12Q61 17 61 35L51 43L23 43Z','#167970')+
    flat('M18 30Q19 10 36 9L49 14Q34 14 18 30Z','#54d497')+
    path('M24 32Q36 13 51 21L58 31L52 41L37 42Z','#ffca89')+
    path('M15 37Q29 9 51 16L60 24L49 21L33 26L29 37L21 44Z','#2a9e73')+
    flat('M30 28Q39 19 51 22L40 31L41 26L31 35L28 47L23 45Z',gold)+
    eyes+path('M28 35Q42 41 56 36L47 48L32 43L11 51L18 42Z','#153f43')+
    line('M28 37L44 42L53 39','#68d9b2')+dot(31,42,3,gold)+bow(gold)+
    path('M42 43L58 39L64 46L46 51Z','#94502d')+dot(60,43,4,'#ffd197',1.5),
  solace:
    path('M29 26L15 46L19 48L9 58L35 55L68 63L58 47L63 42L55 30Z','#dfb8ff')+
    path('M34 36L15 72L37 67L44 75L66 69L51 34Z','#64379f')+
    flat('M45 41L48 70L59 66Z','#bc67de')+
    path('M28 25L54 20L57 33L48 43L30 39Z','#ffbc84')+eyes+
    path('M28 24L46 22L33 34L29 42L22 37L23 29Z','#fff2eb')+
    path('M9 31L24 21L36 3L62 8L48 12L58 20L72 29L54 27L26 30Z','#562584')+
    flat('M27 20L37 5L55 8L42 10L41 18Z','#b162d5')+
    path('M24 20L56 17L60 23L20 26Z','#ea6442',1.6)+spark(45,21,1,light)+
    path('M26 37L44 43L57 37L47 52L33 50Z','#fa6231')+
    line('M20 67L37 62L44 67L63 63',gold,3)+
    path('M64 27L69 26L60 75L56 74Z','#945233')+spark(68,23,1.1,gold)+
    path('M37 44L19 41L14 50L31 59Z','#9957c7')+dot(18,42,5,'#ffcd9a',2)+fire,
  mira:
    path('M38 32Q27 49 6 60L20 62L12 68L45 66Z','#269da3')+
    path('M31 35L13 69L30 72L44 68L59 73L53 41Z','#fff4d6')+
    flat('M39 41L43 68L57 70L50 49L48 63Z','#62bdb6')+
    line('M18 65L29 68L46 64L55 68','#eb993b',3)+
    path('M10 40L17 21L33 5L51 10L61 28L51 42L27 41Z','#fff3ce')+
    flat('M15 36L20 22L35 9L28 23L28 35Z','#85d4d0')+
    path('M21 34Q27 15 43 15L57 24L55 37L42 43Z','#753e41')+
    path('M29 31L41 21L54 25L55 35L47 41L35 40Z','#efaa78',1.6)+
    eyes+path('M31 27Q21 42 27 54L16 47L17 39L12 42L19 32Z','#a45439')+
    path('M16 28L33 14L43 11L58 21L56 26L43 18L21 32Z',gold,1.4)+spark(42,16,1,'#1f9189')+
    path('M27 36L43 43L54 37L45 49L34 49Z','#137878')+dot(39,45,3,gold)+
    path('M47 46L62 39L65 49L50 55Z',light)+
    line('M69 22L61 73',ink,7)+line('M69 22L61 73',gold,3.5)+
    path('M68 5L78 19L68 32L58 18Z',gold)+path('M68 10L73 19L68 26L63 18Z','#19cec4',1.4)+spark(68,17,.7,'white'),
  kael:
    path('M28 24L3 34L11 37L2 44L34 42Z','#2153ab')+
    path('M24 44L12 39L1 57L14 51L9 62L25 53Z','#3b2b43')+
    path('M17 49L14 68L21 74H29L25 63L33 56L51 60L59 75H66L63 56Z','#a9b3cf')+
    path('M16 49Q18 37 31 39L44 41L57 22L66 35L60 55L51 63L27 59Z','#e9e6dc')+
    path('M43 41L42 29L56 21L60 17L66 30L75 43L68 51L54 43L55 59L41 54Z','#fff1cf')+
    flat('M52 29L46 48L55 44L53 56L42 48Z','#969bbc')+
    path('M55 22L42 24L33 40L43 37L42 44L54 33L62 34L66 26Z','#3563a5')+
    line('M55 36L67 29M57 43L70 39L66 49','#964434',3)+dot(64,35,2,ink)+
    path('M18 26L33 17L46 34L35 52L18 44Z','#2553a1')+
    path('M15 29L24 22L38 30L28 40L16 37Z',steel)+
    path('M14 17Q11 7 2 12Q12 -4 28 7L33 15Z','#ec4140')+
    path('M15 18Q20 5 32 10L42 21L40 29L24 30Z',steel)+
    path('M16 17L43 17L38 23L22 25Z','#192743')+line('M30 20H37','#6bffff')+
    path('M12 14L24 18L26 27L16 23Z',gold)+
    path('M28 43L39 43L37 56L43 60L29 60Z','#334563')+
    line('M18 50L67 13',ink,6)+line('M18 50L67 13',gold,2.8)+
    path('M55 20L60 11L78 3L68 19Z',steel)+path('M52 23L37 18L45 14L40 9L57 17Z','#fc5042',1.6),
  imp:
    path('M46 36Q58 14 76 18L71 29L78 37Q68 31 66 49L50 54Z','#581e32')+
    flat('M52 39L69 21L64 39Z','#cf3442')+
    path('M50 57Q68 68 71 46L66 47L75 36Q83 76 52 64Z','#e63c2d')+
    path('M34 32L52 35L59 58L51 65L57 73L42 71L36 58L28 71H13L25 60L22 49Z','#a3212a')+
    path('M29 44L19 53L7 49L12 59L6 61L19 65L35 53Z','#f04726')+
    path('M13 29L6 11L27 20L42 16L61 8L55 31L63 29L52 43L26 49L13 42L5 30Z','#f4492a')+
    path('M16 29Q4 23 7 7L25 23ZM45 24L62 5Q62 26 48 30Z','#4b2333')+
    flat('M8 11L19 22L13 20ZM59 10L51 22L58 18Z',gold)+
    flat('M14 29L27 34L43 27L40 41L29 46L17 42Z','#371927')+
    flat('M15 31L25 35L21 38L17 36ZM30 35L42 30L37 37L32 38Z','#ffff5c')+
    flat('M21 41L30 40L27 44L24 42L22 45Z',light)+
    path('M52 43L56 56L47 65L38 64L45 59L36 59L44 52Z','#f45426')+
    flat('M26 25L30 15L35 22L32 30Z',gold),
  ash:
    '<g transform="translate(80 0) scale(-1 1)">'+
    path('M30 35L5 55L15 55L4 70L29 64L46 49Z','#98243b')+leather+
    path('M33 31L50 39L55 55L43 64L22 57Z','#51283b')+
    line('M25 46L52 55M27 51L51 59','#dd642e',3)+
    path('M15 33L16 18L28 12L43 5L59 17L61 34L44 46L23 42Z','#ac2934')+
    flat('M17 31L22 18L43 8L29 22L52 14L56 20L40 19Z','#ff6632')+
    path('M23 33L42 18L58 27L54 40L38 44Z','#261a28')+
    path('M30 30L43 23L55 29L51 37L49 42L38 42L37 37Z','#ffd5a3',1.5)+
    flat('M32 30L43 33L40 37L36 36ZM48 33L54 30L53 35L50 36ZM42 39L45 35L47 39Z',ink)+
    dot(38,34,1.6,'#ff4e23')+dot(51,33,1.6,'#ff4e23')+
    path('M28 36L44 42L55 38L47 49L30 45L7 51L20 40Z','#e23922')+bow('#e9864d')+
    path('M39 44L61 40L61 48L44 50Z','#805152')+'</g>',
  slag:
    path('M26 43L47 41L67 74L33 68L10 73Z','#9e2331')+leather+
    path('M23 32L53 31L61 56L47 66L24 60L17 48Z','#413341')+
    path('M26 39L44 35L58 47L42 61L26 57Z','#726070')+
    flat('M29 44L39 50L49 41L45 54L39 58L32 54Z','#ff5723')+
    path('M16 26L26 10L49 8L61 29L51 39L30 44Z','#49374a')+
    path('M24 29L11 19L10 5L33 22L50 16L65 4L61 23L46 29Z','#cb6938')+
    path('M17 24L34 30L55 21L49 35L34 41L22 36Z','#211b2b')+
    line('M21 28L31 32M38 32L49 26','#ff501f',5)+line('M21 28L31 32M38 32L49 26','#ffe27b',2)+
    path('M38 9L32 25L27 13L32 4Z','#ae8573')+
    path('M46 37L65 26L76 42L69 54L71 66L52 72L40 55Z','#392d42')+
    path('M45 48L58 35L70 41L63 61L54 66Z','#715769')+spark(57,50,1.5,'#ff642e')+
    path('M25 54L10 22L4 32L11 59Z','#b2a0a0')+line('M10 33L17 51','#f4572d',3)+
    path('M6 55L26 48L29 53L8 61Z',gold)+dot(20,58,6,'#624154',2),
  boss:
    path('M17 36L22 21L57 16L70 42L58 58L69 73L47 75L38 64L31 76L9 72L19 57Z','#382938')+
    path('M13 30L3 14L21 18L27 31L46 24L64 9L72 23L79 39L63 44L44 61L22 56Z','#754349')+
    flat('M18 30L32 41L50 35L62 23L48 53L36 58L26 50Z','#ff4b19')+
    flat('M25 38L35 42L49 38L37 55Z','#ffda3f')+
    path('M17 23L14 3L26 14L35 4L44 14L57 3L51 29L32 40L22 34Z','#281e2d')+
    flat('M17 10L27 19L32 13L30 25L48 17L54 10L49 24L33 29L23 26Z','#c37245')+
    line('M20 24L28 28M34 28L47 22','#ff6121',6)+line('M20 24L28 28M34 28L47 22','#fff081',2.5)+
    path('M4 28L17 32L22 46L16 63L2 54Z','#59374a')+
    path('M55 37L74 29L79 48L70 68L47 62L42 50Z','#392a3d')+
    flat('M57 39L70 33L76 46L63 43L47 50Z','#996054')+
    line('M3 43L11 46L14 35M6 56L10 47M49 59L63 44L58 63M64 44L73 53L69 65','#ff6325',3)+spark(62,46,1.1,'#fff473')
};
export const figures = Object.entries(drawings).map(([id,d]) =>
  '<g id="fig-'+id+'" stroke-linejoin="round" stroke-linecap="round">'+d+'</g>').join('');
export function figure(u,portrait = false) {
  const box = portrait ? (u.type === 'kael' ? '7 1 55 55' : '7 0 62 62') : '0 0 80 80';
  return '<svg class="figure" viewBox="'+box+'" aria-hidden="true"><use href="#fig-'+u.type+'"/></svg>';
}
