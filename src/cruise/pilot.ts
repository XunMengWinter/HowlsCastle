import { clamp, lerp, sin, cos, ground } from '../math.ts'
import { Walker } from '../walk.ts'
import { distance, inside, safeGround } from '../world.ts'
import { room } from '../collision.ts'
import { chapters, classicIndices, course, origin, sections, start, total } from './route.ts'

export const angleDelta = (a: number, b: number) => Math.atan2(sin(b - a), cos(b - a))

// Drive a second set of controls, with the same motor, contacts and flight
// phases as manual exploration. The last approach feeds back into waypoint 0.
export class Pilot {
  actor = new Walker()
  index = 0
  laps = 0
  elapsed = 0
  waiting = 0
  private arrived = false
  private departing = false
  private idle = 0
  private classic = false
  // A bookmark from the old route can be halfway down a replaced leg.
  // Keep its original line until the next waypoint, even after a second save.
  get from() {
    if (this.classic) return course[classicIndices[classicIndices.indexOf(this.index) - 1]].to
    return origin(this.index)
  }
  constructor() {
    this.actor.reset(start.x, start.z, 0, false, true)
  }
  // Every named view starts on the same line, at the same height and
  // approaching from the same direction as the continuous trip.
  static at(index: number, laps = 0) {
    const pilot = new Pilot()
    if (index === -1) return pilot
    const point = course[index]?.to
    if (!point?.stop) throw Error('未知的巡航地点')
    const from = origin(index)
    const next = course[(index + 1) % course.length].to
    const heading =
      distance(point, from) > 0.01
        ? Math.atan2(from.z - point.z, point.x - from.x)
        : Math.atan2(point.z - next.z, next.x - point.x)
    const w = pilot.actor
    pilot.index = index
    pilot.laps = laps
    w.reset(point.x, point.z, heading, false, true)
    if (point.altitude) {
      w.position.y += point.altitude
      Object.assign(w.flight, { stage: 'fly', height: point.altitude, spread: 1, power: 0.52 })
    }
    pilot.arrived = true
    return pilot
  }
  get snapshot() {
    const w = this.actor
    return {
      index: this.index,
      classic: this.classic,
      laps: this.laps,
      elapsed: this.elapsed,
      waiting: this.waiting,
      arrived: this.arrived,
      x: w.position.x,
      z: w.position.z,
      heading: w.heading,
      phase: w.phase,
      speed: w.speed,
      turn: w.turn,
      flight: w.flight.snapshot,
    }
  }
  static resume(data: Pilot['snapshot'], version = 2) {
    if (version === 1 && Number.isInteger(data.index)) {
      const index = classicIndices[data.index]
      data = { ...data, index, classic: !!course[index - 1]?.to.extra }
    }
    const { index, laps, elapsed, waiting, arrived, x, z, heading, phase, speed, turn, flight } = data
    if (
      !Number.isInteger(index) ||
      !course[index] ||
      typeof data.classic !== 'boolean' ||
      (data.classic && (classicIndices.indexOf(index) < 1 || !course[index - 1].to.extra)) ||
      !Number.isSafeInteger(laps) ||
      laps < 0 ||
      typeof arrived !== 'boolean' ||
      ![elapsed, waiting, x, z, heading, phase, speed, turn].every(Number.isFinite) ||
      elapsed < 0 ||
      waiting < 0 ||
      waiting > course[index].to.hold + 3 ||
      Math.abs(speed) > 1.01 ||
      Math.abs(turn) > 1.01 ||
      !inside(data)
    )
      throw Error('无效的巡航记录')
    const pilot = new Pilot(),
      w = pilot.actor
    pilot.index = index
    pilot.laps = laps
    pilot.classic = data.classic
    pilot.elapsed = elapsed
    pilot.waiting = waiting
    pilot.arrived = arrived
    w.reset(x, z, heading, false, true)
    Object.assign(w, { phase, speed, turn })
    w.flight.restore(flight)
    w.position.y += w.flight.height
    const a = pilot.from,
      b = pilot.point,
      u = pilot.fraction
    const gap = Math.hypot(x - lerp(a.x, b.x, u), z - lerp(a.z, b.z, u))
    if (
      gap > 16 ||
      (!w.flight.airborne && (!safeGround(data) || !room(data))) ||
      (arrived && (distance(data, b) > 2 || b.altitude > 0 !== w.flight.airborne))
    )
      throw Error('巡航记录已离开路线')
    return pilot
  }
  get point() {
    return course[this.index].to
  }
  get chapter() {
    return course[this.index].chapter
  }
  get highlight() {
    return this.arrived ? this.point.highlight : undefined
  }
  get name() {
    return chapters[this.chapter].name
  }
  get fraction() {
    const a = this.from,
      b = this.point
    const p = this.actor.position
    const u = b.x - a.x,
      v = b.z - a.z
    return this.arrived ? 1 : clamp(((p.x - a.x) * u + (p.z - a.z) * v) / (u * u + v * v || 1), 0, 1)
  }
  get progress() {
    const { metres, offset } = sections[this.index]
    return (offset + metres * this.fraction) / total
  }
  get hour() {
    return this.point.cue === 'lamp' && this.waiting >= 2 ? 3 : course[this.index].hour
  }
  get weather() {
    return course[this.index].weather
  }
  get signal() {
    if (this.point.cue !== 'lamp' || this.waiting < 7) return 0
    return Math.max(0, 13 - this.waiting)
  }
  private next() {
    this.classic = false
    this.arrived = this.departing = false
    this.idle = this.waiting = 0
    if (++this.index === course.length) {
      this.index = 0
      this.laps++
    }
  }
  step(dt: number, onLand: Parameters<Walker['step']>[3]) {
    if (dt <= 0) return
    this.elapsed += dt
    const w = this.actor,
      f = w.flight,
      p = w.position
    const to = this.point
    const fly = to.altitude > 0
    const next = course[(this.index + 1) % course.length].to
    const brake = to.hold > 0 || fly !== next.altitude > 0
    const d = distance(p, to)
    w.throttle = w.vertical = 0
    let turn = 0
    if (f.stage === 'ground' || f.stage === 'fly') {
      if ((f.stage === 'fly') !== fly) {
        if (w.horizontalSpeed < 0.1 && Math.abs(f.climb) < 0.2) {
          if (w.toggleFlight()) this.departing = true
          else this.idle += dt
        }
      } else if (this.arrived) {
        this.waiting += dt
        if (this.waiting >= to.hold && w.horizontalSpeed < 0.1) this.next()
      } else {
        this.departing = false
        const reach = brake ? 0.48 : fly ? Math.min(9, to.speed * 0.76) : 1.34
        if (d < reach) {
          if (brake) this.arrived = true
          else this.next()
        } else {
          const heading = Math.atan2(p.z - to.z, to.x - p.x)
          const err = angleDelta(w.heading, heading)
          turn = clamp(err * (fly ? 2.12 : 3.95), -1, 1)
          const bend = clamp(1.12 - Math.abs(err) * (fly ? 0.94 : 1.29), 0, 1)
          const approach = brake ? Math.min(to.speed, d * (fly ? 0.72 : 1.4)) : to.speed
          w.throttle = (bend * approach) / (fly ? 17 : 5.9 / 2.15)
          if (fly) {
            const from = this.from
            const u = clamp(this.fraction + 0.13, 0, 1)
            // Follow the broad terrain profile instead of diving into every stream bed.
            const floor = ground(p.x, p.z)
            const path = lerp(ground(from.x, from.z) + (from.altitude || 12), ground(to.x, to.z) + to.altitude, u)
            w.vertical = clamp((Math.max(12, path - floor) - f.height) / 9, -1, 1)
          }
        }
      }
    }
    w.step(dt, turn, true, onLand)
    if (!this.arrived && !this.departing && w.throttle > 0.04 && w.horizontalSpeed < 0.045) this.idle += dt
    else if (w.horizontalSpeed > 0.2) this.idle = 0
  }
  get stalled() {
    return this.idle > 5
  }
}
