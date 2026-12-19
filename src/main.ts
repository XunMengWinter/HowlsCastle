import {homeRig} from './home/decor'
import {homeEditor} from './home/editor'
import { skyfolk } from './skyfolk/scene'
import { cruisePlayer } from './cruise/player'
import { coastX } from './east/terrain'
import { eastCountry } from './east'
import { photography } from './photo/photo'
import { snowCountry } from './snow'
import { farmRange } from './pasture/explore'
import { pasturePlayer } from './pasture/player'
import { regionsScene } from './regions'
import * as T from 'three'
import { loadBuildings } from './buildings'
import { castle } from './castle'
import { Journey } from './journey'
import { Walker } from './walk'
import { rig } from './metal'
import { sky } from './sky'
import { meadow } from './meadow'
import { walkClearance } from './planting'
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
  let redraw = true
  function resize() {
    const width = document.documentElement.clientWidth, height = document.documentElement.clientHeight
    const maxDpr = Math.min(devicePixelRatio, 1.65, Math.sqrt(3200000 / (width * height)))
    renderer.setPixelRatio(maxDpr * ratio)
    renderer.setSize(width, height, false)
    cam.aspect = width / height
    cam.updateProjectionMatrix()
    redraw = true
  }
  window.addEventListener('resize', resize)
  resize()
  const walker = new Walker(),
    env = { time: 1, weather: 0, rain: 0, mist: 0, snow: 0, sunset: 0, dawn: 0, night: 0 }
  const loading = document.getElementById('loading')!
  const clouds = document.querySelector<HTMLImageElement>('#loading img')!
  const [body, buildings, alpine] = await Promise.all([
    castle(renderer), loadBuildings(renderer), new T.TextureLoader().loadAsync('/alpine.jpg'), clouds.decode(),
  ])
  cam.layers.enable(1)
  const cloud = new T.Texture(clouds)
  cloud.needsUpdate = true
  const { hull } = body
  scene.add(hull)
  const journey = new Journey()
  const residence=homeRig(hull)
  const fx = effects(scene, hull, env),
    sound = new Soundscape(),
    director = new Director(cam, walker, renderer.domElement, hull)
  const animals = skyfolk(scene, hull, journey, director)
  const cruise = cruisePlayer(env, sound, journey, () => hud.clearInput())
  const { scenery } = cruise
  const parade = skyfolk(scene, hull, cruise.show)
  const farms = hamlets(scene, scenery, buildings)
  const regions = regionsScene(scene, buildings, env, scenery)
  const range = farmRange(scene, sound)
  const mountains = snowCountry(scene, sound)
  hull.traverse(part => part.layers.enable(2))
  const east = eastCountry(scene, buildings, sound, scenery)
  const animate = rig(body.legs, hull, walker),
    light = sky(scene, cloud, alpine, env, scenery, range.art),
    land = meadow(scene, env, range.art)
  const hud = interfaceUI(director, env, sound, journey, () => { void pasture.enter() }, cruise.enter)
  const pasture = pasturePlayer(renderer, scene, sound, hud.clearInput, body, animate, fx.onHull, cloud)
  const photo = photography(renderer, scene, director, pasture, env, sound, hud.clearInput, preparePhoto, cruise, image => {
    const thumb = document.createElement('canvas')
    const scale = Math.min(1, 400 / Math.max(image.width, image.height))
    thumb.width = Math.max(1, Math.round(image.width * scale))
    thumb.height = Math.max(1, Math.round(image.height * scale))
    const ctx = thumb.getContext('2d')
    if (!ctx) return
    ctx.drawImage(image, 0, 0, thumb.width, thumb.height)
    const jpeg = thumb.toDataURL('image/jpeg', .78)
    if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length < 180000) journey.sky.latest = jpeg
  })
  const home = homeEditor(journey,hull,residence,hud.clearInput,(view,target)=>{
    photo.enter({cam:view,target})
  })
  if (location.hash === '#pasture' || document.body.dataset.start === 'pasture') await pasture.enter()
  else if (location.hash === '#cruise' || document.body.dataset.start === 'cruise') cruise.enter()
  let watching = false
  let t = 0,
    prev = 0
  document.addEventListener('visibilitychange', () => {
    prev = performance.now()
  })
  function preparePhoto(view: T.PerspectiveCamera) {
    // The lens can orbit behind the castle, outside the old camera's grass
    // tiles. Stream scenery at the frozen world instant, without a game tick.
    const actor = cruise.active ? cruise.pilot.actor : walker
    const p = actor.position, now = cruise.active ? cruise.pilot.elapsed : t
    const framed = !cruise.active && director.ridge === 'crest' && view.position.distanceTo(cam.position) < 7
    farms(view.position, now, env.night + env.sunset * .52, p, 0)
    regions(scenery.active, now, env.night, env.rain, p, view)
    mountains(scenery.active && !framed, actor, view, env, now, 0, true)
    east.update(scenery.active && !framed, actor, view, env, now, 0)
    land(view.position, now, p, actor.feet, actor.flight, scenery.active, framed, true)
    light(0, now, view, p)
    body.closeView(env.rain)
  }
  function frame(ms: number) {
    const delta = (ms - prev) / 1000,
      dt = Math.max(0, Math.min(delta, 0.067))
    prev = ms
    if (photo.active) {
      photo.draw(document.hidden ? 0 : dt)
      redraw = true
      markReady()
      return
    }
    if (home.active) {
      const preview=home.preview(document.hidden?0:dt,env.night)
      preparePhoto(preview)
      draw(preview)
      redraw=true
      return
    }
    if (pasture.active) {
      residence.root.visible=false
      pasture.draw(document.hidden ? 0 : dt)
      markReady()
      return
    }
    // A resize clears the drawing buffer, even when the map has paused movement.
    if (hud.paused) {
      if (redraw) draw()
      return
    }
    const changed = watching !== cruise.active
    watching = cruise.active
    if (watching && cruise.paused && !changed && !redraw && !cruise.dirty) return
    const step = watching && cruise.paused ? 0 : dt
    if (!watching) t += dt
    // Reduce fill cost on slower displays, with hysteresis to avoid oscillation.
    const displayed = watching ? cruise.pilot.elapsed : t
    if (displayed > 3 && delta < 0.25) {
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
    let impact = false
    const touch = (p: T.Vector3) => {
      fx.land(p)
      east.land(p)
      impact = true
    }
    if (watching) {
      cruise.step(step, cam.aspect, touch)
    } else {
      const driving = director.mode !== 3
      const steer = driving
        ? director.turn || +director.down('KeyA', 'ArrowLeft') - +director.down('KeyD', 'ArrowRight')
        : 0
      const forward = +director.down('KeyW', 'ArrowUp') - +director.down('KeyS', 'ArrowDown')
      walker.throttle = driving ? director.stick.y || forward : 0
      walker.vertical = driving ? +director.down('KeyE') - +director.down('KeyQ') : 0
      if (driving && (forward || director.stick.y)) walker.moving = false
      const boost = driving && director.down('ShiftLeft', 'ShiftRight')
      walker.step(dt, driving ? director.stick.x || steer : 0, boost, touch)
    }
    const actor = watching ? cruise.pilot.actor : walker
    const view = watching ? cruise.rig.cam : cam
    const clock = watching ? cruise.pilot.elapsed : t
    if (impact) sound.land()
    body.wings(actor.flight)
    animate(clock, actor)
    const p = actor.position
    if (!watching) {
      director.update(dt, t)
      hud.update(dt)
    }
    walkClearance.value = watching ? 0 : director.followDistance
    const framed = !watching && director.ridge === 'crest'
    const exploring = !watching && journey.active
    if (watching || exploring) residence.update(watching ? cruise.home : journey.data.home, clock, env.night)
    else residence.root.visible = false
    const crossing = animals(exploring, step, env.night, walker)
    parade(watching, step, env.night, actor, clock)
    fx.update(step, clock, view, actor.flight, exploring && journey.sky.light)
    farms(view.position, clock, env.night + env.sunset * .52, p, step)
    regions(scenery.active, clock, env.night, env.rain, p, view)
    range.update(scenery.active, actor, view, clock, step, env)
    mountains(scenery.active && !framed, actor, view, env, clock, step)
    east.update(scenery.active && !framed, actor, view, env, clock, step)
    const surf = scenery.active && p.x > 342 ? 1 - T.MathUtils.smoothstep(Math.abs(coastX(p.z) - p.x), 16, 96) : 0
    if (step > 0) sound.update(clock, env.rain, actor.flight, surf)
    land(view.position, clock, p, actor.feet, actor.flight, scenery.active, framed)
    const exposure = watching ? cruise.rig.exposure : director.ridge === 'isle' ? .8 : crossing
    light(changed || clock < .09 ? 5 : watching ? step * .27 : step, clock, view, p, exposure)
    body.update(view, env, ratio, step)
    if (!watching && director.ridge) body.closeView(env.rain)
    draw(view)
  }
  function draw(cam = director.cam) {
    renderer.render(scene, cam)
    markReady()
  }
  function markReady() {
    redraw = false
    if (!loading.hidden) loading.hidden = true
    if (!document.body.dataset.ready) {
      document.body.dataset.ready = '1'
      document.getElementById('hud')!.hidden = false
      document.getElementById('hide')!.hidden = false
    }
  }
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    renderer.setAnimationLoop(null)
    loading.hidden = false
    document.querySelector('#loading p')!.textContent = '正在恢复画面'
  })
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    redraw = true
    renderer.setAnimationLoop(frame)
  })
  renderer.setAnimationLoop(frame)
}
main().catch((err) => {
  console.error(err)
  document.querySelector('#loading p')!.textContent = '加载失败，请检查 WebGL 支持后刷新重试'
})
