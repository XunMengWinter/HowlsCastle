import * as T from 'three'
import { castle } from '../src/castle'
import { effects } from '../src/effects'
import { rig } from '../src/metal'
import { Walker } from '../src/walk'
import { loadPasture } from '../src/pasture'
import { pastureAudio } from '../src/pasture/ambience'
import { duration } from '../src/pasture/layout'
import project from './project.json'

const defaults = project.general.properties
const pixels = { eco: 1280 * 720, balanced: 1920 * 1080, high: 3840 * 2160 }
const settings = { view: defaults.view.value, quality: defaults.quality.value, volume: 0, fps: 30 }
let paused = false
let refresh = () => {}
type Properties = Partial<Record<'view' | 'quality' | 'volume', { value: unknown }>>

// The first settings event can arrive while the GLB is still decoding.
Object.assign(window, {
  wallpaperPropertyListener: {
    applyUserProperties(properties: Properties) {
      const view = properties.view?.value, quality = properties.quality?.value
      const volume = Number(properties.volume?.value)
      if (view === 'wide' || view === 'shot' || view === 'flock') settings.view = view
      if (quality === 'eco' || quality === 'balanced' || quality === 'high') settings.quality = quality
      if (Number.isFinite(volume)) settings.volume = T.MathUtils.clamp(volume, 0, 100)
      refresh()
    },
    applyGeneralProperties(properties: { fps?: number }) {
      const fps = Number(properties.fps)
      if (Number.isFinite(fps) && fps > 0) settings.fps = fps
      refresh()
    },
    setPaused(value: boolean) {
      paused = value
      refresh()
    },
  },
})

function ambience() {
  let ctx: AudioContext | undefined, gain: GainNode, buffer: AudioBuffer
  let source: AudioBufferSourceNode | undefined
  let start = 0
  function resume() {
    if (ctx?.state === 'suspended' && settings.volume && !paused && !document.hidden) void ctx.resume()
  }
  // A plain browser may require a user gesture even with the volume enabled.
  window.addEventListener('click', resume)
  return {
    sync(playing: boolean, time: number) {
      if (!playing || !settings.volume) {
        source?.stop()
        source = undefined
        if (ctx?.state === 'running') void ctx.suspend()
        return
      }
      if (!ctx) {
        ctx = new AudioContext()
        const rate = 24000, { left, right } = pastureAudio(rate)
        buffer = ctx.createBuffer(2, left.length, rate)
        buffer.copyToChannel(left, 0)
        buffer.copyToChannel(right, 1)
        gain = ctx.createGain()
        gain.gain.value = 0
        gain.connect(ctx.destination)
      }
      resume()
      gain.gain.setTargetAtTime(settings.volume * .0067, ctx.currentTime, .05)
      if (source) return
      source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(gain)
      start = ctx.currentTime - time
      source.start(0, time)
    },
    clock() {
      if (source && ctx?.state === 'running') return (ctx.currentTime - start) % duration
    },
  }
}

async function main() {
  const files: Record<string, string> = JSON.parse(document.getElementById('assets')!.textContent!)
  T.DefaultLoadingManager.setURLModifier(url => files[url] ?? url)
  const renderer = new T.WebGLRenderer({ antialias: true })
  const canvas = renderer.domElement
  document.body.append(canvas)
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const [body, cloud] = await Promise.all([castle(renderer), new T.TextureLoader().loadAsync('/clouds.jpg')])
  cloud.wrapS = T.MirroredRepeatWrapping
  const animate = rig(body.legs, body.hull, new Walker())
  const { onHull } = effects(new T.Scene(), body.hull,
    { time: 1, weather: 0, rain: 0, mist: 0, snow: 0, sunset: 0, dawn: 0, night: 0 })
  const shot = await loadPasture(body, animate, onHull, cloud)
  // Wide desktops expose the sky beyond the painted mountains. Feather the
  // cloud bank down the sides instead of cutting it off at the horizon seam.
  const sky = shot.scene.getObjectByName('Summits')
  if (sky instanceof T.Mesh && sky.material instanceof T.ShaderMaterial) {
    sky.material.fragmentShader = sky.material.fragmentShader
      .replace('.427+1.36*sky', '.427+1.36*(coord.y-1.)')
      .replace(
        'c=mix(c,extension,smoothstep(.0,.083,sky));',
        `float sides=smoothstep(.0,.16,outer);
         float edge=coord.y+.055*sin(uv.x*17.)+.023*cos(uv.x*36.);
         float blend=mix(smoothstep(.0,.083,sky),smoothstep(.68,1.12,edge),sides);
         c=mix(c,extension,blend);`,
      )
  }
  shot.scene.add(body.hull)
  body.closeView()
  // Small reflection texture without loading the open-world sky and lake.
  const map = document.createElement('canvas')
  map.width = 256
  map.height = 128
  const ctx = map.getContext('2d')!
  ctx.fillStyle = '#776e55'
  ctx.fillRect(0, 64, 256, 64)
  ctx.drawImage(cloud.image, 0, 0, 256, 64)
  const reflection = new T.CanvasTexture(map)
  reflection.mapping = T.EquirectangularReflectionMapping
  reflection.colorSpace = T.SRGBColorSpace
  shot.scene.environment = reflection
  shot.scene.environmentIntensity = .37
  shot.reset()

  function layout() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight)
    const limit = pixels[settings.quality as keyof typeof pixels]
    const scale = Math.min(devicePixelRatio, Math.sqrt(limit / (w * h)), renderer.capabilities.maxTextureSize / Math.max(w, h))
    const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale))
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
    renderer.shadowMap.enabled = settings.quality !== 'eco'
    const aspect = w / h
    // Keep the ridge and flock together even on a 32:9 desktop.
    const fit = Math.min(1, 2060 / (724 * aspect))
    if (settings.view === 'flock') shot.camera(aspect, aspect < 1 ? 1.77 : 2.25, 782, 613)
    else if (settings.view === 'shot') shot.camera(aspect, fit, 670, 362)
    else shot.camera(aspect, .79 * fit, 623, 306)
  }
  const sound = ambience()
  let lost = false, frameId = 0, last = 0, next = 0
  function frame(now: number) {
    frameId = requestAnimationFrame(frame)
    if (now + .5 < next) return
    const interval = 1000 / settings.fps
    if (!next || now - next >= interval) next = now
    next += interval
    const clock = sound.clock()
    const dt = clock === undefined ? (last ? Math.min((now - last) / 1000, 1) : 0)
      : (duration + clock - shot.time) % duration
    last = now
    if (dt > 0) shot.step(dt)
    renderer.render(shot.scene, shot.cam)
    if (!document.body.dataset.ready) document.body.dataset.ready = '1'
  }
  refresh = () => {
    cancelAnimationFrame(frameId)
    const playing = !paused && !document.hidden && !lost
    sound.sync(playing, shot.time)
    if (!playing) return
    layout()
    last = next = 0
    frameId = requestAnimationFrame(frame)
  }
  window.addEventListener('resize', refresh)
  document.addEventListener('visibilitychange', refresh)
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    lost = true
    refresh()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    refresh()
  })
  refresh()
}

main().catch(error => {
  console.error(error)
  document.body.textContent = '山脊牧场加载失败，请检查 WebGL 2 支持。'
})
