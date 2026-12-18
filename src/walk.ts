import { easternZone } from './east/trails.ts'
import { overFlock } from './pasture/range.ts'
import { shore, clearance, oldNorth } from './world.ts'
import { v, ground, damp, sin, cos, PI, tau } from './math.ts'
import { Flight } from './flight.ts'
import { constrain, flyingRadius, walkingRadius, room } from './collision.ts'
import { joints } from './chassis.ts'

// The short Tripo legs take smaller, more frequent steps at the same ground speed.
export const stride = 3.25
const yawPerStride = 0.87 * stride / 5.9
export class Walker {
  terrain = ground
  flight = new Flight()
  exploring = false
  warning = ''
  private contact = false
  // Keep drive demand separate from the projected stride. Feeding the shorter
  // tangent back into the motor every frame would stop sliding at high FPS.
  private motor = 0
  private pace = 5.9 / 3.15
  get horizontalSpeed() {
    return Math.abs(this.flight.airborne ? this.flight.velocity : this.speed * this.pace)
  }
  private pauseCruise(blocked: boolean) {
    if (blocked && this.moving && !this.throttle) {
      this.moving = false
      if (!this.contact) {
        const { x, z } = this.position
        const zone = easternZone(x, z)
        this.warning = zone === 'blossom' ? '请沿花径行走，从木桥中线过溪' :
          zone === 'coast' ? '街巷较窄，请沿石板路绕行' : z < oldNorth ? '雪山前方受阻，请沿雪标绕行' :
          z < -30 && x < 0 ? '请绕开牧场的石墙和人群' : '前方有建筑，转向后可继续'
      }
      this.contact = true
    }
  }
  toggleFlight() {
    const launch = this.flight.stage === 'ground'
    if (this.exploring && (launch || this.flight.stage === 'fly')) {
      // During prepare and brake the integral of speed is bounded by v / 4,
      // including when the castle is still turning or reversing.
      const travel = launch ? Math.abs(this.speed) * 5.9 / 2.15 / 4 : Math.abs(this.flight.velocity) / 4
      if (!launch && shore(this.position.x, this.position.z) < clearance + travel) {
        this.warning = '请到岸边降落'
        return false
      }
      if (!launch && overFlock(this.position, travel)) {
        this.warning = '羊群在脚下，请移到草坡空地'
        return false
      }
      if (!launch && this.position.z < oldNorth && !easternZone(this.position.x, this.position.z)) {
        // Sample all possible foot directions, including the braking margin.
        const { x, z } = this.position, radius = 10.5 + travel
        const floor = this.terrain(x, z)
        for (let i = 0; i < 12; i++) {
          const angle = i * tau / 12
          const h = this.terrain(x + cos(angle)*radius, z + sin(angle)*radius)
          if (Math.abs(h - floor) > 2.85) {
            this.warning = '雪坡太陡，请移到路标旁的缓坡'
            return false
          }
        }
      }
      if (!room(this.position, flyingRadius + travel)) {
        this.warning = launch ? '请到开阔处起飞' : '这里太窄，请移到空地'
        return false
      }
    }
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
    position: v(ankle.x, this.terrain(ankle.x, ankle.z), ankle.z),
    yaw: 0,
    startYaw: 0,
    goalYaw: 0,
    start: v(),
    goal: v(),
    swing: false,
  }))
  reset(x: number, z: number, heading: number, moving: boolean, exploring = false, terrain = ground) {
    Object.assign(this, new Walker())
    this.terrain = terrain
    this.exploring = exploring
    this.moving = moving
    this.heading = heading
    this.position.set(x, this.terrain(x, z), z)
    this.plantFeet()
  }
  private plantFeet() {
    for (const foot of this.feet) {
      const { x, z } = foot.home
      const a = this.heading
      foot.yaw = a
      foot.position.set(this.position.x + x * cos(a) + z * sin(a), 0,
        this.position.z + z * cos(a) - x * sin(a))
      foot.position.y = this.terrain(foot.position.x, foot.position.z)
    }
  }
  step(dt: number, steer: number, boost: boolean, onLand: (p: ReturnType<typeof v>) => void) {
    if (dt <= 0) return
    const f = this.flight
    let drive = this.throttle || +this.moving
    const { x, z } = this.position
    if (this.exploring && f.stage === 'ground' && drive) {
      const sign = Math.sign(drive)
      const margin = shore(x, z) - clearance
      const ahead = shore(x + sign * cos(this.heading), z - sign * sin(this.heading))
      if (ahead < clearance + margin) drive *= Math.min(1, Math.max(0, (margin - 0.2) / 3))
    }
    if (this.contact && room(this.position, (f.airborne ? flyingRadius : walkingRadius) + 0.5)) this.contact = false
    const priorHeight = f.height
    f.step(dt, drive, this.turn, this.vertical, boost, this.feet.every((foot) => !foot.swing))
    if (f.airborne) {
      this.motor = this.speed = this.lift = 0
      // Finish the gait cycle aloft so the first post-landing step starts immediately.
      this.phase = Math.min(Math.floor(this.phase) + 0.9999, this.phase + dt * 0.5)
      this.turn = damp(this.turn, f.stage === 'fly' ? steer : 0, 4, dt)
      this.heading += dt * this.turn * 0.88
      const dx = cos(this.heading) * f.velocity * dt, dz = -sin(this.heading) * f.velocity * dt
      if (this.exploring && (f.stage === 'fly' || f.stage === 'takeoff')) {
        const move = constrain(this.position, dx, dz, dt, priorHeight)
        this.pauseCruise(move.blocked)
        this.position.x = move.x
        this.position.z = move.z
        f.velocity = Math.sign(f.velocity) * Math.hypot(move.dx, move.dz) / dt
        const minHeight = move.roof - this.terrain(move.x, move.z)
        if (f.height < minHeight) {
          f.height = minHeight
          f.climb = Math.max(0, f.climb)
        }
      } else {
        this.position.x += dx
        this.position.z += dz
      }
      this.position.y = this.terrain(this.position.x, this.position.z) + f.height
      // Replace the last walking stance only once the legs are completely folded.
      if (f.tuck === 1) this.plantFeet()
      for (const foot of this.feet) {
        if (priorHeight > foot.extension && f.height <= foot.extension) onLand(foot.position)
      }
      return
    }
    this.pace = 5.9 / (boost ? 2.15 : 3.15)
    const u = dt * this.pace / stride
    // Shorten the stride in tight turns so the outside leg stays within reach.
    const strideScale = 1 - 0.16 * this.turn ** 2
    if (f.stage !== 'ground' || this.motor * drive <= 0) this.motor = this.speed
    this.motor = damp(this.motor, f.stage === 'ground' ? drive * strideScale : 0, 4, dt)
    this.speed = this.motor
    this.turn = damp(this.turn, f.stage === 'ground' ? steer : 0, 5, dt)
    this.heading += u * this.turn * yawPerStride
    const dist = u * stride * this.speed
    let dx = cos(this.heading) * dist, dz = -sin(this.heading) * dist
    if (this.exploring) {
      const move = constrain(this.position, dx, dz, dt)
      this.pauseCruise(move.blocked)
      dx = move.dx
      dz = move.dz
      this.speed = Math.sign(this.speed) * Math.hypot(dx, dz) / (u * stride)
    }
    const nx = x + dx, nz = z + dz
    if (!this.exploring || shore(nx, nz) >= clearance || shore(nx, nz) > shore(x, z)) {
      this.position.x = nx
      this.position.z = nz
    } else this.speed = 0
    const drift = Math.atan2(-dz * Math.sign(this.speed), dx * Math.sign(this.speed))
    this.position.y = this.terrain(this.position.x, this.position.z)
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
          this.position.x + x * cos(a) + z * sin(a) + travel * cos(drift + turn / 2),
          0,
          this.position.z + z * cos(a) - x * sin(a) - travel * sin(drift + turn / 2),
        )
        foot.goal.y = this.terrain(foot.goal.x, foot.goal.z)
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
