import { painting, at, line, dot, glint, repeat } from './art.js'

const frames = () => Array.from(document.querySelectorAll('#twins .frame'))
export function canvas(scene, side, id, seed, demo = [], playable = false) {
  const label = 'Canvas ' + (side ? 'II' : 'I')
  return `<figure class="frame">
    <svg ${playable ? 'tabindex="0" class="picture"' : ''} viewBox="0 0 600 600"
      role="img" aria-label="${label}, ${scene.name}" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <clipPath id="${id}-lens"><circle r="37"/></clipPath>
        <radialGradient id="${id}-spot">
          <stop offset=".55" stop-color="#ffed70" stop-opacity=".02"/>
          <stop offset="1" stop-color="#ffea53" stop-opacity=".48"/>
        </radialGradient>
      </defs>
      <g id="${id}-art">${painting(scene,side===1,id,seed)}</g>
      <g class="lens"></g>
      <g class="spot"></g>
      <g class="marks">${demo.map(d=>ring(d,false)).join('')}</g>
      <g class="effect"></g>
    </svg>
    <i></i><i></i><i></i><i></i>
    <figcaption>${label}</figcaption>
  </figure>`
}

function ring(d,animate) {
  const radius = Math.min(36, d.r-1)
  const marks = dot(0,0,radius,'none','#013f43',10) + dot(0,0,radius,'none','#0affa6',7.5) +
    dot(0,0,radius-2,'none','#eaffc4',2.6) +
    at(radius*.74,radius*.74,
      dot(0,0,11,'#053d3e','#9fffc6',2.5) + line('M-5 0L-1 4L6 -4','#a1ffbd',3.8)) +
    glint(-radius*.8,-radius*.74,.86) + glint(-radius*.43,-radius,.47)
  const sparks = animate?repeat(10,i =>
    at(0,0,`<g class="spark">${glint(0,-30,.9,i%2?'#fff8af':'#47ffba')}</g>`,1,36*i)):''
  return at(d.x,d.y,`<g data-ring="${d.id}" class="ring ${animate?'bloom':''}">${marks}</g>${sparks}`)
}

export function twins(scene, seed, select, move, leave) {
  document.querySelector('#twins').innerHTML = [0,1].map(side=>
    canvas(scene,side,`view${side}`,seed,[],true)).join('')
  frames().forEach((el,side)=>{
    const svg = el.querySelector('.picture')
    function position(event) {
      const rect = svg.getBoundingClientRect()
      return [side,600*(event.clientX-rect.left)/rect.width,600*(event.clientY-rect.top)/rect.height]
    }
    svg.addEventListener('click', e=>select(...position(e)))
    svg.addEventListener('pointermove',e=>move(...position(e)))
    svg.addEventListener('pointerleave',leave)
  })
}

export function found(d, animate = true) {
  for (const el of frames()) {
    const layer = el.querySelector('.marks')
    layer.insertAdjacentHTML('beforeend', ring(d,animate))
    if (animate) {
      const group = layer.lastElementChild
      // Remove transient sparks after the burst, leaving the permanent seal intact.
      setTimeout(()=>group.replaceChildren(group.firstElementChild),850)
    }
  }
}

export function pulse(d) {
  for (const el of frames()) {
    el.querySelector(`[data-ring="${d.id}"]`).animate(
      [{scale:'1'},{scale:'1.16',offset:.42},{scale:'1'}],{duration:360})
  }
}

export function miss(side,x,y,freeze=false) {
  const frame = frames()[side]
  const cross = 'M-14 -14L14 14M-14 14L14 -14'
  const effect = at(x,y,`<g class="miss">
    ${freeze?'':'<circle class="ripple" r="30" fill="none" stroke="#ff6860" stroke-width="4"/>'}
    ${dot(0,0,29,'#671432','#ffe9c6',2.5)}${dot(0,0,25,'none','#ff4757',4)}
    ${line(cross,'#ff6573',8)}${line(cross,'#ffdfb9',2)}
    <text x="${Math.max(34-x,Math.min(566-x,0))}" y="${y<72?64:-39}" text-anchor="middle" fill="#ff747b" stroke="#43152b"
      stroke-width="6" paint-order="stroke" font-size="32" font-weight="900">−5s</text>
    </g>`)
  const layer = frame.querySelector('.effect')
  layer.insertAdjacentHTML('beforeend',effect)
  if (freeze) return
  const icon = layer.lastElementChild
  setTimeout(()=>icon.remove(),960)
  frame.animate([0,-5,4,-3,2,0].map(x=>({transform:`translateX(${x}px)`})),{duration:245})
}

export function spotlight(hint) {
  frames().forEach((el,side)=>{
    const show = hint && side===hint.side
    el.querySelector('.spot').innerHTML = !show?'':at(hint.x,hint.y,`<g class="spotlight">
      ${dot(0,0,88,`url(#view${side}-spot)`,'#ffca41',5)}
      ${dot(0,0,88,'none','#fffec5',2.6)}
      <circle r="79" fill="none" stroke="#fff8aa" stroke-width="3" stroke-dasharray="5 10"/>
      ${glint(-58,65,1.2)}${glint(72,-49,1.2)}</g>`)
  })
}

export function lens(side,x,y) {
  frames().forEach((frame,i)=>{
    const layer = frame.querySelector('.lens')
    if (i!==side) {
      if (layer.firstChild) layer.replaceChildren()
      return
    }
    if (!layer.firstChild) {
      layer.innerHTML = `<g clip-path="url(#view${i}-lens)">
        <use href="#view${i}-art"/></g>` +
        line('M27 28L48 50','#152a39',12)+line('M27 28L48 50','#e5b85a',7) +
        dot(0,0,38,'none','#092939',6)+dot(0,0,38,'none','#ffe4a0',3) +
        line('M-28 -12Q-23 -25 -10 -28','#fff9ce',3) +
        line('M-7 0H7M0 -7V7','#17253d',3)+line('M-7 0H7M0 -7V7','#fff',1.3)
    }
    layer.setAttribute('transform',`translate(${x} ${y})`)
    layer.querySelector('use').setAttribute('transform',`scale(1.35) translate(${-x} ${-y})`)
  })
}
