import { v, ground, damp, sin, cos, PI, tau } from './math.ts'
export class Walker {
  position = v()
  heading = 0
  moving = true
  speed = 0
  turn = 0
  phase = 0.97
  lift = 0
  feet = [-1, 1].flatMap((f) =>
    [-1, 1].map((s) => ({
      f,
      s,
      offset: (f === 1 ? 0 : 0.75) + (s === 1 ? 0 : 0.5),
      position: v(f * 3, 0, s * 2.8),
      start: v(),
      goal: v(),
      swing: false,
    })),
  )
  constructor() {
    for (const foot of this.feet) foot.position.y = ground(foot.position.x, foot.position.z)
  }
  step(dt: number, steer: number, boost: boolean, onLand: (p: ReturnType<typeof v>) => void) {
    const u = dt / (boost ? 2.15 : 3.15)
    this.speed = damp(this.speed, this.moving ? 1 : 0, 4, dt)
    this.turn = damp(this.turn, steer, 5, dt)
    this.heading += u * this.turn * 0.87
    const dist = u * 5.9 * this.speed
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
        // Aim half a support phase past landing, including the turn arc.
        const lead = 0.34 - p + 0.33
        const turn = this.turn * 0.87 * lead
        const a = this.heading + turn
        const x = foot.f * 3.12,
          z = foot.s * 2.85,
          travel = 5.9 * lead * this.speed
        foot.goal.set(
          this.position.x + x * cos(a) + z * sin(a) + travel * cos(a - turn / 2),
          0,
          this.position.z + z * cos(a) - x * sin(a) - travel * sin(a - turn / 2),
        )
        foot.goal.y = ground(foot.goal.x, foot.goal.z)
      }
      if (!foot.swing) continue
      const t = Math.min(1, p / 0.34)
      foot.position.lerpVectors(foot.start, foot.goal, t * t * (3 - 2 * t))
      foot.position.y += 1.24 * sin(PI * t) ** 1.35
      if (t === 1) {
        foot.swing = false
        this.lift = 0.11
        onLand(foot.position)
      }
    }
  }
  get y() {
    return this.position.y + 12.45 + sin(this.phase * tau * 2) * 0.13 * this.speed - this.lift
  }
}
