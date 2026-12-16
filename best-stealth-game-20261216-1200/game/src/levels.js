// Positions are on the floor plane. Back walls and the balustrade lie outside it.
export const hall = { left: 36, right: 1244, top: 176, bottom: 718 }

export const floors = [
  {
    name: 'The Gallery', jewel: 'Sky Tear', color: '#66bafa',
    start: [102, 645], jewelAt: [151, 256], exit: [1152, 626],
    lamps: [[163, 627], [541, 266], [1080, 282]],
    coins: [[94, 429], [413, 253], [707, 410], [734, 628], [1143, 345]],
    walls: [[278, 319, 234, 68], [785, 245, 76, 114], [566, 497, 239, 70]],
    crates: [[319, 552], [393, 552], [1034, 409]],
    rugs: [[87, 201, 130, 489], [655, 171, 117, 550]],
    patrols: [
      { speed: 56, stops: [[345, 259], [715, 259]] },
      { speed: 66, stops: [[937, 610], [937, 234]] }
    ]
  },
  {
    name: 'Moonlit Hall', jewel: 'Lunar Heart', color: '#9a99fd',
    start: [100, 657], jewelAt: [140, 267], exit: [1151, 432],
    lamps: [[235, 463], [537, 233], [964, 624], [1087, 253]],
    coins: [[124, 536], [374, 217], [554, 611], [797, 248], [1092, 565]],
    walls: [[277, 356, 72, 135], [467, 520, 192, 68], [649, 327, 80, 159],
      [805, 516, 136, 63], [910, 270, 92, 65]],
    crates: [[145, 375], [347, 576], [986, 541]],
    rugs: [[75, 186, 130, 531], [761, 352, 478, 144]],
    patrols: [
      { speed: 72, stops: [[378, 242], [586, 457]] },
      { speed: 78, stops: [[1008, 436], [778, 436], [778, 226]], loop: false },
      { speed: 65, stops: [[260, 653], [260, 528], [104, 528], [104, 653]], loop: true }
    ]
  },
  {
    name: 'The Crown Vault', jewel: 'Polar Star', color: '#64e4d3',
    start: [95, 651], jewelAt: [637, 255], exit: [1152, 631],
    lamps: [[127, 336], [386, 627], [553, 242], [872, 260], [1104, 493]],
    coins: [[101, 220], [420, 348], [635, 649], [937, 633], [1162, 235]],
    walls: [[210, 245, 76, 155], [200, 526, 149, 63], [463, 328, 80, 158],
      [729, 328, 80, 158], [986, 245, 77, 155], [933, 526, 146, 63]],
    crates: [[558, 527], [632, 527], [846, 440]],
    rugs: [[572, 176, 128, 540], [34, 402, 1210, 112]],
    patrols: [
      { speed: 78, stops: [[139, 465], [404, 465]] },
      { speed: 86, stops: [[358, 221], [705, 221], [928, 221]] },
      { speed: 88, stops: [[638, 461], [638, 306]] },
      { speed: 79, stops: [[876, 652], [420, 652], [420, 551]], loop: false },
      { speed: 90, stops: [[1141, 229], [1141, 465], [973, 465]] }
    ]
  }
]

export const point = ([x, y]) => ({ x, y })

export function buildCover(floor) {
  const blocks = floor.walls.map(([x,y,w,h]) => ({ x,y,w,h }))
  for (const [x,y] of floor.crates) blocks.push({ x, y, w: 74, h: 74, crate: true })
  return blocks
}
