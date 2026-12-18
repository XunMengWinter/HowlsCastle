import * as T from 'three'
import type { Buildings } from '../buildings'
import type { Atmos } from '../sky'
import { coastX } from './terrain'
import { fleet, mooring, stacks } from './trails'
import { cos, ground, random, sin, tau, v } from '../math'
import { Craft, bloom } from './craft'
import { waterfrontLife } from './details'
import { streets } from './streets'
import { level } from './water'

const rust = 0xb44029,
  wood = 0x895036,
  paint = 0x326980,
  trim = 0x283e4b,
  canvas = 0xffe9bd
function harbour(root: T.Group, buildings: Buildings) {
  const wharf = new Craft()
  const dock = buildings.create('Pier')
  dock.scale.setScalar(34)
  dock.rotation.y = Math.PI / 2
  dock.position.set(mooring.x, level + 1.78, mooring.z)
  dock.castShadow = dock.receiveShadow = true
  root.add(dock)
  const rand = random(8081)
  for (const [x, z, r] of stacks) {
    const mass = buildings.create(r > 11 ? 'Headland' : 'Ledge')
    mass.position.set(x, level - r * 0.041, z)
    mass.rotation.y = rand() * tau
    mass.scale.setScalar(r)
    mass.castShadow = mass.receiveShadow = true
    root.add(mass)
  }
  const lamps: T.Sprite[] = []
  for (let z = -67; z < 74; z += 9) {
    if (Math.abs(z - mooring.z) < 11) continue
    const x = coastX(z) - 8.6,
      y = ground(x, z)
    wharf.at(x, y, z)
    wharf.piece('pole', trim, 0, 1.8, 0, 0.27, 4.48, 0.27)
    wharf.piece('pole', wood, 0, 0.45, 0, 0.51, 0.97, 0.51)
    wharf.piece('light', 0xffd27a, 0, 4.23, 0, 0.87, 1.23, 0.87)
    wharf.piece('spire', trim, 0, 5.08, 0, 1.28, 0.78, 1.28)
    const lamp = bloom(0xffb353, 7, x, y + 4.23, z)
    lamps.push(lamp)
    root.add(lamp)
    const next = z + 9
    if (Math.abs(next - mooring.z) < 11) continue
    const x1 = coastX(next) - 8.6,
      dy = ground(x1, next) - y
    for (const h of [0.48, 1.12]) {
      wharf.rod(wood, v(0, h, 0), v(x1 - x, dy + h, 9), 0.14, true)
    }
    wharf.piece('pole', wood, (x1 - x) * 0.5, 0.48 + dy / 2, 4.5, 0.28, 1.77, 0.28)
  }
  for (const [x, z] of [
    [466, -12],
    [464, 22],
    [459, -18],
    [470, 34],
    [438, 41],
  ]) {
    const y = ground(x, z)
    wharf.at(x, y, z, rand())
    for (let j = 0; j < 5; j++) {
      const a = j % 2,
        b = Math.floor(j / 2)
      wharf.box(0xb87a49, a * 1.97, b * 1.7 + 0.86, 0, 1.91, 1.63, 1.78)
      for (const s of [-1, 1]) {
        wharf.box(wood, a * 1.97, b * 1.7 + 0.86, s * 0.93, 2.22, 0.19, 0.11, 0.65 * s)
        for (const t of [-1, 1]) wharf.box(wood, a * 1.97, b * 1.7 + 0.88 + t * 0.64, s * 0.93, 1.89, 0.15, 0.12)
      }
    }
    for (let i = 0; i < 3; i++) {
      wharf.piece('pole', wood, i * 1.36, 0.85, 2, 1.3, 1.84, 1.3)
      for (const h of [0.26, 1.27, 1.6]) wharf.piece('pole', trim, i * 1.36, h, 2, 1.34, 0.13, 1.34)
    }
  }
  for (let z = 84; z < 172; z += 4.67) {
    const x = coastX(z) - 2.1
    wharf.at()
    wharf.piece('stone', 0x736965, x, level + 0.69, z, 5.3, 3 + rand() * 3, 6.67, 0.47 * rand(), rand())
  }
  const glow = wharf.bake(root, 'Quay')
  const boats = fleet.map((b, i) => {
    const ship = buildings.create(b.name)
    ship.rotation.order = 'YXZ'
    ship.position.set(b.x, level, b.z)
    ship.scale.setScalar(b.size)
    ship.rotation.y = b.yaw
    ship.name = b.name + '-' + i
    ship.castShadow = ship.receiveShadow = true
    root.add(ship)
    if (i >= 2) return { ship }
    const rope = new T.BufferGeometry(),
      string = new T.BufferAttribute(new Float32Array(42), 3)
    rope.setAttribute('position', string)
    const line = new T.Line(rope, new T.LineBasicMaterial({ color: 0x75453a }))
    line.frustumCulled = false
    root.add(line)
    const cleat = v(482.11, level + 1.94, i ? 10.48 : -4.65)
    return { ship, string, cleat }
  })
  const tip = v()
  return (t: number, env: Atmos) => {
    glow(env.night, env.sunset)
    for (const lamp of lamps) lamp.material.opacity = 0.91 * env.night + 0.29 * env.sunset
    boats.forEach(({ ship, string, cleat }, i) => {
      const a = t * (0.98 + i * 0.042) + i * 2.6
      ship.position.y = level + (0.069 + env.rain * 0.071) * sin(a * 1.25)
      ship.rotation.x = 0.045 * cos(a)
      ship.rotation.z = (0.051 + env.rain * 0.033) * sin(a * 1.35)
      ship.rotation.y = fleet[i].yaw + 0.079 * sin(a * 0.71)
      if (!string || !cleat) return
      ship.localToWorld(tip.set(0, 0.2, -0.29))
      for (let n = 0; n < 14; n++) {
        const u = n / 13
        string.setXYZ(
          n,
          cleat.x + (tip.x - cleat.x) * u,
          cleat.y + (tip.y - cleat.y) * u - 2.6 * u * (1 - u),
          cleat.z + (tip.z - cleat.z) * u,
        )
      }
      string.needsUpdate = true
    })
  }
}

function gulls(root: T.Group) {
  const geo = new T.BufferGeometry(),
    mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const count = 16
  const wings = new T.BufferAttribute(new Float32Array(count * 2 * 6 * 3), 3)
  const colors: number[] = []
  for (let i = 0; i < count * 2; i++)
    for (let j = 0; j < 6; j++) colors.push(...(j === 4 ? [0.14, 0.194, 0.22] : [1, 0.99, 0.91]))
  geo.setAttribute('position', wings)
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const bodies = new T.InstancedMesh(
    new T.SphereGeometry(1, 9, 6),
    new T.MeshBasicMaterial({ color: 0xffffff }),
    count,
  )
  const transform = new T.Object3D()
  root.add(bodies)
  const seabirds = new T.Mesh(geo, mat)
  seabirds.frustumCulled = false
  seabirds.name = 'WhiteGulls'
  root.add(seabirds)
  return (t: number, env: Atmos) => {
    mat.color.setRGB(
      1 - 0.69 * env.night,
      1 - 0.71 * env.night - 0.22 * env.sunset,
      1 - 0.62 * env.night - 0.36 * env.sunset,
    )
    bodies.material.color.copy(mat.color)
    bodies.frustumCulled = false
    for (let i = 0; i < count; i++) {
      const a = t * (0.088 + 0.008 * (i % 6)) + i * 2.391,
        r = 29 + (i % 5) * 7.6
      const x = 506 + r * cos(a),
        y = 12 + 6 * sin(2 * a) + i * 0.79,
        z = 15 + r * sin(a) + i * 4 - 28
      transform.position.set(x, y, z)
      transform.scale.set(0.23, 0.19, 0.83)
      transform.rotation.y = -a
      transform.updateMatrix()
      bodies.setMatrixAt(i, transform.matrix)
      for (let k = 0; k < 2; k++) {
        const sign = k * 2 - 1
        const f = (i * 2 + k) * 6
        const joint = 0.51 + 0.24 * sin(t * 3 + i)
        const wing = 0.69 * cos(5 * t + i) * (0.5 + 0.5 * cos(0.47 * t + i)) + 0.14
        wings.setXYZ(f, x - 0.53 * cos(a) * sign, y, z - 0.53 * sin(a) * sign)
        wings.setXYZ(f + 1, x + 1.13 * cos(a) * sign, y + joint, z + 1.13 * sin(a) * sign)
        wings.setXYZ(f + 2, x + 0.69 * sin(a), y - 0.15, z - 0.69 * cos(a))
        wings.setXYZ(f + 3, x + 1.13 * cos(a) * sign, y + joint, z + 1.13 * sin(a) * sign)
        wings.setXYZ(f + 4, x + 2.37 * cos(a) * sign, y + wing, z + 2.37 * sin(a) * sign)
        wings.setXYZ(f + 5, x + 0.69 * sin(a), y - 0.15, z - 0.69 * cos(a))
      }
    }
    wings.needsUpdate = true
    bodies.instanceMatrix.needsUpdate = true
  }
}

function market(root: T.Group) {
  const kit = new Craft(),
    rand = random(585)
  for (const [x, z, angle] of [
    [421, -52, -0.56],
    [440, -47, -0.64],
    [384, 53, 1.7],
    [415, 69, -1.23],
    [443, 108, Math.PI],
  ]) {
    kit.at(x, ground(x, z), z, angle)
    const stripe = rand() < 0.5 ? rust : paint
    for (const i of [-1, 1]) for (const j of [-1, 1]) kit.box(wood, i * 2.18, 1.65, j * 1.45, 0.17, 3.75, 0.17)
    for (let k = -4; k <= 4; k++) {
      kit.box(k % 2 ? canvas : stripe, k * 0.61, 3.57, 0, 0.62, 0.17, 4.06, 0, 0, 0.15)
      kit.box(k % 2 ? canvas : stripe, k * 0.61, 3.03, 2, 0.616, 0.52, 0.16)
    }
    kit.box(wood, 0, 0.68, 1.32, 4.56, 1.24, 1.31)
    for (let k = 0; k < 31; k++)
      kit.piece(
        'stone',
        [0xb73229, 0xf2a024, 0x82972c][k % 3],
        rand() * 4.4 - 2.2,
        1.45 + rand() * 0.25,
        0.74 + rand() * 1.11,
        0.53,
        0.55,
        0.56,
      )
  }
  const greens = [0x325f39, 0x40815c, 0x224e39]
  for (const [x, z] of [
    [350, -35],
    [360, 29],
    [338, 73],
    [394, -97],
    [456, -94],
    [461, -69],
    [372, 86],
    [389, 134],
    [402, 143],
    [464, 128],
    [478, 141],
    [538, 131],
    [482, 136],
    [523, 127],
    [387, -75],
  ]) {
    const h = 7 + rand() * 7
    kit.at(x, ground(x, z), z)
    kit.piece('pole', wood, 0, 1, 0, 0.71, 3.56, 0.71)
    for (let j = 0; j < 6; j++)
      kit.piece(
        'stone',
        greens[j % 3],
        0,
        2 + h * 0.13 * j,
        0,
        3.87 - 0.33 * j,
        h * 0.55,
        3.72 - 0.34 * j,
        rand() * 0.12,
        j * 0.77,
      )
  }
  kit.bake(root, 'FishMarket')
}

export function town(root: T.Group, buildings: Buildings) {
  const houses = streets(root, buildings),
    boats = harbour(root, buildings),
    birds = gulls(root)
  market(root)
  const lamps = waterfrontLife(root)
  const ship = fleet[fleet.length - 1]
  const answer = bloom(0xffde73, 28, ship.x, level + ship.size * 0.79, ship.z)
  answer.material.depthTest = false
  answer.material.fog = false
  answer.name = 'SignalAnswer'
  root.add(answer)
  return (t: number, env: Atmos, camera: T.Camera, signal: number) => {
    houses(t, env, camera, signal)
    lamps(env)
    const phase = 3.2 - signal
    answer.visible = phase > 0 && signal > 0
    answer.material.opacity = answer.visible ? 0.1 + 0.89 * Math.max(0, sin(phase * 6)) ** 2 : 0
    boats(t, env)
    birds(t, env)
  }
}
