import { skiPlane, crosswind, fly, terrainContact } from './flight-model.js'
import { passCanyonGate } from './gates.js'
import { updateDelivery, releaseSupplies } from './airdrop.js'
import { tryLanding, finishApproach } from './glacier-landing.js'
import { weather } from './route.js'
import { damp } from './math.js'

export const tick = 1 / 90

export class Sortie {
  constructor(level = 0, seed = 1, sound = () => {}) {
    this.level = level
    this.weather = weather[level]
    this.seed = seed
    this.sound = sound
    this.plane = skiPlane()
    this.mode = 'flying'
    this.phase = 'takeoff'
    this.fuel = this.weather.fuel
    this.hull = 100
    this.goAround = false
    this.time = this.gate = this.next = this.shake = this.finishTime = 0
    this.wind = this.score = this.cleared = this.delivered = 0
    this.camera = { x: 0, y: 0, bank: 0 }
  }

  award(points, label, cue, duration = 1.38) {
    this.score += points
    this.popup = { label, points, age: 0, duration }
    this.sound(cue)
  }

  notice(label, detail, duration = 1.5) {
    this.popup = { label, detail, duration, age: 0 }
  }

  damage(cost, why) {
    this.hull = Math.max(0, this.hull - cost)
    this.shake = 9
    this.notice(why, 'Hull −' + cost + '%')
    this.sound('metal')
    if (!this.hull) this.crash('Airframe failure')
  }

  crash(reason) {
    this.mode = 'crash'
    this.hull = 0
    this.plane.y = Math.max(0,this.plane.y)
    this.cargo = null
    this.reason = this.fuel <= 0 ? 'Out of fuel' : reason
    this.finishTime = 0
    this.popup = null
    this.shake = 14
    this.sound('crash')
  }

  step(axes, dt = tick) {
    if (this.mode === 'crash') {
      this.finishTime += dt
      this.shake = Math.max(0, this.shake - 17 * dt)
      if (this.finishTime > 1.45) this.mode = 'wreck'
      return
    }
    if (this.mode !== 'flying') return
    this.time += dt
    if (this.popup && (this.popup.age += dt) > this.popup.duration) this.popup = null
    const gust = this.warning
    const stalling = this.plane.stall
    crosswind(this)
    if (!gust && this.warning) this.sound('wind')
    if (this.phase === 'rollout' || this.phase === 'climb') {
      finishApproach(this, dt)
    } else {
      if (axes.release) releaseSupplies(this)
      fly(this, axes, dt)
      if (this.plane.stall && !stalling) this.sound('stall')
      if (this.phase === 'gates') passCanyonGate(this)
      if (this.phase === 'drop') updateDelivery(this, dt)
      if (this.phase === 'landing') tryLanding(this)
      const airborne = ['gates','drop','landing'].includes(this.phase)
      if (airborne && this.mode === 'flying') terrainContact(this)
    }
    const p = this.plane
    this.camera.x = damp(this.camera.x, p.x, 5, dt)
    this.camera.y = damp(this.camera.y, p.y, 6, dt)
    this.camera.bank = damp(this.camera.bank, p.bank, 3, dt)
  }
}
