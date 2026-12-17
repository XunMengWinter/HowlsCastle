import { waymarks } from './waymarks'
import * as T from 'three'
import { clamp, cos, damp, ground, noise, random, sin } from '../math'
import { distance } from '../world'
import type { Walker } from '../walk'
import type { Atmos } from '../sky'
import type { Soundscape } from '../sound'
import { croft } from './croft'
import { flock, grazingSpots, shepherd } from './flock'
import { croftPad, grazing, keeper, yard, hay, wall } from './range'
import { duration } from './layout'
import { pastureArt } from './art'

export type RangeArt = {
  peaks: { value: T.Texture | null }
  brush: { value: T.Texture | null }
  amount: { value: number }
}

// The farm lives in the exploration scene. There is no playback actor here.
export function farmRange(scene: T.Scene, sound: Soundscape) {
  const art: RangeArt = { peaks: { value: null }, brush: { value: null }, amount: { value: 0 } }
  let retryAfter = 0
  const range = new T.Group()
  range.name = 'WalkablePasture'
  range.visible = false
  scene.add(range)
  const illuminate = waymarks(range)
  const farm = croft(range)
  farm.hut.position.set(yard.x, croftPad, yard.z)
  farm.hut.rotation.y = yard.yaw
  farm.hay.position.set(hay.x, ground(hay.x, hay.z) - .04, hay.z)
  farm.wall.position.set(wall.x, croftPad, wall.z + 171 * yard.scale)
  for (const mesh of [farm.hut, farm.hay, farm.wall]) {
    mesh.scale.multiplyScalar(yard.scale)
    mesh.traverse(part => { if (part instanceof T.Mesh) part.castShadow = part.receiveShadow = true })
  }
  const human = new T.Group()
  range.add(human)
  const nod = shepherd(human)
  const guide = human.getObjectByName('Shepherd')!
  guide.position.set(keeper.x, ground(keeper.x, keeper.z), keeper.z)
  guide.scale.setScalar(.76)

  const herd = new T.Group()
  herd.scale.setScalar(grazing.scale)
  herd.position.set(grazing.x, croftPad, grazing.z)
  range.add(herd)
  const home = (x: number, z: number) => ({ x: grazing.x + x * grazing.scale, z: grazing.z + z * grazing.scale })
  const animals = grazingSpots.map(p => ({
    ...home(p.x, p.z), alarm: 0, stride: 0, home: home(p.x, p.z),
    local: { x: p.x, z: p.z, alarm: 0, stride: 0, heading: 0 },
  }))
  const graze = flock(herd, {
    floor(x, z) {
      return (ground(grazing.x + x * grazing.scale, grazing.z + z * grazing.scale) - croftPad) / grazing.scale
    },
    keeper: { x: (keeper.x - grazing.x) / grazing.scale, z: (keeper.z - grazing.z) / grazing.scale },
    shift: i => animals[i].local,
  })
  // Steer from the live position instead of snapping from one side of the
  // castle to the other as it crosses an animal's original grazing spot.
  function react(w: Walker, dt: number) {
    const low = 1 - T.MathUtils.smoothstep(w.flight.height, 4, 20)
    const p = w.position
    for (const [i, a] of animals.entries()) {
      const dx = a.x - p.x, dz = a.z - p.z
      const d = Math.hypot(dx,dz)
      const alert = (1 - T.MathUtils.smoothstep(d, 14, 32 + i % 5)) * low
      a.alarm = damp(a.alarm, alert, 4, dt)
      // The eastern trail passes about 19 m from the first sheep. The
      // outside of the flock starts walking before the castle reaches it.
      const flee = Math.max(0, 21.6 + (i % 5) * .46 - d) * 1.45 * low
      let vx = (a.home.x - a.x) * .32 + flee * dx / (d || 1)
      let vz = (a.home.z - a.z) * .32 + flee * dz / (d || 1)
      if (a.alarm > .001 || a.stride > .001) {
        const ax = a.x - keeper.x, az = a.z - keeper.z
        const space = Math.hypot(ax, az)
        const push = 7 * Math.max(0, 1.18 - space) / (space || 1)
        vx += ax * push
        vz += az * push
        for (const b of animals) {
          if (a === b) continue
          const x = a.x - b.x, z = a.z - b.z, sq = x*x + z*z
          if (sq >= .56 * .56) continue
          const pressure = 6 * (.56 / Math.sqrt(sq + .0001) - 1)
          vx += pressure * x
          vz += pressure * z
        }
      }
      const speed = Math.hypot(vx, vz)
      const step = dt * Math.min(1, 5.7 / (speed || 1))
      a.x += vx * step
      a.z += vz * step
      // If an old save resumes in the flock, leave room for the entire
      // stride on frame one. Do not drive sheep through the farm enclosure.
      const gap = Math.hypot(a.x - p.x, a.z - p.z)
      if (low === 1 && gap < 10.5) {
        const angle = Math.atan2(a.z - p.z, a.x - p.x)
        a.x = p.x + 10.5 * cos(angle)
        a.z = p.z + 10.5 * sin(angle)
      }
      if (a.z < -57 && a.x < -18) {
        a.z = -57
        const possible = Math.sqrt(Math.max(0, 10.5 ** 2 - (p.z - a.z) ** 2))
        if (low === 1 && Math.abs(a.x - p.x) < possible) a.x = p.x + (a.x > p.x ? possible : -possible)
      }
      a.stride = damp(a.stride, Math.min(1, speed), 5, dt)
      a.local.x = (a.x - grazing.x) / grazing.scale
      a.local.z = (a.z - grazing.z) / grazing.scale
      const heading = speed > .22 ? Math.atan2(vz, -vx) - (i % 7 === 0 ? Math.PI : 0) : 0
      const turn = heading - a.local.heading
      a.local.heading += clamp(Math.atan2(sin(turn), cos(turn)), -dt * 3.1, dt * 3.1)
      a.local.alarm = a.alarm
      a.local.stride = a.stride
    }
  }

  const halo = makeHalo()
  const light = new T.Sprite(new T.SpriteMaterial({
    map: halo, color: 0xffb95b, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
  }))
  light.position.set(yard.x - 1.08 * yard.scale, croftPad + 2.13 * yard.scale, yard.z + 5.67 * yard.scale)
  light.scale.set(4, 3, 1)
  range.add(light)
  // Clumps of chalk and low drifting cloud behind the traversable skyline.
  const rand = random(839)
  const stones = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), new T.MeshLambertMaterial(), 145)
  const shape = new T.Object3D()
  for (let i = 0; i < stones.count; i++) {
    const x = -62 + 66 * rand(), z = -74 - 29 * rand()
    const size = .04 + .28 * rand() ** 3
    shape.position.set(x, ground(x,z) - size * .07, z)
    shape.rotation.set(0, rand() * Math.PI, -.08)
    shape.scale.set(size * 1.58, size * .46, size * .86)
    shape.updateMatrix()
    stones.setMatrixAt(i, shape.matrix)
    stones.setColorAt(i, new T.Color(i % 3 ? 0xd9d5bd : 0x928d82))
  }
  range.add(stones)
  const mist = makeMist()
  const vapour = Array.from({ length: 14 }, (_, i) => {
    const veil = new T.Sprite(new T.SpriteMaterial({ map: mist, transparent: true, depthWrite: false, fog: false }))
    veil.position.set(-85 + i * 10 + rand() * 6, rand() * 4, -130 - rand() * 24)
    veil.scale.set(36 + rand() * 22, 12 + rand() * 13, 1)
    range.add(veil)
    return { veil, start: veil.position.clone(), phase: i * 3.7 }
  })
  let bell = 0
  function update(active: boolean, w: Walker, cam: T.Camera, t: number, dt: number, env: Atmos) {
    const proximity = Math.min(distance(cam.position, keeper), distance(w.position, keeper))
    range.visible = active && proximity < 202
    if (!range.visible && (!active || Math.min(cam.position.z,w.position.z) > -105)) return
    if (!art.peaks.value && t >= retryAfter) {
      retryAfter = Infinity
      pastureArt().then(({ peaks, paint }) => {
        art.peaks.value = peaks
        art.brush.value = paint
      }).catch(() => {
        retryAfter = t + 30
        console.warn('牧场远景暂不可用，保留草坡和羊群')
      })
    }
    if (art.peaks.value) art.amount.value = damp(art.amount.value, 1, 3, dt)
    if (!range.visible) return
    const d = distance(w.position, keeper)
    if (proximity < 132) {
      herd.visible = human.visible = true
      react(w, dt)
      const phase = t % duration
      graze(phase)
      nod(phase, clamp((w.position.z - keeper.z) / 22, -1, 1) * (1 - T.MathUtils.smoothstep(d, 12, 37)))
    } else herd.visible = human.visible = false
    illuminate(env.night)
    light.material.opacity = .78 * env.night + .26 * env.sunset
    for (const { veil, phase, start } of vapour) {
      veil.position.set(start.x + sin(t * .081 + phase) * 16, start.y + cos(.19 * t + phase) * 2, start.z)
      const near = T.MathUtils.smoothstep(veil.position.distanceTo(cam.position), 17, 52)
      veil.material.opacity = near * (.61 + .22 * env.mist) * (1 - T.MathUtils.smoothstep(proximity, 97, 190))
      const shade = (1 - .77 * env.night) * (1 - .45 * env.rain)
      veil.material.color.setRGB(shade, shade - .28 * env.sunset, shade + .11 * env.night - .4 * env.sunset)
    }
    const volume = (1 - T.MathUtils.smoothstep(Math.hypot(d,w.flight.height), 9, 49))
    bell -= dt
    if (volume > 0 && sound.enabled && bell <= 0) {
      const hz = 849 + 180 * rand()
      sound.tone(hz, hz * .997, .078 * volume, 1.34)
      sound.tone(hz * 2.64, hz * 2.64, .024 * volume, .72, 'sine', .03)
      bell = 1.3 + rand() * 2.6
    }
  }
  return { art, update }
}

// Feathered, sunlit cloud edges at the back of the meadow. One small texture
// for all depths, generated once without a network request.
function makeMist() {
  const w = 256, h = 128
  const data = new Uint8Array(w * h * 4)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i / w * 2 - 1, y = j / h * 2 - 1
    let f = 0
    for (let k = 1; k <= 16; k *= 2) f += (noise(x * 4 * k + 7, y * 2 * k + 3) - .5) / k
    const sun = T.MathUtils.smoothstep(y + .56 * f, -.7, .7)
    const a = T.MathUtils.smoothstep(.67 + .47 * f - x*x - y*y, -.09, .49)
    const p = 4 * (i + j * w)
    data[p] = 148 + 104 * sun
    data[p+1] = 175 + 73 * sun
    data[p+2] = 192 + 45 * sun
    data[p+3] = a * 255
  }
  const tex = new T.DataTexture(data, w, h)
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

function makeHalo() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0, '#fffeec')
  g.addColorStop(.5, '#ffffff77')
  g.addColorStop(1, '#ffffff00')
  ctx.fillStyle = g
  ctx.fillRect(0,0,96,96)
  return new T.CanvasTexture(c)
}
