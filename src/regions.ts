import { harbour } from './harbour'
import { signals } from './signals'
import { forest } from './grove'
import { harvest } from './harvest'
import { workshop, type Add } from './planting'
import type { SceneProgress } from './journey'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lake } from './lake'
import type { Atmos } from './sky'
import type { Buildings } from './buildings'
import { bridgeSize, lampX, lampZ } from './village'
import { ground, random, sin, tau, v } from './math'
import { shore, sites } from './world'

const dark = 0x373039

function bridge(parent: T.Group, halo: T.Texture, buildings: Buildings) {
  const { x: bx, z: bz } = sites.bridge
  const deck = ground(bx, bz)
  const group = new T.Group()
  group.position.set(bx, deck, bz)
  parent.add(group)
  const span = buildings.create('Bridge')
  span.scale.set(bridgeSize.length, bridgeSize.height, bridgeSize.width)
  span.position.y = 0.045
  span.receiveShadow = span.castShadow = true
  group.add(span)
  const stone = span.material
  const frame = new T.MeshLambertMaterial({ color: dark })
  const lanterns: { lens: T.MeshBasicMaterial, glow: T.SpriteMaterial }[] = []
  const brass = new T.MeshStandardMaterial({ color: 0xb57838, metalness: 0.52, roughness: 0.54 })
  const brasswork = [
    new T.CylinderGeometry(0.22, 0.36, 0.19, 8).translate(0, 2.09, 0),
    new T.CylinderGeometry(0.46, 0.29, 0.15, 8).translate(0, 2.74, 0),
    new T.CylinderGeometry(0.55, 0.54, 0.09, 8).translate(0, 3.65, 0),
    new T.SphereGeometry(0.1, 8, 5).translate(0, 4.21, 0),
  ]
  const iron = [
    new T.CylinderGeometry(0.105, 0.19, 1.5, 8).translate(0, 2.04, 0),
    new T.CylinderGeometry(0.27, 0.41, 0.53, 8).translate(0, 1.88, 0),
    new T.CylinderGeometry(0.08, 0.69, 0.47, 8).translate(0, 3.94, 0),
  ]
  for (let i = 0; i < 8; i++) {
    const angle = i * tau / 8
    iron.push(new T.CylinderGeometry(0.036, 0.032, 0.96, 5).rotateZ(-0.115).translate(0.46, 3.21, 0).rotateY(angle))
  }
  const casing = mergeGeometries(iron)
  const trim = mergeGeometries(brasswork)
  const lantern = new T.CylinderGeometry(0.51, 0.4, 0.92, 8)
  for (const x of [-lampX, lampX]) {
    for (const z of [-lampZ, lampZ]) {
      const lens = new T.MeshBasicMaterial()
      const glow = new T.SpriteMaterial({ map: halo, color: 0xffb240, depthWrite: false, blending: T.AdditiveBlending })
      lanterns.push({ lens, glow })
      const post = new T.Mesh(casing, frame)
      const light = new T.Mesh(lantern, lens)
      const cap = new T.Mesh(trim, brass)
      const aura = new T.Sprite(glow)
      post.position.set(x, 0, z)
      light.position.set(x, 3.21, z)
      cap.position.set(x, 0, z)
      aura.position.copy(light.position)
      aura.position.z += Math.sign(z) * .55
      aura.scale.setScalar(4.4)
      group.add(post, light, cap, aura)
    }
  }
  return (night: number, rain: number, t: number, dawn: number) => {
    stone.color.setScalar(1 - 0.51 * rain)
    lanterns.forEach(({ lens, glow }, i) => {
      const phase = (t + 6 - i * .55) % 6
      const value = night + dawn * T.MathUtils.smoothstep(phase, 0, .26) * (1 - T.MathUtils.smoothstep(phase, .7, 2))
      lens.color.setRGB(.72 + value, .46 + .45 * value, .18 + .28 * value)
      glow.opacity = value * .81
    })
  }
}

function reeds(add: Add, rand: () => number) {
  for (let i = 0; i < 540; i++) {
    const x = 225 + rand() * 25, z = 72 + rand() * 16
    if (shore(x, z) > 4 && x < 244) continue
    const y = ground(x, z), h = 0.8 + rand() * 2.2
    add('cone', i % 2 ? 0x738539 : 0xb2ae50, x, y + h / 2, z, 0.13, h, 0.12, -0.13)
    if (i % 3 === 0) add('post', 0x884226, x + 0.14, y + h, z, 0.09, 0.55, 0.09)
  }
}

export function regionsScene(scene: T.Scene, buildings: Buildings, env: Atmos, journey: SceneProgress) {
  const root = new T.Group(), rand = random(789)
  scene.add(root)
  const clock = { value: 0 }
  const updateWater = lake(root, env, journey)
  const anchor = { value: v() }
  const { add, finish } = workshop(root, clock, anchor)
  reeds(add, rand)
  forest(root, add)
  const scarf = harvest(root, add)
  const tint = finish()
  const updateSignals = signals(root, journey)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, '#f0fbef')
  gradient.addColorStop(1, '#f0fbef00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(canvas)
  const updateBridge = bridge(root, map, buildings)
  const updateBoats = harbour(root, buildings, map)
  const mist = Array.from({ length: 24 }, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, opacity: 0.24 }))
    sprite.scale.set(54, 5, 1)
    sprite.position.set(120 + rand() * 140, 5 + rand() * 10, 120 + rand() * 100)
    root.add(sprite)
    return sprite
  })
  return (active: boolean, t: number, night: number, rain: number, p: T.Vector3, camera: T.Camera) => {
    root.visible = active
    if (!active) return
    updateBridge(night, rain, t, journey.data.opened.includes('prairie') ? env.dawn : 0)
    anchor.value.copy(p)
    anchor.value.y += 9
    clock.value = t
    updateWater(t, camera)
    updateBoats(t, night, rain)
    updateSignals(t)
    scarf(t, env.sunset)
    tint(env)
    mist.forEach((m, i) => {
      m.position.y = ground(m.position.x, m.position.z) + 2 + i % 4 + 1.1 * sin(i + t * .24)
      m.material.opacity = (.12 + env.mist * .1 - .065 * night) * T.MathUtils.smoothstep(m.position.distanceTo(camera.position), 8, 29)
    })
  }
}
