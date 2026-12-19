import { distance } from './world'
import { lakeFrame } from './lake-walk'
import { atCrest, atFarm, valleyEye } from './pasture/range'
import { stationAt, stations, type Station } from './snow/terrain'
import { places, visitAt, type Place } from './east/trails'
import { PerspectiveCamera, Vector2, Raycaster, Group } from 'three'
import { v, cos, sin, ground, clamp } from './math'
import type { Walker } from './walk'
// Position, offset from the stop and half-height of the frame at unit depth.
const viewpoints: Record<Place, number[]> = {
  tunnel: [165, 5, -106, 4, 7, -1, .347],
  crimson: [263, 4, -55, 0, 6, 0, .33],
  ancient: [345, 6, -63, -6, 14, -24, .381],
  piazza: [441, 10, -44, -9, 10, 12, .418],
  port: [531, 18, 54, 15, 5, 1, .326],
  beacon: [493, 10, 42, 15, 12, 2, .348],
}
function easternView(id: string): id is Place { return id in places }
export class Director {
  mode = 0
  lakeView = -1
  private portraitDepth = 0
  private trackWalk = false
  private lookLag = new Vector2()
  get followDistance() { return this.trackWalk ? this.portraitDepth : 0 }
  ridge: false | 'crest' | 'flock' | 'isle' | Station | Place = false
  private ridgeZoom = 1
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
    private canvas: HTMLCanvasElement,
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
      this.trackWalk = false
      if (this.ridge) {
        this.ridgeZoom = clamp(this.ridgeZoom * Math.exp(-d), .67, 1.48)
        return
      }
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
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return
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
      if (e.pointerType === 'mouse' && !(e.buttons & 3)) {
        this.cancelDrag()
        return
      }
      const dx = e.clientX - pt.x,
        dy = e.clientY - pt.y
      if (!dx && !dy) return
      this.trackWalk = false
      const other = [...this.pointers.values()].find((p) => p !== pt)
      if (other) {
        const d = pt.distanceTo(other)
        pt.set(e.clientX, e.clientY)
        zoom(Math.log(Math.max(1, d) / Math.max(1, pt.distanceTo(other))))
      } else {
        if (Math.abs(dx) + Math.abs(dy) > 1) this.release()
        if (this.mode === 3) {
          // In free flight forward is (-sin(az), -cos(az)). Looking right
          // decreases azimuth. Use CSS pixels so adaptive DPR never changes gain.
          const mouse = e.pointerType === 'mouse'
          const gain = mouse ? clamp(2.1 / canvas.clientHeight, .002, .0036) : .0046
          const sensitivity = gain * (mouse && e.buttons === 2 ? .35 : 1)
          const pitch = this.tilt
          this.az -= dx * sensitivity
          this.tilt = clamp(pitch + dy * sensitivity, -1.49, 1.49)
          if (mouse) {
            this.lookLag.x -= dx * sensitivity
            this.lookLag.y += this.tilt - pitch
          }
        } else if (e.buttons === 2) this.level = clamp(this.level + dy * 0.035, 1, 20)
        else {
          this.az -= dx * .005
          this.tilt = clamp(this.tilt + dy * .004, -.88, 1.49)
        }
        pt.set(e.clientX, e.clientY)
      }
    }
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
      this.release()
      this.pointers.delete(e.pointerId)
      this.lookLag.set(0, 0)
    }
    canvas.oncontextmenu = (e) => e.preventDefault()
    window.addEventListener('blur', () => {
      this.keys.clear()
      this.stick.set(0, 0)
      this.cancelDrag()
    })
  }
  cancelDrag() {
    for (const id of this.pointers.keys()) {
      if (this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id)
    }
    this.pointers.clear()
    this.lookLag.set(0, 0)
    this.release()
  }
  private release() {
    clearTimeout(this.hold)
    this.turn = 0
  }
  switchTo(i: number) {
    if (this.cam.zoom !== 1) {
      this.cam.zoom = 1
      this.cam.updateProjectionMatrix()
    }
    if (i === 3 || this.mode === 3) {
      this.keys.clear()
      this.stick.set(0, 0)
    }
    if (this.ridge) {
      const aspect = this.cam.aspect
      this.ridge = false
      this.cam.clearViewOffset()
      this.cam.aspect = aspect
      this.cam.fov = 40
      this.cam.updateProjectionMatrix()
    }
    this.mode = i
    this.lakeView = -1
    this.trackWalk = false
    this.cancelDrag()
    this.from.copy(this.cam.position)
    this.oldTarget.copy(this.target)
    // Free look starts at the current pose. Blending back towards the
    // previous orbit target would swallow the first drag.
    this.blend = i === 3 ? 0 : 1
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
  toggleRidge() {
    const enable = this.ridge ? false : this.canFrameRidge
    if (!enable && !this.ridge) return
    this.switchTo(4)
    this.ridge = enable
    this.ridgeZoom = 1
    this.blend = 0
  }
  get canFrameRidge() {
    const w = this.walker
    if (w.exploring && w.airfield && (w.onIsland || w.flight.airborne)) return 'isle' as const
    if (!w.exploring || w.flight.height >= 16) return false
    if (atCrest(w.position)) return 'crest' as const
    if (atFarm(w.position) && w.flight.height < 5) return 'flock' as const
    return visitAt(w.position, 20) ?? stationAt(w.position, 19) ?? false
  }
  private frameRidge() {
    const { cam, walker: w } = this
    const aspect = cam.aspect
    if (this.ridge === 'isle') {
      const {center:island,height:deck,id}=w.airfield!
      const gap=distance(w.position,island)
      const size=Math.max(1,.96/aspect)
      const r=118+gap*.51
      const bearing = !id ? .607 : id==='flame' ? 2.33 : -.43
      cam.position.set(island.x+r*cos(bearing),deck+(id?41:31)+gap*.21,island.z+r*sin(bearing))
      this.target.set(island.x+.28*(w.position.x-island.x),deck+(id?9:6)+.23*(w.position.y-deck),island.z+.28*(w.position.z-island.z))
      cam.fov=clamp(2*Math.atan(.37*size/this.ridgeZoom)*180/Math.PI,21,115)
      cam.lookAt(this.target)
      cam.updateProjectionMatrix()
      this.angle=Math.atan2(cam.position.x-this.target.x,cam.position.z-this.target.z)
      return
    }
    if (this.ridge && easternView(this.ridge)) {
      const place = places[this.ridge]
      const [x, y, z, dx, dy, dz, angle] = viewpoints[this.ridge]
      cam.position.set(x, Math.max(y, ground(x, z) + 1.6), z)
      const gap = Math.hypot(w.position.x - place.x, w.position.z - place.z)
      this.target.set(place.x + dx + .38 * (w.position.x - place.x), dy + .37 * w.flight.height,
        place.z + dz + .38 * (w.position.z - place.z))
      const horizontal = this.ridge === 'piazza' ? .655 : .49
      const field = Math.max(angle, (horizontal + gap * .009) / aspect)
      cam.fov = clamp(2 * Math.atan(field / this.ridgeZoom) * 180 / Math.PI, 20, 113)
      cam.lookAt(this.target)
      cam.updateProjectionMatrix()
      this.angle = Math.atan2(x - this.target.x, z - this.target.z)
      return
    }
    if (this.ridge && this.ridge !== 'crest' && this.ridge !== 'flock') {
      const lookout = this.ridge
      const site = stations[lookout]
      const [x, height, z, dx, dz] = lookout === 'lodge' ? [-9, 10, -144, -13, -2] :
        lookout === 'tarn' ? [40, 18, -229, 15, -1] : [-8, 12, -360, -9, -6]
      cam.position.set(x, ground(site.x,site.z) + height, z)
      this.target.set(site.x + dx + .42*(w.position.x-site.x), w.position.y + 8,
        site.z + dz + .42*(w.position.z-site.z))
      // Hold a minimum horizontal field on narrow screens so both the
      // architecture and the player's moving castle fit in the shot.
      const gap = Math.hypot(w.position.x-site.x, w.position.z-site.z)
      const field = Math.max(.341, ((lookout === 'tarn' ? .428 : .487) + gap*.006) / aspect)
      cam.fov = clamp(2*Math.atan(field/this.ridgeZoom)*180/Math.PI, 22, 113)
      cam.lookAt(this.target)
      cam.updateProjectionMatrix()
      this.angle = Math.atan2(x-this.target.x, z-this.target.z)
      return
    }
    if (this.ridge === 'flock') {
      // Retreat from the player if they drive towards the valley camera.
      const side = clamp((w.position.x + 16) / 17, -1, 1)
      const retreat = Math.max(0, w.position.z + 43) * 1.35
      cam.position.set(-19 + side * 12, -1.43 + retreat * .24, -26 + retreat)
      cam.position.y = Math.max(cam.position.y, ground(cam.position.x, cam.position.z) + 1.4)
      this.target.set(-18, -3.3, -51)
      cam.lookAt(this.target)
      cam.fov = (aspect < 1 ? 62 : 38) / this.ridgeZoom
      cam.updateProjectionMatrix()
      this.angle = Math.atan2(cam.position.x - this.target.x, cam.position.z - this.target.z)
      return
    }
    const hud = !document.getElementById('hud')!.hidden
    const depth = valleyEye.z - w.position.z
    const lens = Math.min(2350, depth * 22) * this.ridgeZoom
    const space = hud && aspect >= 1 ? Math.min(.4, 148 / innerHeight) : 0
    const width = Math.max(1060, 724 * aspect) * (1 + space), h = width / aspect
    const actor = (w.position.x - valleyEye.x) * lens / depth
    const center = actor - clamp(actor, -.21 * width, .21 * width)
    const rise = Math.max(0, w.flight.height - .7) * lens / depth
    cam.position.set(valleyEye.x, valleyEye.y, valleyEye.z)
    cam.rotation.set(0, 0, 0)
    cam.fov = 2 * Math.atan(362 / lens) * 180 / Math.PI
    cam.setViewOffset(1340, 724, 670 + center - width / 2, 318 + space * 270 - rise - h / 2, width, h)
    cam.aspect = aspect
    this.angle = 0
    this.target.copy(w.position)
    this.target.y += 9
  }
  lookAcrossLake(index = 0) {
    this.lakeView = index
    this.trackWalk = index === 3 || index === 0
    const portrait = this.cam.aspect < 1
    if (this.trackWalk) {
      this.free.copy(this.cam.position)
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
    if (this.ridge) {
      if (this.canFrameRidge === this.ridge) return this.frameRidge()
      this.toggleRidge()
    }
    const fwd = +this.down('KeyW', 'ArrowUp') - +this.down('KeyS', 'ArrowDown')
    const side = +this.down('KeyD', 'ArrowRight') - +this.down('KeyA', 'ArrowLeft')
    const dest = v(),
      aim = v()
    if (this.mode === 3) {
      if (fwd || side || keys.has('KeyE') || keys.has('KeyQ')) this.trackWalk = false
      if (this.trackWalk) {
        const close = this.lakeView === 3, compact = innerHeight <= 540
        const { x, z, yaw, dx, dz, back, zoom } = lakeFrame(t, cam.aspect, close, compact)
        if (cam.zoom !== zoom) {
          cam.zoom = zoom
          cam.updateProjectionMatrix()
        }
        this.portraitDepth = back
        this.free.set(x + dx * back, 0, z + dz * back)
        this.free.y = Math.max(ground(this.free.x, this.free.z) + 1.39,
          ground(x, z) + (close ? 1.1 + .094 * back : 1.56 + .16 * back))
        this.az = yaw
        this.tilt = Math.atan2(this.free.y - ground(x, z) - (compact ? .58 : close ? .91 : 1.13), back)
      }
      // Filter only the last few pixels while dragging, with no coast on release.
      this.lookLag.multiplyScalar(Math.exp(-dt * 55)).clampLength(0, .006)
      const yaw = this.az - this.lookLag.x, pitch = this.tilt - this.lookLag.y
      const f = v(-sin(yaw) * cos(pitch), -sin(pitch), -cos(yaw) * cos(pitch))
      const rise = +keys.has('KeyE') - +keys.has('KeyQ')
      const speed = dt * (this.down('ShiftLeft', 'ShiftRight') ? 25 : 10)
      const movement = dest.copy(f).multiplyScalar(fwd)
      movement.x += side * cos(yaw)
      movement.z -= side * sin(yaw)
      movement.y += rise
      this.free.addScaledVector(movement.clampLength(0, 1), speed)
      this.free.y = clamp(this.free.y, ground(this.free.x, this.free.z) + 1.38, 210)
      dest.copy(this.free)
      aim.copy(dest).addScaledVector(f, this.followDistance || 30)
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
