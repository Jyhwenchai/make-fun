import { CELL_W, CELL_H, clamp } from './config.js'

// Coordinates mark the foot of a sprite. The collision footprint is the part below water.
export const sizes = {
  desk: [254, 162, 85], globe: [225, 160, 74], shelf: [237, 192, 54],
  safe: [141, 148, 72], catalog: [206, 156, 58], chair: [122, 68, 0],
  bed: [249, 139, 90], books: [92, 55, 0], boat: [325, 142, 74],
  candle: [46, 83, 0], oil: [42, 49, 0], matches: [46, 28, 0]
}

// Each row lists wall panels from west to east, then furnishings and their contents.
const rooms = [
  [['Salt Stacks', '盐渍书库'], 'books window brick books books', [
    ['shelf', 196, 340], ['shelf', 545, 345, 'page'], ['shelf', 922, 340],
    ['catalog', 304, 627], ['books', 110, 633], ['shelf', 912, 653],
    ['oil', 1051, 550], ['chair', 681, 531], ['candle', 443, 559]
  ]],
  [['Chart Room', '海图室'], 'portrait books window clock books', [
    ['globe', 322, 398, 'page'], ['catalog', 992, 339], ['desk', 809, 607],
    ['chair', 652, 414], ['books', 173, 609], ['books', 480, 256],
    ['matches', 297, 660], ['candle', 687, 512]
  ]],
  [['Reading Room', '阅览室'], 'books portrait clock window books', [
    ['shelf', 150, 338], ['books', 317, 287], ['shelf', 1056, 310, 'page'],
    ['desk', 282, 536, 'page'], ['chair', 188, 642], ['books', 450, 691],
    ['desk', 926, 644], ['books', 754, 667], ['chair', 1012, 730],
    ['candle', 1096, 566], ['oil', 114, 700]
  ]],
  [['Strongroom', '金库'], 'brick window portrait brick clock', [
    ['safe', 931, 357, 'page'], ['safe', 189, 310], ['shelf', 563, 441],
    ['books', 718, 419], ['catalog', 196, 666], ['chair', 865, 655],
    ['oil', 1065, 549], ['candle', 692, 600]
  ]],
  [['Infirmary', '医务室'], 'window brick arch portrait window', [
    ['bed', 251, 355], ['bed', 241, 616], ['chair', 412, 339],
    ['catalog', 913, 324], ['desk', 901, 617, 'page'], ['books', 776, 706],
    ['oil', 119, 700], ['candle', 664, 404]
  ]],
  [['Boat Landing', '码头'], 'clock books arch window books', [
    ['desk', 806, 411, 'page'], ['books', 951, 446], ['catalog', 230, 323],
    ['chair', 354, 585], ['boat', 620, 766, 'rope'], ['books', 187, 692],
    ['candle', 338, 389], ['matches', 1050, 300]
  ]],
  [['Registry', '登记室'], 'books clock arch books window', [
    ['catalog', 201, 369], ['shelf', 948, 370, 'page'], ['desk', 623, 599],
    ['chair', 393, 598], ['books', 786, 690], ['catalog', 1018, 675],
    ['oil', 222, 572], ['candle', 453, 334]
  ]],
  [['Bell Hall', '钟楼大厅'], 'clock window arch clock brick', [
    ['shelf', 183, 360], ['safe', 1002, 345, 'page'], ['books', 1091, 399],
    ['globe', 285, 662], ['chair', 544, 677], ['catalog', 1037, 673],
    ['candle', 910, 574], ['matches', 113, 548]
  ]]
]

export function roomIndex(p) {
  return clamp(Math.floor(p.x / CELL_W), 0, 3) + 4 * clamp(Math.floor(p.y / CELL_H), 0, 1)
}

export function buildArchive() {
  const walls = [], gates = [], props = [], floors = []
  const wall = (x, y, w, h) => walls.push({ x, y, w, h, wall: true })
  const gate = (a, b, kind, x, y, w, h) => {
    const box = { x: x - w / 2, y: y - h / 2, w, h, wall: true }
    gates.push({ a, b, x, y, box, kind, closed: kind === 'bolt', task: kind, vertical: b - a === 4 })
  }
  rooms.forEach(([name, panels, objects], id) => {
    const x = (id % 4) * CELL_W, y = Math.floor(id / 4) * CELL_H
    floors.push({ id, x, y, name, panels: panels.split(' ') })
    if (id < 4) wall(x, 0, CELL_W, 205)
    else {
      wall(x, y - 26, 511, 231)
      wall(x + 689, y - 26, 511, 231)
      gate(id - 4, id, id === 5 ? 'bolt' : id === 6 ? 'tide' : 'open', x + 600, y + 80, 178, 84)
      wall(x, 1574, CELL_W, 96)
    }
    if (x === 0) wall(-30, y, 80, CELL_H)
    if (id % 4 === 3) wall(x + 1150, y, 80, CELL_H)
    else {
      wall(x + 1166, y, 68, 380)
      wall(x + 1166, y + 552, 68, 248)
      gate(id, id + 1, id === 5 ? 'tide' : 'open', x + CELL_W, y + 466, 64, 172)
    }
    for (const [kind, u, v, task] of objects) {
      const [w, h, depth] = sizes[kind]
      const item = { kind, x: x + u, y: y + v, w, h, room: id, task: task || (depth ? null : kind), lit: 0 }
      if (depth) item.box = { x: item.x - w * .44, y: item.y - depth, w: w * .88, h: depth }
      props.push(item)
    }
  })
  return { walls, gates, props, rooms: floors }
}

export function rebuildObstacles(s) {
  s.barriers = s.walls.concat(s.gates.filter(g => g.closed).map(g => g.box))
  s.blocks = s.barriers.concat(s.props.filter(p => p.box).map(p => p.box))
  s.reader.route = []
  s.reader.repath = 0
}
