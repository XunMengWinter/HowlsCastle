import { shore, clearance } from './world.ts'
import { v, ground, damp, sin, cos, PI, tau } from './math.ts'
import { Flight } from './flight.ts'
import { joints } from './chassis.ts'

// The short Tripo legs take smaller, more frequent steps at the same ground speed.
export const stride = 3.25
const yawPerStride = 0.87 * stride / 5.9
export class Walker {
  flight = new Flight()
  exploring = false
  toggleFlight() {
    // Braking uses exp(-4t), so residual travel is bounded by |v| / 4.
    if (this.exploring && this.flight.stage === 'fly' &&
        shore(this.position.x, this.position.z) < clearance + Math.abs(this.flight.velocity) / 4) return false
    this.flight.toggle()
    return true
  }
  throttle = 0
  vertical = 0
  position = v()
  heading = 0
  moving = true
  speed = 0
  turn = 0
  phase = 0.97
  lift = 0
  feet = joints.map(([, , ankle], i) => ({
    offset: (i < 2 ? 0.75 : 0) + (i % 2 ? 0 : 0.5),
    home: ankle,
    // The rear pair pushes off last and meets the ground first.
    extension: i < 2 ? 0.14 : 0,
    position: v(ankle.x, ground(ankle.x, ankle.z), ankle.z),
    yaw: 0,
    startYaw: 0,
    goalYaw: 0,
    start: v(),
    goal: v(),
    swing: false,
  }))
  reset(x: number, z: number, heading: number, moving: boolean, exploring = false) {
    Object.assign(this, new Walker())
    this.exploring = exploring
    this.moving = moving
    this.heading = heading
    this.position.set(x, ground(x, z), z)
    this.plantFeet()
  }
  private plantFeet() {
    for (const foot of this.feet) {
      const { x, z } = foot.home
      const a = this.heading
      foot.yaw = a
      foot.position.set(this.position.x + x * cos(a) + z * sin(a), 0,
        this.position.z + z * cos(a) - x * sin(a))
      foot.position.y = ground(foot.position.x, foot.position.z)
    }
  }
  step(dt: number, steer: number, boost: boolean, onLand: (p: ReturnType<typeof v>) => void) {
    const f = this.flight
    let drive = this.throttle || +this.moving
    const { x, z } = this.position
    if (this.exploring && f.stage === 'ground' && drive) {
      const sign = Math.sign(drive)
      const margin = shore(x, z) - clearance
      const ahead = shore(x + sign * cos(this.heading), z - sign * sin(this.heading))
      if (ahead < clearance + margin) drive *= Math.min(1, Math.max(0, (margin - 0.2) / 3))
    }
    const priorHeight = f.height
    f.step(dt, drive, this.turn, this.vertical, boost, this.feet.every((foot) => !foot.swing))
    if (f.airborne) {
      this.speed = this.lift = 0
      // Finish the gait cycle aloft so the first post-landing step starts immediately.
      this.phase = Math.min(Math.floor(this.phase) + 0.9999, this.phase + dt * 0.5)
      this.turn = damp(this.turn, f.stage === 'fly' ? steer : 0, 4, dt)
      this.heading += dt * this.turn * 0.88
      this.position.x += cos(this.heading) * f.velocity * dt
      this.position.z -= sin(this.heading) * f.velocity * dt
      this.position.y = ground(this.position.x, this.position.z) + f.height
      // Replace the last walking stance only once the legs are completely folded.
      if (f.tuck === 1) this.plantFeet()
      for (const foot of this.feet) {
        if (priorHeight > foot.extension && f.height <= foot.extension) onLand(foot.position)
      }
      return
    }
    const u = dt * 5.9 / (stride * (boost ? 2.15 : 3.15))
    // Shorten the stride in tight turns so the outside leg stays within reach.
    const strideScale = 1 - 0.16 * this.turn ** 2
    this.speed = damp(this.speed, f.stage === 'ground' ? drive * strideScale : 0, 4, dt)
    this.turn = damp(this.turn, f.stage === 'ground' ? steer : 0, 5, dt)
    this.heading += u * this.turn * yawPerStride
    const dist = u * stride * this.speed
    const nx = x + cos(this.heading) * dist, nz = z - sin(this.heading) * dist
    if (!this.exploring || shore(nx, nz) >= clearance || shore(nx, nz) > shore(x, z)) {
      this.position.x = nx
      this.position.z = nz
    } else this.speed = 0
    this.position.y = ground(this.position.x, this.position.z)
    this.phase += u
    this.lift *= Math.exp(-dt * 7)
    for (const foot of this.feet) {
      const p = (this.phase + foot.offset) % 1
      if (!foot.swing && p < u && (Math.abs(this.speed) > 0.02 || Math.abs(this.turn) > 0.03)) {
        foot.swing = true
        foot.start.copy(foot.position)
        foot.startYaw = foot.yaw
      }
      if (!foot.swing) continue
      // Retarget in the air when steering changes, then commit before touchdown.
      if (p < 0.29) {
        const lead = 0.4 - p + 0.3
        const turn = this.turn * yawPerStride * lead
        const a = this.heading + turn
        foot.goalYaw = a
        const x = foot.home.x,
          z = foot.home.z,
          travel = stride * lead * this.speed
        foot.goal.set(
          this.position.x + x * cos(a) + z * sin(a) + travel * cos(a - turn / 2),
          0,
          this.position.z + z * cos(a) - x * sin(a) - travel * sin(a - turn / 2),
        )
        foot.goal.y = ground(foot.goal.x, foot.goal.z)
      }
      const t = Math.min(1, p / 0.4)
      const progress = t * t * (3 - 2 * t)
      foot.yaw = foot.startYaw + (foot.goalYaw - foot.startYaw) * progress
      foot.position.lerpVectors(foot.start, foot.goal, progress)
      foot.position.y += 0.65 * sin(PI * t) ** 1.35
      if (t === 1) {
        foot.swing = false
        this.lift = 0.065
        onLand(foot.position)
      }
    }
  }
  get y() {
    return this.position.y + 9.88 + this.flight.heave + sin(this.phase * tau * 2) * 0.075 * this.speed - this.lift
  }
}
