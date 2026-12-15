import { repeat } from './art.js'
import { canvas } from './panels.js'

const $ = id => document.getElementById(id)
export const number = n => n.toLocaleString('en-US')
export function clock(seconds) {
  const total = Math.ceil(seconds)
  return `${Math.floor(total/60)}:${String(total%60).padStart(2,'0')}`
}
const shapes = {
  sound: '<path d="M4 13h5l7-6v20l-7-6H4z" fill="currentColor"/><path d="M21 12q4 5 0 10m4-15q9 10 0 20"/>',
  mute: '<path d="M4 13h5l7-6v20l-7-6H4z" fill="currentColor"/><path d="M22 13l8 8m0-8l-8 8"/>',
  pause: '<path d="M12 8v18M22 8v18" stroke-width="5"/>',
  hint: '<path d="M13 24c0-6-6-6-6-13a10 10 0 1 1 20 0c0 7-6 7-6 13zm1 4h6m-5 3h4M13 10q0-3 4-4M17 24v-8l-3-3m3 3l3-3"/>',
  clock: '<circle cx="17" cy="18" r="12.5"/><path d="M14 2h6m-3 4V2m10 6 2-2m-12 5v8l5 3"/>',
  flame: '<path d="M16 32C1 32 1 18 9 11Q8 17 13 18Q22 8 13 1C26 2 26 15 25 17L29 12C35 25 27 32 16 32" fill="#ff6e36" stroke="#ff993f" stroke-width="1.3"/><path d="M16 32Q8 29 13 21L16 24Q21 19 20 14Q29 27 19 32" stroke="none" fill="#ffe766"/>',
  star: '<path d="M17 2l4.8 9.2L32 13l-7.4 7.5L26.3 31 17 26l-9.3 5 1.7-10.5L2 13l10.2-1.8Z" fill="currentColor" stroke-width="1.5"/><path d="M17 5l.2 12L5 14l8.5-1.2Z" fill="#fff" opacity=".45" stroke="none"/>',
  mouse: '<rect x="7" y="2" width="20" height="30" rx="10"/><path d="M17 3v10M7 14h20"/><path d="M15 4q-6 2-6 8h6z" fill="currentColor"/>',
  check: '<path d="M5 18l8 8L29 8" stroke-width="4"/>',
  eye: '<path d="M2 17Q17-5 32 17Q17 39 2 17Z"/><circle cx="17" cy="17" r="6"/>',
  brush: '<path d="M12 20L29 3Q35 3 21 19L16 24ZM14 23Q7 18 6 26Q6 30 2 30Q17 34 14 23Z" fill="currentColor"/>',
  arrow: '<path d="M5 17h24m-9-9 9 9-9 9" stroke-width="3"/>',
  compass: '<circle cx="17" cy="17" r="14"/><path d="M7 27l7-13 13-7-7 13zM14 14l6 6"/>',
  sparkle: '<path d="M17 1Q19 15 32 17Q19 19 17 33Q15 19 2 17Q15 15 17 1Z" fill="currentColor"/>'
}
const icon = name=>`<svg class="icon ${name}" aria-hidden="true" viewBox="0 0 34 34" fill="none"
  stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`
const button = (action,text,style='')=>`<button data-action="${action}" class="${style}">${text}</button>`
const key = k=>`<kbd>${k}</kbd>`
const emblem = `<svg class="emblem" viewBox="0 0 72 72" fill="none" stroke-linecap="round">
  <circle cx="36" cy="36" r="32" stroke="#f5c572" stroke-width="2"/>
  <path d="M36 0l5 5-5 5-5-5ZM36 62l5 5-5 5-5-5Z" fill="#ffda87"/>
  <g stroke="#ffce79" stroke-width="2">${repeat(9,i=>`<path transform="rotate(${20*i-80} 36 39)" d="M36 22V${i%2?16:13}"/>`)}</g>
  <path d="M22 39a14 14 0 0 1 28 0Z" fill="#ffb34b"/>
  <path d="M9 40h54M17 46q5 4 12 0t13 0t13 0M23 53q5 4 12 0t13 0" stroke="#84e7d3" stroke-width="3"/>
  </svg>`

export function soundButton(muted) {
  for(const el of document.querySelectorAll('[data-action="sound"]')){
    el.innerHTML=icon(muted?'mute':'sound')
    el.title=muted?'Turn sound on (M)':'Mute sound (M)'
    el.setAttribute('aria-label',el.title)
    el.setAttribute('aria-pressed',String(muted))
  }
}

export function header(index,scene,muted) {
  $('hud').innerHTML = `
    <div class="identity">${emblem}<div><small>Twinlight Atelier</small><h1>${scene.name}</h1></div></div>
    <div class="stat remaining"><b><span id="left"></span> LEFT</b><div id="dots">${repeat(scene.differences.length,()=>'<i></i>')}</div></div>
    <div class="stat timer"><b>${icon('clock')}<span id="clock"></span></b><div class="track"><div id="timebar"></div></div></div>
    <div class="stat score"><small>Score</small><b id="score"></b></div>
    <div class="stat chain"><small>Combo</small><b>${icon('flame')}<span id="combo"></span></b></div>
    <div class="actions"><button id="hint" title="Hint (H) · 50 points" data-action="hint">${icon('hint')}Hint<span id="uses"></span></button>
    ${button('sound','','round')}<button class="round" data-action="pause" title="Pause (Esc)" aria-label="Pause">${icon('pause')}</button></div>`
  $('strip').innerHTML = `
    <div class="instruction">${icon('mouse')}Click either canvas<span class="penalty">−5s on a miss</span></div>
    <div class="centerHint">${key('H')} Hint ${key('M')} Sound ${key('Esc')} Pause</div>
    <div class="progress">Scene ${index+1} / 3 <div>${repeat(3,i=>`<i class="${i===index?'current':i<index?'done':''}"></i>`)}</div></div>
    <div id="toast" hidden></div>`
  soundButton(muted)
}

export function update(hunt,shot) {
  const {timeLeft,found,hints,scene}=hunt
  const left=scene.differences.length-found.size
  const put=(id,value)=>{ if ($(id).textContent!==String(value)) $(id).textContent=value }
  put('left',left)
  put('clock',clock(timeLeft))
  put('score',number(hunt.score))
  put('combo',`×${Math.max(1,hunt.combo)}`)
  put('uses',`×${hints}`)
  $('combo').parentNode.classList.toggle('cool',!hunt.combo)
  $('hint').disabled=hints===0 || !!hunt.hint
  Array.from($('dots').children).forEach((dot,i)=>dot.classList.toggle('lit',i<found.size))
  const ratio=timeLeft/scene.seconds
  const timer=$('clock').closest('.timer')
  timer.style.setProperty('--bar',ratio<=.22?'#ff6664':ratio<=.75?'#ffbc50':'#62ebaf')
  timer.classList.toggle('urgent', timeLeft<=10 && !shot)
  timer.classList.toggle('low',ratio<=.22)
  $('timebar').style.transform=`scaleX(${ratio})`
}

export function feedback(type) {
  const ids=type==='find'?['left','score','combo']:['clock']
  for(const id of ids) {
    $(id).animate([{transform:'scale(1)'},{transform:'scale(1.12)',color:type==='find'?'#b6ffdf':'#ff626c',offset:.33},{transform:'scale(1)'}],{duration:390})
  }
}

let toastTimer
export function toast(message,points,freeze=false) {
  clearTimeout(toastTimer)
  const el=$('toast')
  el.innerHTML=(points>0?icon('check'):icon('hint')) + message + `<b>${points>0?'+':''}${points}</b>`
  el.hidden=false
  $('announce').textContent=message
  if(!freeze) {
    el.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],{duration:210})
    toastTimer=setTimeout(()=>{el.hidden=true},1900)
  }
}

function rules() {
  return `<div class="rules">
    <p>${icon('mouse')}Click a change on either canvas.</p>
    <p>${icon('clock')}Each wrong click costs 5 seconds.</p>
    <p>${icon('flame')}Find another within 8s to chain.</p>
    <p>${icon('hint')}Press H for a hint. It costs 50 points.</p>
  </div>`
}

function shimmer(count,rand) {
  return `<div class="dust">${repeat(count,i=>`<i style="left:${rand()*100}%;top:${rand()*100}%;transform:rotate(${rand()*360}deg) scale(${.45+rand()});color:${['#ffd370','#7ef1c8','#ff9972'][i%3]}">${i%4?'':icon('sparkle')}</i>`)}</div>`
}

export function start(scenes,seed,rand,muted) {
  $('feature').innerHTML=`
    ${shimmer(58,rand)}
    <div class="welcome">
      <h1>${icon('sparkle')} Twinlight Atelier ${icon('sparkle')}</h1>
      <p>A travelling painter’s second canvas has changed. Find every difference before the gallery lights dim.</p>
      <div class="intro">
        ${[0,1].map(i=>canvas(scenes[0],i,'demo'+i,seed,scenes[0].differences.slice(0,2))).join('')}
        <div class="lesson"><h2>How to Play</h2>${rules()}
          ${button('begin','Begin '+icon('arrow'),'primary')}</div>
      </div>
      <div class="sceneList">${scenes.map((s,i)=>`<div>
        ${canvas(s,0,'scene'+i,seed)}<div><h3>${s.name}</h3>
          <span>${s.differences.length} differences</span> ${icon('clock')}${clock(s.seconds)}</div></div>`).join('')}</div>
      <div class="soundNote">${button('sound','','round')} Sound begins with play ${key('M')} Toggle sound</div>
    </div>`
  soundButton(muted)
}

const stars=n=>`<div class="stars">${repeat(3,i=>`<i class="${i<n?'earned':''}">${icon('star')}</i>`)}</div>`

export function album(scenes,results,seed,rand) {
  const accuracy = Math.round(100*27/(27+results.reduce((s,r)=>s+r.mistakes,0)))
  const best=Math.max(...results.map(r=>r.bestCombo))
  const awards=[
    ['eye','Sharp Eye',results.some(r=>!r.mistakes),'Complete a scene without a miss'],
    ['brush','Swift Brush',results.some(r=>r.timeLeft>=60),'Finish a scene with at least 60s left'],
    ['compass','No Hints',results.every(r=>r.hints===3),'Finish the campaign without hints'],
    ['flame','Combo ×4',best>=4,'Find four changes in a combo']
  ]
  $('feature').innerHTML=`
    <div class="album">
      <small>Twinlight Atelier</small><h1>Gallery Complete</h1>
      <div class="totals">
        <div><small>Total score</small><b>${number(results[2].score)}</b></div>
        <div><small>Finds</small><b>27/27</b></div>
        <div><small>Best combo</small><b>×${best}</b></div>
        <div><small>Accuracy</small><b>${accuracy}%</b></div>
      </div>
      <div class="collection">${scenes.map((s,i)=>`<div>${canvas(s,0,'final'+i,seed)}<h3>${s.name}</h3>${stars(results[i].stars)}</div>`).join('')}</div>
      <div class="awards">${awards.map(([symbol,name,lit,reason])=>`<span title="${reason}" class="${lit?'earned':''}">${icon(symbol)} ${name}</span>`).join('')}</div>
      ${button('again','Play Again '+icon('arrow'),'primary')}
    </div>${shimmer(86,rand)}`
}

export function modal(phase,hunt,index,result,rand) {
  const found=hunt.found.size, total=hunt.scene.differences.length
  $('modal').hidden=false
  $('modal').className=phase
  const restart=button('restart','Restart scene')
  const resume=button('resume','Resume','primary')
  const retry=button('retry','Retry scene','primary')
  const card=(title,body,buttons)=>`<div class="dialog"><small>${hunt.scene.name}</small><h2>${title}</h2>${body}<div class="choices">${buttons}</div></div>`
  switch(phase){
    case 'paused':
      $('modal').innerHTML=card('Paused',`<p>${found} of ${total} found &nbsp; · &nbsp; ${clock(hunt.timeLeft)} left</p>`,resume+restart+button('help','How to Play'))
      break
    case 'help':
      $('modal').innerHTML=card('How to Play',rules()+`<p>Move the lens with the arrow keys. Tab switches canvases. Enter or Space marks a change.</p><p>R restarts the scene. M toggles sound. Esc pauses.</p>`,button('pause','Back','primary'))
      break
    case 'restart':
      $('modal').innerHTML=card('Restart scene?',`<p>You’ll lose the finds and points from this scene.</p>`,button('cancel','Cancel','primary')+button('retry','Restart scene'))
      break
    case 'failed':
      $('modal').innerHTML=card('Lights out',`<p>You found ${found} of ${total} changes before time ran out.</p>`,retry+button('again','Restart campaign'))
      break
    case 'complete': {
      $('modal').innerHTML=shimmer(92,rand)+card('Canvas complete!',stars(result.stars)+
        `<p>${total} found &nbsp; · &nbsp; ${clock(hunt.timeLeft)} left &nbsp; · &nbsp; ${hunt.mistakes} misses<br>Score <strong id="tally">0</strong></p>`,
        button('next',(index===2?'View Album':'Next Canvas')+icon('arrow'),'primary'))
      const tally=$('tally'), start=performance.now()
      function count(now){
        if(!tally.isConnected) return
        const t=Math.min(1,(now-start)/930)
        tally.textContent=number(Math.round(result.score*(1-(1-t)**3)))
        if(t<1) requestAnimationFrame(count)
      }
      requestAnimationFrame(count)
      break
    }
  }
  $('modal').querySelector('button').focus({preventScroll:true})
}
