import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Walker } from './walk'
import { rig } from './metal'
import { sky } from './sky'
import { meadow } from './meadow'
import { hamlets } from './hamlet'
import { Director } from './camera'
import { effects } from './effects'
import { Soundscape } from './sound'
import { interfaceUI } from './ui'
async function main() {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  document.body.prepend(renderer.domElement)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(40, 1, 0.12, 950)
  let ratio = 1,
    elapsed = 0,
    frames = 0
  function resize() {
    const maxDpr = Math.min(devicePixelRatio, 1.65, Math.sqrt(3200000 / (innerWidth * innerHeight)))
    renderer.setPixelRatio(maxDpr * ratio)
    renderer.setSize(innerWidth, innerHeight)
    cam.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
  resize()
  const walker = new Walker(),
    env = { time: 1, weather: 0, rain: 0, mist: 0, sunset: 0, dawn: 0, night: 0 }
  const loader = new T.TextureLoader()
  const [model, map, cloud] = await Promise.all([
    new GLTFLoader().loadAsync('/hull.glb'),
    loader.loadAsync('/enamel.webp'),
    loader.loadAsync('/clouds.jpg'),
  ])
  const hull = new T.Group()
  map.colorSpace = T.SRGBColorSpace
  map.flipY = false
  map.anisotropy = 8
  model.scene.scale.setScalar(15)
  model.scene.traverse((m) => {
    if (m instanceof T.Mesh) {
      m.material = new T.MeshStandardMaterial({ map, roughness: 0.81 })
      m.castShadow = m.receiveShadow = true
    }
  })
  hull.add(model.scene)
  scene.add(hull)
  const farms = hamlets(scene)
  const fx = effects(scene, hull, env),
    sound = new Soundscape(),
    director = new Director(cam, walker, renderer.domElement, hull)
  const hud = interfaceUI(director, env, sound)
  const animate = rig(scene, hull, walker),
    light = sky(scene, cloud, env),
    land = meadow(scene)
  let t = 0,
    prev = 0
  function frame(ms: number) {
    const delta = (ms - prev) / 1000,
      dt = Math.min(delta, 0.067)
    prev = ms
    t += dt
    // Reduce fill cost on slower displays, with hysteresis to avoid oscillation.
    if (t > 3 && delta < 0.25) {
      frames++
      elapsed += delta
      if (elapsed > 3) {
        const fps = frames / elapsed
        const next = fps < 29 ? Math.max(0.7, ratio - 0.15) : fps > 55 ? Math.min(1, ratio + 0.075) : ratio
        if (next !== ratio) {
          ratio = next
          resize()
        }
        frames = elapsed = 0
      }
    }
    const driving = director.mode !== 3
    const steer = driving
      ? director.turn || +director.down('KeyA', 'ArrowLeft') - +director.down('KeyD', 'ArrowRight')
      : 0
    walker.step(dt, steer, driving && director.down('KeyW', 'ArrowUp'), (p) => {
      fx.land(p)
      sound.land()
    })
    animate(t)
    const p = walker.position
    director.update(dt, t)
    hud(dt)
    fx.update(dt, t, cam)
    farms(cam.position, t, env.night + env.sunset * 0.52)
    sound.update(t, env.rain)
    land(cam.position, t, p, walker.feet)
    light(t < 0.09 ? 5 : dt, t, cam, p)
    renderer.render(scene, cam)
    if (!document.body.dataset.ready) {
      document.body.dataset.ready = '1'
      document.getElementById('hud')!.hidden = false
      document.getElementById('hide')!.hidden = false
      document.getElementById('loading')!.hidden = true
    }
  }
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    renderer.setAnimationLoop(null)
    document.getElementById('loading')!.hidden = false
    document.querySelector('#loading p')!.textContent = '正在恢复画面'
  })
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    delete document.body.dataset.ready
    renderer.setAnimationLoop(frame)
  })
  renderer.setAnimationLoop(frame)
}
main().catch((err) => {
  console.error(err)
  document.querySelector('#loading p')!.textContent = '加载失败，请检查 WebGL 支持后刷新重试'
})
