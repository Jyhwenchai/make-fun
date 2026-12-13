// Independent streams keep changes in decoration from changing routes.
function randomStream(seed) {
  let state = 2166136261
  for (const char of String(seed)) state = Math.imul(state ^ char.charCodeAt(0),16777619)
  return () => {
    let n = state = (state + 0x6D2B79F5) | 0
    n = Math.imul(n ^ n >>> 15, n | 1)
    n ^= n + Math.imul(n ^ n >>> 7, n | 61)
    return ((n ^ n >>> 14) >>> 0) / 4294967296
  }
}

function traversal(links, root) {
  const prev = new Int32Array(links.length).fill(-1)
  const dist = new Int32Array(links.length)
  const cells = [root]
  prev[root] = root
  for (const cell of cells) {
    for (const next of links[cell]) {
      if (prev[next] < 0) {
        cells.push(next)
        prev[next] = cell
        dist[next] = dist[cell]+1
      }
    }
  }
  return {prev,dist,cells}
}

function pathTo(tree, end) {
  const path = []
  for (let i=end; i !== tree.prev[i]; i=tree.prev[i]) path.push(i)
  return path.reverse()
}

function garden(seed, level) {
  const key = seed+'ivory~'+level
  const rand = randomStream(key)
  const pick = list => list[Math.floor(rand()*list.length)]
  const w = Math.min(31,11+4*level), h = Math.min(21,9+2*level)
  const size = w*h, start = size-w, gate = w-1
  const x = i => i%w, y = i => Math.floor(i/w)
  const range = (a,b) => Math.hypot(x(a)-x(b), y(a)-y(b))
  const links = Array.from({length:size},()=>[])
  const neighbors = i => [i+1,i-1,i-w,i+w].filter(j=>j>=0 && j<size && range(i,j)===1)
  function carve(a,b) {
    links[a].push(b)
    links[b].push(a)
  }
  const stack = [start]
  while (stack.length) {
    const cell = stack.at(-1)
    const next = pick(neighbors(cell).filter(j=>!links[j].length))
    if (next===undefined) stack.pop()
    else {
      carve(cell,next)
      stack.push(next)
    }
  }
  // Braid selected dead ends back into another corridor.
  for (let i=0;i<size;i++) {
    if (links[i].length===1 && rand()<0.53)
      carve(i,pick(neighbors(i).filter(j=>!links[i].includes(j))))
  }
  const fromStart = traversal(links,start)
  const fromGate = traversal(links,gate)
  const detour = i => fromStart.dist[i]+fromGate.dist[i]-fromStart.dist[gate]
  const shards = [], roots = [start,gate]
  const count = Math.min(5,3+Math.floor(level/2))
  for (let k=0;k<count;k++) {
    let best = -Infinity, target
    for (let i=0;i<size;i++) {
      if (roots.includes(i) || !detour(i)) continue
      const space = Math.min(...roots.map(j=>range(i,j)))
      const score = space + Math.min(detour(i),14)*0.15 + (links[i].length===1?1.6:0) + rand()*1.6
      if (score>best) {
        best = score
        target = i
      }
    }
    if (target===undefined) throw Error('Insufficient branches')
    shards.push(target)
    roots.push(target)
  }
  // With at most five shards we can score every visit order exactly.
  const trees = new Map(roots.map(i=>[i,traversal(links,i)]))
  let solution
  function tour(cell,left,path) {
    const tree = trees.get(cell)
    if (!left.length) {
      const route = path.concat(pathTo(tree,gate))
      if (!solution || route.length<solution.length) solution=route
    }
    for (const j of left) tour(j,left.filter(i=>i!==j),path.concat(pathTo(tree,j)))
  }
  tour(start,shards,[])
  return {w,h,size,key,level,start,gate,links,x,y,range,shards,solution}
}
