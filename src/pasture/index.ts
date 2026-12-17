import { pastureArt } from './art'
import { flock, shepherd } from './flock'
import { croft } from './croft'
import * as T from 'three'
import { Walker } from '../walk'
import { clamp, v } from '../math'
import { atmosphere, makePuff } from './air'
import { pastureField } from './field'
import { cadence, duration, frame, lead, modelMetres, rate, resetPass } from './layout'
import type { castle } from '../castle'
import type { rig } from '../metal'

type Castle = Awaited<ReturnType<typeof castle>>

export async function loadPasture(body: Castle, animate: ReturnType<typeof rig>, flag: (t: number) => void, skyMap: T.Texture) {
  const { peaks, paint } = await pastureArt()
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xd7e3e5, 42, 211)
  const cam = new T.PerspectiveCamera(2 * Math.atan(frame.height / (2 * frame.lens)) * 180 / Math.PI, 1, .1, 850)
  const root = new T.Group()
  root.scale.setScalar(1 / modelMetres)
  scene.add(root)
  const sun = new T.DirectionalLight(0xfff2d8, 2.06)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(1536)
  Object.assign(sun.shadow.camera, { left: -14, right: 14, bottom: -14, top: 14, near: 2, far: 148 })
  sun.shadow.bias = -.00036
  sun.shadow.normalBias = .033
  const hemi = new T.HemisphereLight(0xf7f9ff, 0xeee2c6, 2.27)
  scene.add(sun, sun.target, hemi)
  const wind = pastureField(root, paint)
  croft(root)
  const graze = flock(root), herd = shepherd(root)
  const puff = makePuff()
  const sky = atmosphere(root, peaks, body.hull, puff, skyMap)
  const actor = new Walker()
  // Start the gait four seconds before frame zero so the opening stance has
  // genuine planted feet. Reset behind the crossing cloud, never in clear air.
  let time = 0, ticks = -1
  function walkTo(seconds: number) {
    const target = Math.floor(seconds * rate + 1e-6)
    if (ticks < 0 || target < ticks) {
      resetPass(actor)
      ticks = 0
    }
    while (ticks < target) {
      actor.step(cadence / rate, 0, false, () => {})
      ticks++
    }
  }
  function camera(aspect: number, zoom: number, x: number, y: number) {
    const w = clamp(frame.height * aspect, 1000, 2060) / zoom
    const h = w / aspect
    const dx = x - 670, dy = y - 362
    cam.position.set(dx * .027 / modelMetres, (frame.eye - dy * .014) / modelMetres, 0)
    cam.setViewOffset(frame.width, frame.height, x - dx * .23 - w / 2, y - dy * .119 + 362 - frame.horizon - h / 2, w, h)
  }
  const sunlight = v(42, 47, 23)
  function step(dt: number) {
    time = (time + dt) % duration
    const elapsed = (time + lead) % duration
    walkTo(elapsed)
    body.wings(actor.flight)
    animate(elapsed, actor)
    flag(elapsed)
    sun.target.position.copy(body.hull.position)
    sun.position.copy(sun.target.position).add(sunlight)
    wind(time, actor)
    graze(time)
    herd(time)
    sky(time)
  }
  return {
    scene, cam, actor, camera, step,
    get time() { return time },
    reset() {
      time = 0
      ticks = -1
      step(0)
    },
  }
}
