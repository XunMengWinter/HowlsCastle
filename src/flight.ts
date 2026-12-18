import { MathUtils } from 'three'
import { clamp, cos, damp, sin, tau } from './math.ts'

const smooth = MathUtils.smoothstep
export const foldHeight = 3.6
type Stage = 'ground' | 'prepare' | 'takeoff' | 'fly' | 'brake' | 'descend' | 'settle'

// Clearance is measured from the terrain under the castle, in world units.
export class Flight {
  stage: Stage = 'ground'
  time = 0
  height = 0
  velocity = 0
  climb = 0
  bank = 0
  pitch = 0
  beat = 0
  spread = 0
  power = 0
  compression = 0
  private motor = 0
  private approach = 0
  private duration = 0

  // A route bookmark may be taken mid-braking or mid-descent. Keep the
  // initial altitude so resuming does not start a second landing manoeuvre.
  get snapshot() {
    const { stage, time, height, velocity, climb, bank, pitch, beat, spread, power, compression, approach } = this
    return { stage, time, height, velocity, climb, bank, pitch, beat, spread, power, compression, approach }
  }
  restore(state: Flight['snapshot']) {
    const { stage, time, height, velocity, climb, bank, pitch, beat, spread, power, compression, approach } = state
    if (!['ground', 'prepare', 'takeoff', 'fly', 'brake', 'descend', 'settle'].includes(stage) ||
      ![time, height, velocity, climb, bank, pitch, beat, spread, power, compression, approach].every(Number.isFinite) ||
      time < 0 || time > 1800 || height < 0 || height > 64 || approach < 0 || approach > 64 ||
      Math.abs(velocity) > 17 || Math.abs(climb) > 12 || Math.abs(bank) > .4 || Math.abs(pitch) > .5 ||
      spread < 0 || spread > 1 || power < 0 || power > 1 || Math.abs(compression) > 1 ||
      ((stage === 'ground' || stage === 'prepare' || stage === 'settle') && height !== 0) ||
      (stage === 'descend' && approach < 4)) throw Error('无效的飞行状态')
    Object.assign(this, { stage, time, height, velocity, climb, bank, pitch, beat, spread, power, compression })
    this.motor = velocity
    this.approach = approach
    this.duration = 1.8 + approach / 7
  }

  get tuck() {
    return smooth(this.height, 0, foldHeight)
  }
  get airborne() {
    return this.stage !== 'ground' && this.stage !== 'prepare'
  }
  private enter(stage: Stage) {
    this.stage = stage
    this.time = 0
  }
  toggle() {
    if (this.stage === 'ground') {
      this.power = 1
      this.beat = 0
      this.enter('prepare')
    } else if (this.stage === 'fly') {
      this.enter('brake')
    }
  }
  step(dt: number, throttle: number, turn: number, vertical: number, boost: boolean, planted: boolean) {
    if (this.stage === 'ground') return
    this.time += dt
    const t = this.time
    const pilot = this.stage === 'fly'
    const throttleScale = pilot ? 1 : this.stage === 'takeoff' ? smooth(this.height, 4, 11) : 0
    const speed = throttle * (throttle < 0 ? 5 : boost ? 17 : 9)
    if (!throttleScale || this.motor * throttle <= 0) this.motor = this.velocity
    this.motor = damp(this.motor, speed * throttleScale, throttleScale ? 1.65 : 4, dt)
    this.velocity = this.motor
    this.climb = damp(this.climb, pilot ? vertical * (boost ? 12 : 7) : 0, 3, dt)
    this.bank = damp(this.bank, -turn * 0.24 * this.tuck, 3, dt)
    const flare = this.stage === 'takeoff' ? 0.1 : this.stage === 'brake' ? 0.09 : 0
    this.pitch = damp(this.pitch, this.tuck * (this.climb * 0.012 - this.velocity * 0.004 + flare), 3.2, dt)

    // Wind up against planted feet. The first power stroke starts at liftoff.
    if (this.stage === 'prepare') {
      this.spread = smooth(t, 0.08, 1.24)
      this.compression = 0.27 * smooth(t, 0.3, 0.91) * (1 - smooth(t, 0.91, 1.24))
      if (t >= 1.24 && planted) this.enter('takeoff')
      return
    }
    if (this.stage === 'takeoff') {
      this.height = 12 * smooth(t, 0, 3)
      if (t >= 3) this.enter('fly')
    } else if (pilot) {
      this.height = clamp(this.height + this.climb * dt, 4, 64)
      if (this.height === 4 || this.height === 64) this.climb = 0
    } else if (this.stage === 'brake') {
      this.height = clamp(this.height + this.climb * dt, 4, 64)
      if (t >= 1.25) {
        this.velocity = this.climb = 0
        this.approach = this.height
        this.duration = 1.8 + this.height / 7
        this.enter('descend')
      }
    } else if (this.stage === 'descend') {
      this.height = this.approach * (1 - smooth(t, 0, this.duration))
      if (t >= this.duration) this.enter('settle')
    } else {
      this.compression = 0.22 * sin(Math.PI * smooth(t, 0, 0.64)) * (1 - smooth(t, 0.1, 0.64))
      this.spread = 1 - smooth(t, 0.12, 1.32)
      if (t >= 1.32) this.enter('ground')
    }
    const effort = pilot ? clamp(0.46 + this.climb * 0.06 + Math.abs(this.velocity) * 0.012, 0.18, 1) : 1
    this.power = damp(this.power, effort, 3, dt)
    this.beat += dt * tau * (0.44 + this.power * 0.42)
  }
  get heave() {
    return -this.compression + this.tuck * (0.12 * sin(this.beat * 0.43) - 0.15 * cos(this.beat - 0.7))
  }
}
