import type { Soundscape } from '../sound'
import { pastureSound } from './ambience'
import { clamp, damp } from '../math'
import { loadPasture } from './index'
import './player.css'

const $ = (id: string) => document.getElementById(id)!
type Shot = Awaited<ReturnType<typeof loadPasture>>

export function pasturePlayer(
  renderer: import('three').WebGLRenderer,
  world: import('three').Scene,
  sound: Soundscape,
  clearInput: () => void,
  ...parts: Parameters<typeof loadPasture>
) {
  const [body] = parts
  const panel = $('pasture')
  const controls = $('pasture-controls')
  const stage = $('pasture-stage')
  const pointers = new Map<number, { x: number, y: number }>()
  const looks = [
    { x: 670, y: 362, zoom: 1, name: '原构图' },
    { x: 623, y: 306, zoom: .79, name: '全景' },
    { x: 782, y: 613, zoom: 2.25, name: '羊群' },
  ]
  let active = false, paused = false, look = 0, show = 0, quiet = false
  let current = { ...looks[0] }, aim = { ...current }
  let shot: Shot | undefined, request: Promise<Shot> | undefined
  const audio = pastureSound(sound)
  function syncAudio() {
    const ready = !!panel.dataset.ready
    audio(active, ready && !paused && !document.hidden, shot?.time ?? 0)
    $('pasture-audio').textContent = sound.enabled ? '静音' : '声音'
    $('pasture-audio').setAttribute('aria-pressed', String(sound.enabled))
  }
  $('pasture-audio').onclick = () => {
    $('audio').click()
    syncAudio()
    reveal()
  }
  document.addEventListener('visibilitychange', () => {
    if (active) syncAudio()
  })
  function reveal() {
    if (quiet) return
    show = 2.65
    controls.classList.remove('rest')
  }
  function pause(value: boolean) {
    paused = value
    syncAudio()
    $('pasture-play').textContent = paused ? '播放' : '暂停'
    reveal()
  }
  function select(i: number, immediate = false) {
    look = i
    aim = { ...looks[i] }
    if (i === 2 && innerWidth < innerHeight) aim.zoom = 1.77
    if (immediate) current = { ...aim }
    $('pasture-look').textContent = looks[look].name
    reveal()
  }
  function reset() {
    shot?.reset()
    if (panel.dataset.ready) syncAudio()
    select(0, true)
  }
  async function enter() {
    if (active) return
    clearInput()
    active = true
    panel.hidden = false
    quiet = false
    document.body.classList.add('in-pasture')
    $('pasture-status').textContent = '正穿过云海'
    $('pasture-status').hidden = !!shot
    pause(false)
    try {
      request ??= loadPasture(...parts)
      shot = await request
      if (!active) return
      shot.scene.environment = world.environment
      shot.scene.environmentIntensity = .37
      shot.scene.add(body.hull)
      body.closeView()
      reset()
      controls.classList.add('rest')
      $('pasture-status').hidden = true
      panel.dataset.ready = '1'
      syncAudio()
    } catch (error) {
      request = undefined
      console.error(error)
      $('pasture-status').textContent = '牧场加载失败，请返回后重试'
      controls.classList.remove('rest')
    }
  }
  function leave() {
    if (!active) return
    pointers.clear()
    active = false
    syncAudio()
    panel.hidden = true
    delete panel.dataset.ready
    document.body.classList.remove('in-pasture')
    world.add(body.hull)
    clearInput()
  }
  function draw(dt: number) {
    if (!shot || !panel.dataset.ready) return
    if (!paused && dt > 0) shot.step(dt)
    show -= dt
    if (show <= 0 && !paused && !controls.matches(':has(:focus-visible)')) controls.classList.add('rest')
    const aspect = renderer.domElement.width / renderer.domElement.height
    for (const key of ['x', 'y', 'zoom'] as const) current[key] = damp(current[key], aim[key], 7, dt)
    shot.camera(aspect, current.zoom, current.x, current.y)
    renderer.render(shot.scene, shot.cam)
  }
  $('pasture-close').onclick = leave
  $('pasture-play').onclick = () => pause(!paused)
  $('pasture-look').onclick = () => select((look + 1) % looks.length)
  $('pasture-reset').onclick = reset
  const hide = () => {
    quiet = !quiet
    controls.classList.toggle('rest', quiet)
    if (!quiet) reveal()
  }
  function zoom(factor: number) {
    aim.zoom = clamp(aim.zoom * factor, .7, 3.6)
  }
  stage.onpointerdown = (e) => {
    if (quiet) hide()
    reveal()
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    stage.setPointerCapture(e.pointerId)
  }
  stage.onpointermove = (e) => {
    reveal()
    const a = pointers.get(e.pointerId)
    if (!a) return
    const b = [...pointers.values()].find((p) => p !== a)
    if (b) {
      const dist = (x: number, y: number) => Math.max(1, Math.hypot(x - b.x, y - b.y))
      zoom(dist(e.clientX, e.clientY) / dist(a.x, a.y))
    } else {
      const k = 970 / (stage.clientWidth * aim.zoom)
      aim.x = clamp(aim.x - (e.clientX - a.x) * k, 211, 1100)
      aim.y = clamp(aim.y - (e.clientY - a.y) * k, 5, 708)
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  stage.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(-e.deltaY * .001))
    reveal()
  }
  stage.onlostpointercapture = stage.onpointercancel = stage.onpointerup = (e) => pointers.delete(e.pointerId)
  stage.ondblclick = reset
  window.addEventListener('blur', () => pointers.clear())
  controls.addEventListener('focusin', reveal)
  controls.onpointermove = reveal
  window.addEventListener('keydown', (e) => {
    if (!active || e.metaKey || e.ctrlKey || e.altKey || e.code === 'KeyK' ||
      document.body.classList.contains('taking-photo')) return
    e.stopImmediatePropagation()
    if (e.code === 'Tab') {
      quiet = false
      reveal()
      return
    }
    if (e.code === 'Enter' && controls.contains(e.target as HTMLElement)) return
    e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Escape' || e.code === 'KeyG') leave()
    if (e.code === 'Space' || e.code === 'KeyP') pause(!paused)
    if (e.code === 'KeyR') reset()
    if (e.code === 'KeyC') select((look + 1) % looks.length)
    if (e.code === 'KeyH') hide()
    if (e.code === 'KeyV') $('pasture-audio').click()
    if (e.code === 'KeyF') $('full').click()
  }, true)
  return { enter, draw, get active() { return active }, get shot() { return shot } }
}
