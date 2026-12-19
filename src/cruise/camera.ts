import { MathUtils, PerspectiveCamera } from 'three'
import { clamp, cos, damp, ground, lerp, sin, v } from '../math.ts'
import { oak } from '../landmarks.ts'
import { places } from '../east/trails.ts'
import { distance } from '../world.ts'
import { solidsAt } from '../village.ts'
import { angleDelta, type Pilot } from './pilot.ts'
import { havens, ids } from '../clouds/routes.ts'
import { island } from '../skyfolk/islet.ts'

const radians = MathUtils.degToRad
const smooth = MathUtils.smoothstep

// Pull the lens above solid roofs and ridges. Trees have their own
// camera-to-subject masking, so the lens can stay low under the blossoms.
function clearance(x: number, z: number, dx: number, dz: number, y: number, eye: number) {
  let required = eye
  for (let n = 2; n <= 10; n++) {
    const u = n / 10
    required = Math.max(required, y + (ground(x + dx * u, z + dz * u) + 1.65 - y) / u)
  }
  const span = dx * dx + dz * dz
  for (const solid of solidsAt({ x: x + dx / 2, z: z + dz / 2 })) {
    if (solid.kind === 'cherry' || solid.kind === 'quay' || solid.kind === 'rail' || solid.kind === 'lantern') continue
    if (solid.bottom !== undefined && Math.max(y, eye) + 3 < solid.bottom) continue
    const sx = solid.x - x,
      sz = solid.z - z
    const u = clamp((sx * dx + sz * dz) / span, 0.18, 1)
    const range = Math.hypot(sx - dx * u, sz - dz * u) - solid.radius - Math.hypot(solid.halfX, solid.halfZ)
    if (range > 8) continue
    const lift = (solid.top + 2 - y) / u
    required = Math.max(required, lerp(y + lift, eye, smooth(range, 1, 8)))
  }
  return Math.min(required, y + 47)
}

export class CruiseCamera {
  cam = new PerspectiveCamera(40, 1, 0.12, 950)
  target = v()
  follow = false
  private yaw = 0
  private range = 0
  private high = 0
  private lift = 0
  private ready = false
  private offset = 0
  exposure = 0
  constructor() {
    this.cam.layers.enable(1)
  }
  reset() {
    this.ready = this.follow = false
  }
  update(pilot: Pilot, aspect: number, dt: number) {
    const w = pilot.actor,
      p = w.position
    const { cam, target } = this
    const from = pilot.from.shot,
      to = pilot.point.shot
    const t = pilot.fraction
    const a = radians(from[0]),
      b = radians(to[0])
    const wings = w.flight.spread
    // Orbit through the hold and return to the outgoing shot without a cut.
    const whale = pilot.highlight === 'whale'
    const sway = pilot.highlight && !whale ? 0.17 * sin((2 * Math.PI * pilot.waiting) / pilot.point.hold) : 0
    const yaw = this.follow ? Math.PI - w.heading : a + angleDelta(a, b) * t + sway
    const gap = Math.min(distance(p, island), ...ids.map((id) => distance(p, havens[id])))
    const nearDeck = (1 - smooth(gap, 10, 75)) * smooth(w.flight.height, 28, 40)
    const arc = whale ? smooth(pilot.waiting, 0, 4) * (1 - smooth(pilot.waiting, 20, 24)) : 0
    this.exposure = Math.max(arc, nearDeck * 0.85)
    const aim = this.follow ? 0 : 15 * arc - 17 * nearDeck
    this.offset = this.ready ? damp(this.offset, aim, 2, dt) : aim
    // Rise before the tight bend behind the oak. A distant trailing eye
    // would otherwise swing through its canopy and the pine trunks.
    const crown = 1 - smooth(distance(p, oak), 32, 56)
    const r = this.follow ? 46 + 11 * wings - 29 * crown : lerp(from[1], to[1], t)
    const h = this.follow ? 17 + 9 * wings + 35 * crown : lerp(from[2], to[2], t)
    if (!this.ready) {
      this.yaw = yaw
      this.range = r
      this.high = h
    }
    const change = angleDelta(this.yaw, yaw)
    const limit = (this.follow ? 0.69 : 0.225) * dt
    this.yaw += clamp(change * (1 - Math.exp(-dt * 2)), -limit, limit)
    this.range = damp(this.range, r, 1.45, dt)
    this.high = damp(this.high, h, 1.45, dt)
    const dx = cos(this.yaw) * this.range,
      dz = sin(this.yaw) * this.range
    const y = p.y + 8.65
    const top = clearance(p.x, p.z, dx, dz, y, p.y + this.high) - p.y
    this.lift = this.ready ? damp(this.lift, top, top > this.lift ? 2.7 : 1.6, dt) : top
    cam.position.set(p.x + dx, Math.max(p.y + this.lift, ground(p.x + dx, p.z + dz) + 1.4), p.z + dz)
    const lead = this.follow ? 0 : 2.25
    const shore = this.follow ? 0 : (1 - smooth(distance(p, places.beacon), 1, 31)) * (1 - wings)
    const quay = this.follow ? 0 : 1 - smooth(distance(p, places.port), 1, 26)
    target.set(
      p.x + cos(w.heading) * lead + shore * 13 + quay * 12,
      y - 1.6 * shore - 4.2 * quay + this.offset,
      p.z - sin(w.heading) * lead + quay * 9,
    )
    cam.aspect = aspect
    cam.fov = MathUtils.radToDeg(2 * Math.atan(Math.max(0.36, (0.46 + 0.025 * wings + 0.11 * shore) / aspect)))
    cam.updateProjectionMatrix()
    cam.lookAt(target)
    this.ready = true
  }
}
