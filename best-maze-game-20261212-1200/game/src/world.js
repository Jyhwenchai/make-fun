function runGame(g) {
  const rng = randomStream(g.key+'wisps')
  const state = {
    g, cell:g.start, to:null, fraction:0, time:0, steps:0, started:false, won:false,
    seen:new Set(), trail:new Set(), collected:new Set(), wisps:[], stun:0, shield:0,
    held:[], queued:[], route:[], notice:'', fade:0, effects:[], signal:()=>{}
  }
  const s=state
  function reveal(cell) {
    s.trail.add(cell)
    for(let i=0;i<g.size;i++) if(g.range(i,cell)<=3.55) s.seen.add(i)
  }
  s.reveal=reveal
  reveal(g.start)

  function spawn() {
    const positions=g.links.map((_,i)=>i).filter(i=>g.range(s.cell,i)>6 &&
      i!==g.gate && !g.shards.includes(i) && s.wisps.every(w=>g.range(w.cell,i)>2))
    const cell=positions[Math.floor(rng()*positions.length)]
    return {cell, to:g.links[cell][0], fraction:0}
  }
  for(let i=0;i<Math.min(3,1+Math.floor(g.level/2));i++) s.wisps.push(spawn())

  s.position = entity => {
    const {cell,to,fraction:t}=entity
    const axis=f=>f(cell)*(1-t)+f(to??cell)*t
    return [axis(g.x),axis(g.y)]
  }
  function tell(msg,kind) {
    s.notice=msg
    s.fade=1.8
    s.signal(kind)
    if(kind) s.effects.push({cell:s.cell,age:0,kind})
  }
  function arrive() {
    s.cell=s.to
    s.to=null
    s.fraction=0
    s.steps++
    s.signal('step')
    reveal(s.cell)
    if(g.shards.includes(s.cell) && !s.collected.has(s.cell)) {
      s.collected.add(s.cell)
      if(s.collected.size===g.shards.length) tell('Gate unlocked','gate')
      else tell('Ember shard found','shard')
    }
    if(s.cell===g.gate) {
      if(s.collected.size===g.shards.length) {
        s.won=true
        s.signal('win')
      } else tell('Gate sealed · Find every shard')
    }
  }

  function beginStep() {
    if(s.to!==null || s.stun>0 || s.won) return
    const legal=d=>g.links[s.cell].includes(s.cell+d)
    const turn=s.queued.findIndex(legal)
    if(turn===-1) s.queued=[]
    const dir=turn<0 ? s.held.find(legal) : s.queued.splice(0,turn+1).at(-1)
    const next=dir===undefined ? s.route.shift() : s.cell+dir
    if(next!==undefined) {
      s.to=next
      if(!s.started) {
        s.started=true
        s.onStart?.()
      }
    }
  }
  s.press=d=>{
    s.route=[]
    s.held=[d,...s.held.filter(i=>i!==d)]
    s.queued=s.to===null && !s.stun?[]:[...s.queued,d].slice(-2)
    beginStep()
  }
  s.release=d=>s.held=s.held.filter(i=>i!==d)
  s.clearKeys=()=>{s.held=[]; s.queued=[]}
  s.go=cell=>{
    s.clearKeys()
    s.route=pathTo(traversal(g.links,s.to??s.cell),cell)
    beginStep()
  }
  function advance(dt) {
    s.stun=Math.max(0,s.stun-dt)
    s.shield=Math.max(0,s.shield-dt)
    s.fade=Math.max(0,s.fade-dt)
    s.effects=s.effects.filter(e=>(e.age+=dt)<0.78)
    beginStep()
    if(s.to!==null && !s.stun) {
      s.fraction+=dt*6.3
      if(s.fraction>=1) arrive()
    }
    if(s.won) return
    const [x,y]=s.position(s)
    for(const wisp of s.wisps) {
      wisp.fraction+=dt*(1.18+Math.min(5,g.level)*0.09)
      if(wisp.fraction>=1) {
        const last=wisp.cell
        wisp.cell=wisp.to
        const turns=g.links[wisp.cell].filter(n=>n!==last)
        wisp.to=turns[Math.floor(rng()*turns.length)]??last
        wisp.fraction-=1
      }
      const [a,b]=s.position(wisp)
      if(!s.shield && Math.hypot(x-a,y-b)<0.56) {
        s.time+=5
        s.shield=2
        s.stun=0.44
        Object.assign(wisp,spawn())
        tell('Mist wisp  +5s','hit')
      }
    }
  }
  s.tick=dt=>{
    if(!s.started || s.won) return
    s.time+=dt
    for(let t=Math.min(dt,0.25);t>0 && !s.won;t-=1/90) advance(Math.min(t,1/90))
  }
  s.stars=()=>{
    const cost=(s.steps+s.time*1.5)/g.solution.length
    return cost<=2.55?3:cost<=4.4?2:1
  }
  return s
}
