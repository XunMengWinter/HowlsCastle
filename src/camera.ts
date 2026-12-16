import { PerspectiveCamera, Vector2, Raycaster, Group } from 'three'
import { v, cos, sin, ground, clamp } from './math'
import type { Walker } from './walk'
export class Director {
  mode = 0
  lakeView = -1
  az = 0.89
  tilt = -0.085
  range = 36
  level = 8.12
  angle = 0.89
  free = v()
  stick = new Vector2()
  keys = new Set<string>()
  pointers = new Map<number, Vector2>()
  turn = 0
  hold = 0
  blend = 0
  target = v()
  from = v()
  oldTarget = v()
  constructor(
    public cam: PerspectiveCamera,
    public walker: Walker,
    canvas: HTMLCanvasElement,
    hull: Group,
  ) {
    canvas.ondblclick = (event) => {
      if (this.mode !== 0) return
      const ray = new Raycaster()
      ray.setFromCamera(
        new Vector2((event.clientX / innerWidth) * 2 - 1, 1 - (2 * event.clientY) / innerHeight),
        cam,
      )
      const hit = ray.intersectObject(hull.children[0], true)[0]
      if (!hit) return
      this.switchTo(0)
      this.level = hit.point.y - walker.position.y
      const delta = hit.point.clone().sub(walker.position)
      this.az = Math.atan2(delta.x, delta.z) - walker.heading
      this.tilt = 0.06
      this.range = 13.5
    }
    const zoom = (d: number) => {
      if (this.mode === 3) this.free.addScaledVector(cam.getWorldDirection(v()), -d * 13)
      else this.range = clamp(this.range * Math.exp(d), this.mode === 1 ? 8 : 10, 105)
    }
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        zoom(e.deltaY * 0.001)
      },
      { passive: false },
    )
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId)
      this.pointers.set(e.pointerId, new Vector2(e.clientX, e.clientY))
      if (
        e.pointerType === 'touch' &&
        this.mode !== 3 &&
        this.pointers.size === 1 &&
        Math.abs(e.clientX / innerWidth - 0.5) > 0.25
      ) {
        this.hold = window.setTimeout(() => (this.turn = e.clientX < innerWidth * 0.5 ? 1 : -1), 360)
      } else this.release()
    }
    canvas.onpointermove = (e) => {
      const pt = this.pointers.get(e.pointerId)
      if (!pt) return
      const dx = e.clientX - pt.x,
        dy = e.clientY - pt.y
      const other = [...this.pointers.values()].find((p) => p !== pt)
      if (other) {
        const d = pt.distanceTo(other)
        pt.set(e.clientX, e.clientY)
        zoom(Math.log(Math.max(1, d) / Math.max(1, pt.distanceTo(other))))
      } else {
        if (Math.abs(dx) + Math.abs(dy) > 1) this.release()
        if (e.buttons === 2 && this.mode !== 3) this.level = clamp(this.level + dy * 0.035, 1, 20)
        else {
          this.az -= dx * 0.005 * (this.mode === 3 ? -1 : 1)
          this.tilt = clamp(this.tilt + dy * 0.004, this.mode === 3 ? -1.51 : -0.88, 1.49)
        }
        pt.set(e.clientX, e.clientY)
      }
    }
    canvas.onpointerup = canvas.onpointercancel = (e) => {
      this.release()
      this.pointers.delete(e.pointerId)
    }
    canvas.oncontextmenu = (e) => e.preventDefault()
    window.addEventListener('blur', () => {
      this.keys.clear()
      this.stick.set(0, 0)
      this.pointers.clear()
      this.release()
    })
  }
  release() {
    clearTimeout(this.hold)
    this.turn = 0
  }
  switchTo(i: number) {
    if (i === 3 || this.mode === 3) {
      this.keys.clear()
      this.stick.set(0, 0)
    }
    this.mode = i
    this.lakeView = -1
    this.release()
    this.from.copy(this.cam.position)
    this.oldTarget.copy(this.target)
    this.blend = 1
    if (i === 3) {
      this.free.copy(this.cam.position)
      const d = this.cam.getWorldDirection(v())
      this.az = Math.atan2(-d.x, -d.z)
      this.tilt = -Math.asin(d.y)
    } else {
      this.az = [0.89, 0.38, -0.9, 0, -Math.PI / 2][i]
      this.tilt = [-0.085, 0.01, 0.11, 0, 0.22][i]
      this.range = [36, 17, 42, 0, 39][i]
      this.level = [8.12, 1.94, 8.12, 0, 8.8][i]
    }
  }
  lookAcrossLake(index = 0) {
    this.lakeView = index
    const portrait = this.cam.aspect < 1
    if (index === 0) {
      this.free.set(201, -1.35, 96)
      this.az = portrait ? .94 : .832
      this.tilt = .098
    } else {
      // Back away on narrow screens so the bow and the eaves stay in frame.
      const pier = index === 1
      const focus = pier ? v(193, -.42, 22) : v(234, -.27, 62)
      this.free.copy(pier ? v(175, 3, 49) : v(206, 2.6, 44))
      if (portrait && pier) {
        const back = clamp(31 / this.cam.aspect, 43, 80)
        this.free.set(focus.x - back * .22, 2 + back * .077, focus.z + back)
      } else if (portrait) this.free.lerp(focus, -.61)
      else if (innerHeight <= 540) {
        // Leave the lower part of a short landscape screen for the controls.
        this.free.lerp(focus, -.2)
        focus.y -= 2.8
      }
      const delta = this.free.clone().sub(focus)
      this.az = Math.atan2(delta.x, delta.z)
      this.tilt = Math.atan2(delta.y, Math.hypot(delta.x, delta.z))
    }
    this.blend = 0
  }
  down(...keys: string[]) {
    return keys.some((k) => this.keys.has(k))
  }
  update(dt: number, t: number) {
    const { walker: w, cam, keys } = this
    const fwd = +this.down('KeyW', 'ArrowUp') - +this.down('KeyS', 'ArrowDown')
    const side = +this.down('KeyD', 'ArrowRight') - +this.down('KeyA', 'ArrowLeft')
    const dest = v(),
      aim = v()
    if (this.mode === 3) {
      const f = v(-sin(this.az) * cos(this.tilt), -sin(this.tilt), -cos(this.az) * cos(this.tilt))
      const speed = dt * (this.down('ShiftLeft', 'ShiftRight') ? 25 : 10)
      this.free
        .addScaledVector(f, fwd * speed)
        .addScaledVector(v(cos(this.az), 0, -sin(this.az)), side * speed)
      this.free.y += (+keys.has('KeyE') - +keys.has('KeyQ')) * speed
      this.free.y = clamp(this.free.y, ground(this.free.x, this.free.z) + 1.38, 120)
      dest.copy(this.free)
      aim.copy(dest).addScaledVector(f, 30)
    } else {
      const film = this.mode === 2
      if (this.mode === 4 && !this.pointers.size && (fwd || side || this.stick.lengthSq())) {
        const diff = -Math.PI / 2 - this.az
        this.az += Math.atan2(sin(diff), cos(diff)) * (1 - Math.exp(-dt * 2.4))
      }
      if (film) this.az += dt * 0.094
      const a = this.az + w.heading
      const tilt = this.tilt + (film ? sin(t * 0.23) * 0.16 : 0)
      const framing = this.mode === 4 ? Math.max(1, 0.98 / cam.aspect, Math.min(1.18, cam.aspect / 1.8)) :
        Math.max(1, (0.82 + 0.12 * w.flight.spread) / cam.aspect)
      const r = (this.range + (film ? sin(t * 0.2) * 5 : 0)) * framing
      aim.copy(w.position)
      aim.y += this.level
      dest.copy(aim).add(v(sin(a) * cos(tilt) * r, sin(tilt) * r, cos(a) * cos(tilt) * r))
    }
    if (this.blend > 0) {
      this.blend = Math.max(0, this.blend - dt * (this.mode === 4 ? 0.8 : 1.25))
      const b = this.blend * this.blend * (3 - 2 * this.blend)
      if (this.mode !== 3) {
        const delta = dest.clone().sub(aim),
          prior = this.from.clone().sub(this.oldTarget)
        const a = Math.atan2(delta.x, delta.z),
          da = Math.atan2(prior.x, prior.z) - a
        const az = a + Math.atan2(sin(da), cos(da)) * b
        const r = Math.hypot(delta.x, delta.z) * (1 - b) + Math.hypot(prior.x, prior.z) * b
        dest.x = aim.x + sin(az) * r
        dest.z = aim.z + cos(az) * r
        dest.y += (this.from.y - dest.y) * b
      }
      aim.lerp(this.oldTarget, b)
    }
    dest.y = Math.max(dest.y, ground(dest.x, dest.z) + 1.1)
    cam.position.copy(dest)
    cam.lookAt(aim)
    this.target.copy(aim)
    this.angle = Math.atan2(dest.x - aim.x, dest.z - aim.z)
  }
}
