// Walk an actual prefix of the optimal tour. No clock or saved records are used.
function stage(s,mode) {
  const {g}=s
  const play=mode==='play'
  let stop=g.solution.length
  if(play) {
    let best=Infinity
    const order=g.solution.filter(i=>g.shards.includes(i))
    const last=[...new Set(order)].at(-1)
    const first=g.solution.findIndex(i=>g.shards.includes(i))
    for(let k=first;k<g.solution.indexOf(last);k++) {
      const i=g.solution[k]
      const remaining=g.shards.filter(j=>!g.solution.slice(0,k+1).includes(j))
      const score=Math.abs(g.x(i)-g.w/2)+Math.abs(g.y(i)-g.h/2)+
        4*remaining.length+(remaining.some(j=>g.range(i,j)<=3.5)?0:5)+
        (g.shards.includes(i)?5:0)
      if(score<best) {best=score;stop=k+1}
    }
  }
  for(const cell of g.solution.slice(0,stop)) {
    s.cell=cell
    s.reveal(cell)
    if(g.shards.includes(cell)) s.collected.add(cell)
  }
  if(play) {
    // Include a scouting pass at the gate without moving the staged player.
    for(const cell of g.solution.slice(-3)) s.reveal(cell)
  } else {
    for(let i=0;i<g.size;i++) s.seen.add(i)
  }
  s.won=!play
  s.started=true
  s.steps=stop
  s.time=stop*0.61+4
  const vacant=[...s.seen].filter(i=>g.range(s.cell,i)>3 && !g.shards.includes(i) && g.gate!==i)
  vacant.sort((a,b)=>g.range(a,Math.floor(g.size*.53))-g.range(b,Math.floor(g.size*.53)))
  s.wisps.forEach((w,i)=>{w.cell=vacant[i*9]??w.cell; w.to=g.links[w.cell][0]})
}
