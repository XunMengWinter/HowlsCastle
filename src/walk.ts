import { v, ground, damp, sin, cos, PI, tau } from './math.ts'
import { joints } from './chassis.ts'

// The short Tripo legs take smaller, more frequent steps at the same ground speed.
export const stride = 3.25
const yawPerStride = 0.87 * stride / 5.9
export class Walker {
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
    position: v(ankle.x, ground(ankle.x, ankle.z), ankle.z),
    yaw: 0,
    startYaw: 0,
    goalYaw: 0,
    start: v(),
    goal: v(),
    swing: false,
  }))
  step(dt: number, steer: number, boost: boolean, onLand: (p: ReturnType<typeof v>) => void) {
    const u = dt * 5.9 / (stride * (boost ? 2.15 : 3.15))
    this.speed = damp(this.speed, this.moving ? 1 : 0, 4, dt)
    this.turn = damp(this.turn, steer, 5, dt)
    this.heading += u * this.turn * yawPerStride
    const dist = u * stride * this.speed
    this.position.x += cos(this.heading) * dist
    this.position.z -= sin(this.heading) * dist
    this.position.y = ground(this.position.x, this.position.z)
    this.phase += u
    this.lift *= Math.exp(-dt * 7)
    for (const foot of this.feet) {
      const p = (this.phase + foot.offset) % 1
      if (!foot.swing && p < u && (this.speed > 0.02 || Math.abs(this.turn) > 0.03)) {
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
    return this.position.y + 9.88 + sin(this.phase * tau * 2) * 0.075 * this.speed - this.lift
  }
}
