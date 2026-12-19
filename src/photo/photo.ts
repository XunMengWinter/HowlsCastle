import * as T from 'three'
import type { Director } from '../camera'
import { clamp, ground, v } from '../math'
import type { cruisePlayer } from '../cruise/player'
import type { Soundscape } from '../sound'
import type { pasturePlayer } from '../pasture/player'
import { books, places, visitAt } from '../east/trails'
import { regionAt, regions } from '../world'
import { stationAt, stations } from '../snow/terrain'
import { hours } from '../revisit'
import type { Atmos } from '../sky'
import { optics } from './lens'
import './photo.css'

const el = (name: string) => document.getElementById(name)!
const button = (name: string) => el(name) as HTMLButtonElement

export function photography(
  renderer: T.WebGLRenderer,
  world: T.Scene,
  director: Director,
  pasture: ReturnType<typeof pasturePlayer>,
  env: Atmos,
  sound: Soundscape,
  clear: () => void,
  prepare: (camera: T.PerspectiveCamera) => void,
  cruise: ReturnType<typeof cruisePlayer>,
  remember: (image: HTMLCanvasElement) => void,
) {
  const panel = el('photo'),
    frame = el('viewfinder'),
    mark = el('focal-mark')
  const message = el('print-status'),
    link = el('print-again') as HTMLAnchorElement
  const slider = el('lens-dial') as HTMLInputElement
  const lens = optics(renderer)
  const cam = new T.PerspectiveCamera()
  const source = new T.PerspectiveCamera()
  const pivot = v(),
    start = v(),
    direction = v()
  const keys = new Set<string>(),
    fingers = new Map<number, T.Vector2>()
  const tabs = ['lens-mm', 'lens-m', 'lens-blur'].map(button)
  const labels = ['焦距', '对焦距离', '景深虚化']
  const focus = 1
  let scene = world,
    pan = false,
    dirty = false,
    movie = false
  let tab = 0,
    ox = 0,
    oy = 0,
    radius = 0,
    audio = false
  let ticket = 0,
    serial = 0,
    href = '',
    notice = 0,
    marker = 0
  let tap: T.Vector2 | undefined
  const values = [35, 35, 0]
  const active = () => !panel.hidden

  function refresh() {
    const [mm, distance, blur] = values
    const text = [
      mm.toFixed(0) + ' mm',
      distance > 495 ? '∞' : distance.toFixed(distance < 10 ? 1 : 0) + ' m',
      blur ? '虚化 ' + Math.round(blur) : '全清晰',
    ]
    for (const [i, b] of tabs.entries()) {
      b.querySelector('b')!.textContent = text[i]
      b.setAttribute('aria-pressed', String(tab === i))
    }
    slider.ariaLabel = labels[tab]
    slider.setAttribute('aria-valuetext', text[tab])
    slider.value = String(
      1000 *
        (tab === 2
          ? blur / 100
          : tab === focus
            ? Math.log(distance / 0.5) / Math.log(1000)
            : Math.log(mm / 6) / Math.log(50)),
    )
    dirty = true
  }
  tabs.forEach(
    (b, i) =>
      (b.onclick = () => {
        tab = i
        refresh()
      }),
  )
  slider.oninput = () => {
    const f = +slider.value / 1000
    values[tab] = tab === 2 ? Math.round(100 * f) : tab === focus ? 0.5 * 1000 ** f : 6 * 50 ** f
    refresh()
  }
  function setPan(next: boolean) {
    pan = movie || next
    el('photo-pan').textContent = pan ? '平移' : '环绕'
    el('photo-pan').setAttribute('aria-pressed', String(pan))
    button('photo-pan').disabled = movie
    el('photo-tip').textContent = (pan ? '拖动平移' : '拖动环绕') + ' · 轻点对焦 · 快门保存'
  }
  function reset() {
    cam.copy(source)
    // Preserve the asymmetric frusta of both the valley lens and the G shot.
    // The working lens uses a 24 mm tall film gate at every screen ratio.
    const m = source.projectionMatrix.elements
    ox = m[8]
    oy = m[9]
    values[0] = 12 * m[5]
    cam.rotation.order = 'YXZ'
    cam.rotation.setFromQuaternion(source.quaternion, 'YXZ')
    cam.zoom = 1
    cam.getWorldDirection(direction)
    radius = clamp(start.clone().sub(cam.position).dot(direction), 2, 145)
    pivot.copy(cam.position).addScaledVector(direction, radius)
    values[focus] = radius
    values[2] = tab = 0
    setPan(false)
    mark.hidden = message.hidden = true
    refresh()
  }
  el('photo-reset').onclick = reset
  el('photo-pan').onclick = () => setPan(!pan)
  el('photo-grid').onclick = () => {
    const grid = el('thirds')
    grid.hidden = !grid.hidden
    el('photo-grid').setAttribute('aria-pressed', String(!grid.hidden))
  }
  function clean() {
    panel.classList.toggle('clean')
    frame.focus({ preventScroll: true })
  }
  el('photo-hide').onclick = clean
  function release() {
    keys.clear()
    fingers.clear()
    tap = undefined
  }
  function forget() {
    if (href) URL.revokeObjectURL(href)
    href = ''
    link.removeAttribute('href')
    link.querySelector('img')!.removeAttribute('src')
    link.hidden = true
  }
  function enter(home?: {cam:T.PerspectiveCamera,target:T.Vector3}) {
    if (active() || !document.body.dataset.ready || document.querySelector('dialog[open]')) return
    if (pasture.active && !el('pasture').dataset.ready) return
    clear()
    release()
    movie = pasture.active
    scene = movie ? pasture.shot!.scene : world
    source.copy(home ? home.cam : movie ? pasture.shot!.cam : cruise.active ? cruise.rig.cam : director.cam)
    const w = director.walker
    if (home) start.copy(home.target)
    else if (movie) start.copy(pasture.shot!.actor.position).y += 9
    else start.copy(cruise.active ? cruise.rig.target : director.target)
    const here = director.mode === 3 ? source.position : w.position
    const region = w.exploring && regionAt(here)
    const spot = stationAt(here, 19)
    let name = '漫游'
    if (home) name='移动家园'
    else if (cruise.active) name = cruise.pilot.highlight === 'whale' ? '云海巨鲸' : cruise.pilot.name
    else if (director.ridge==='isle' || w.onIsland) name=w.airfield?.name ?? '云端秘境'
    else if (movie || director.ridge === 'crest' || director.ridge === 'flock') name = '山脊牧场'
    else if (director.lakeView >= 0) name = regions.lake.name
    else if (region === 'snow') name = spot ? stations[spot].name : '北境雪山'
    else if (region === 'blossom' || region === 'coast') {
      const place = visitAt(here, 20)
      name = place ? places[place].name : books[region].name
    } else if (region) name = regions[region].name
    el('photo-place').textContent = name + ' · ' + hours[movie ? 1 : env.time]
    audio = sound.ctx?.state === 'running'
    if (audio) void sound.ctx!.suspend()
    document.body.classList.add('taking-photo')
    panel.classList.remove('clean')
    panel.hidden = false
    button('shutter').disabled = false
    frame.focus({ preventScroll: true })
    reset()
  }
  function leave() {
    ticket++
    release()
    clear()
    forget()
    panel.hidden = true
    document.body.classList.remove('taking-photo')
    lens.release()
    if (audio && sound.enabled) void sound.ctx?.resume()
    audio = false
  }
  el('photo-open').onclick = el('pasture-photo').onclick = () => enter()
  el('photo-close').onclick = leave
  const zoom = (factor: number) => {
    values[0] = clamp(values[0] * factor, movie ? 10 : 6, 300)
    tab = 0
    refresh()
  }
  function translate(x: number, y: number, z: number) {
    const right = v(1, 0, 0).applyQuaternion(cam.quaternion)
    const up = v(0, 1, 0).applyQuaternion(cam.quaternion)
    const change = right
      .multiplyScalar(x)
      .addScaledVector(up, y)
      .addScaledVector(cam.getWorldDirection(direction), z)
    const pos = cam.position.clone().add(change).sub(source.position).clampLength(0, 86).add(source.position)
    pos.y = clamp(pos.y, ground(pos.x, pos.z) + 0.9, Math.max(210, source.position.y + 60))
    pivot.add(pos.clone().sub(cam.position))
    cam.position.copy(pos)
    dirty = true
  }
  frame.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(-e.deltaY * 0.00135))
  }
  frame.oncontextmenu = (e) => e.preventDefault()
  frame.onpointerdown = (e) => {
    frame.setPointerCapture(e.pointerId)
    const p = new T.Vector2(e.clientX, e.clientY)
    fingers.set(e.pointerId, p)
    tap = fingers.size === 1 ? p.clone() : undefined
  }
  frame.onpointermove = (e) => {
    const old = fingers.get(e.pointerId)
    if (!old) return
    const p = new T.Vector2(e.clientX, e.clientY)
    if (tap && tap.distanceTo(p) < 3) return
    tap = undefined
    mark.hidden = true
    const other = [...fingers.values()].find((q) => q !== old)
    const dx = p.x - old.x,
      dy = p.y - old.y
    if (other) zoom(Math.max(1, p.distanceTo(other)) / Math.max(1, old.distanceTo(other)))
    else if (movie) {
      ox = clamp(ox - (2 * dx) / innerWidth, -1.8, 1.8)
      oy = clamp(oy + (2 * dy) / innerHeight, -1.8, 1.8)
    } else if (pan || e.shiftKey || e.buttons === 2) {
      const scale = (radius * 24) / (values[0] * innerHeight)
      translate(-dx * scale, dy * scale, 0)
    } else {
      const angle = Math.min(0.008, (0.005 * 35) / values[0])
      cam.rotation.y -= dx * angle
      cam.rotation.x = clamp(cam.rotation.x - dy * angle, -1.54, 1.54)
      cam.position.copy(pivot).addScaledVector(cam.getWorldDirection(direction), -radius)
      cam.position.y = Math.max(cam.position.y, ground(cam.position.x, cam.position.z) + 0.85)
    }
    dirty = true
    old.copy(p)
  }
  frame.onpointerup = (e) => {
    fingers.delete(e.pointerId)
    if (!tap) return
    tap = undefined
    if (panel.classList.contains('clean')) return clean()
    if (dirty) draw(0)
    const x = e.clientX,
      y = e.clientY
    const d = lens.focusAt(x / innerWidth, y / innerHeight)
    if (!d) return
    values[focus] = clamp(d, 0.5, 500)
    tab = focus
    mark.style.left = x + 'px'
    mark.style.top = y + 'px'
    mark.hidden = false
    clearTimeout(marker)
    marker = window.setTimeout(() => {
      mark.hidden = true
    }, 1500)
    refresh()
  }
  frame.onpointercancel = frame.onlostpointercapture = (e) => {
    fingers.delete(e.pointerId)
    tap = undefined
  }
  function say(text: string, print = false) {
    message.querySelector('span')!.textContent = text
    link.hidden = !print
    message.hidden = false
    clearTimeout(notice)
    notice = window.setTimeout(
      () => {
        message.hidden = true
      },
      print ? 6500 : 4000,
    )
  }
  function project() {
    const { width, height } = renderer.domElement
    cam.fov = (2 * Math.atan(12 / values[0]) * 180) / Math.PI
    cam.setViewOffset(width, height, (ox * width) / 2, (-oy * height) / 2, width, height)
    if (!movie) prepare(cam)
  }
  async function capture() {
    const shutter = button('shutter')
    if (shutter.disabled) return
    shutter.disabled = true
    const id = ++ticket
    try {
      project()
      const output = lens.expose(scene, cam, values[focus], values[2], true)!
      const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, 'image/png'))
      if (id !== ticket) return
      if (!blob) throw Error('无法生成照片')
      forget()
      href = URL.createObjectURL(blob)
      link.href = href
      link.download = '城堡旅途-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + ++serial + '.png'
      link.querySelector('img')!.src = href
      say(output.width + ' × ' + output.height, true)
      link.click()
      if (!movie && !cruise.active && director.walker.exploring) remember(output)
    } catch {
      if (id !== ticket) return
      say('保存失败，构图已保留。请再试一次')
    } finally {
      if (id === ticket) {
        panel.classList.remove('clean')
        shutter.disabled = false
        dirty = true
      }
    }
  }
  el('shutter').onclick = () => {
    void capture()
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (!active() && (e.code !== 'KeyK' || document.querySelector('dialog[open]'))) return
      e.stopImmediatePropagation()
      if (!active()) {
        if (!e.repeat) enter()
        return
      }
      if (e.code === 'Tab' || (e.code === 'Enter' && document.activeElement?.matches('button, a'))) return
      if (e.target === slider && e.code.startsWith('Arrow')) return
      e.preventDefault()
      keys.add(e.code)
      if (e.repeat) return
      if (e.code === 'KeyK' || e.code === 'Escape') leave()
      if (e.code === 'KeyR') reset()
      if (e.code === 'KeyH') clean()
      if (e.code === 'Space' || e.code === 'Enter') void capture()
    },
    true,
  )
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', release)
  const invalidate = () => {
    dirty = true
  }
  window.addEventListener('resize', invalidate)
  renderer.domElement.addEventListener('webglcontextrestored', invalidate)
  function draw(dt: number) {
    const axis = (a: string, b: string) => +keys.has('Key' + a) - +keys.has('Key' + b)
    if (keys.size && !movie && dt) {
      const speed = dt * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 23 : 8)
      translate(speed * axis('D', 'A'), speed * axis('E', 'Q'), speed * axis('W', 'S'))
    }
    if (!dirty) return
    dirty = false
    project()
    lens.expose(scene, cam, values[focus], values[2])
  }
  return {
    enter,
    get active() {
      return active()
    },
    draw,
  }
}
