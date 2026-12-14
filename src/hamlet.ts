import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Journey } from './journey'
import { sites, boxes, distance, regionIds, inside, type Point } from './world'
import { ground, hash, tau } from './math'

const village = sites.village

const timber = 0x603826,
  clay = 0xb04024,
  cream = 0xffebb9,
  slate = 0x353345
const paint = new T.MeshLambertMaterial({ vertexColors: true })
const glass = new T.MeshLambertMaterial({ color: 0x312c2c })
function geometry(
  draw: (
    add: (g: T.BufferGeometry, color: number, x: number, y: number, z: number, a?: number) => void,
  ) => void,
) {
  const parts: T.BufferGeometry[] = []
  draw((g, c, x, y, z, a = 0) => {
    if (g.index) g = g.toNonIndexed()
    const data = new Float32Array(g.attributes.position.count * 3)
    const col = new T.Color(c)
    for (let i = 0; i < data.length; i += 3) col.toArray(data, i)
    g.setAttribute('color', new T.BufferAttribute(data, 3))
    parts.push(g.rotateZ(a).translate(x, y, z))
  })
  return mergeGeometries(parts)
}
const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d)
const mill = geometry((add) => {
  add(new T.CylinderGeometry(1.46, 2.46, 9, 16), cream, 0, 3.3, 0)
  add(new T.ConeGeometry(2, 3, 16), clay, 0, 9.05, 0)
  add(new T.CylinderGeometry(1.98, 1.98, 0.36, 16), timber, 0, 7.6, 0)
  add(new T.CylinderGeometry(1.95, 2, 0.22, 16), timber, 0, 4.3, 0)
  add(box(0.94, 2.65, 0.53), timber, 0, 0.98, 2.13)
  add(box(1.38, 0.17, 0.68), timber, 0, 2.35, 2.13)
  add(box(0.63, 0.94, 0.25), slate, 0, 5.52, 1.69)
  for (let j = 0; j < 9; j++) {
    add(new T.CylinderGeometry(1.98 - j * 0.22, 2.04 - j * 0.22, 0.07, 16), timber, 0, 7.61 + j * 0.33, 0)
  }
  for (let j = 0; j < 14; j++) {
    const a = (tau * j) / 14
    add(box(0.107, 0.85, 0.1), timber, 1.89 * Math.cos(a), 4.8, 1.89 * Math.sin(a))
  }
  add(new T.CylinderGeometry(1.95, 1.96, 0.125, 16), timber, 0, 5.19, 0)
  for (let i = 0; i < 10; i++)
    add(
      box(0.15, 5.1, 0.13).rotateY((i * tau) / 10),
      timber,
      1.69 * Math.sin((i * tau) / 10),
      6.04,
      1.69 * Math.cos((i * tau) / 10),
    )
})
const sails = geometry((add) => {
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4
    function beam(w: number, h: number, x: number, y: number, c: number, z = 0) {
      add(box(w, h, 0.11), c, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z, a)
    }
    beam(0.16, 6.25, 0, 3, timber)
    beam(1.01, 4.45, 0.56, 3.88, cream, -0.12)
    beam(0.08, 4.53, 1.1, 3.88, timber)
    for (let j = 0; j < 8; j++) beam(1.09, 0.055, 0.59, 1.66 + j * 0.63, timber)
  }
  add(new T.SphereGeometry(0.45), slate, 0, 0, 0.12)
})
const house = geometry((add) => {
  add(box(5, 4, 3.4), cream, 0, 0.75, 0)
  add(box(3.44, 3.44, 3.42), cream, 0, 2.49, 0, Math.PI / 4)
  for (const s of [-1, 1]) {
    add(box(4.21, 0.32, 4.35), clay, s * 1.39, 3.63, 0, (-s * Math.PI) / 4)
    add(box(0.21, 3.6, 3.58), timber, s * 2.39, 1, 0)
  }
  add(box(0.81, 2.16, 0.13), timber, 0, 0.91, 1.7)
  add(box(5.1, 0.18, 3.66), timber, 0, 2.55, 0)
  add(box(5.14, 0.54, 3.5), timber, 0, 0.08, 0)
  add(box(0.14, 1.98, 3.52), timber, 0, 3.7, 0)
  for (const d of [-1, 1]) {
    add(box(0.11, 1.18, 3.54), timber, d * 0.86, 3.1, 0)
    add(box(0.11, 2.26, 3.53), timber, d * 0.63, 1.39, 0)
    add(box(1.16, 0.12, 3.63), timber, d * 1.44, 1.08, 0)
    for (let j = 0; j < 8; j++)
      add(box(0.082, 0.078, 4.32), timber, d * (0.19 + j * 0.36), 4.96 - j * 0.36, 0)
  }
  add(box(0.56, 2.33, 0.56), slate, 1.34, 4.24, -0.6)
})
const panes = geometry((add) => {
  for (const s of [-1, 1]) add(box(0.67, 0.85, 3.49), cream, s * 1.44, 1.57, 0)
  add(box(0.56, 0.62, 3.49), cream, 0, 3.34, 0)
})
function wayside(chest: Point) {
  const group = new T.Group()
  group.position.set(chest.x, ground(chest.x, chest.z), chest.z)
  group.rotation.y = -1.16
  const brass = new T.MeshStandardMaterial({ color: 0xffce62, emissive: 0x6a3502, metalness: 0.36 })
  const wood = new T.MeshStandardMaterial({ color: 0x9b4728 })
  const band = new T.MeshStandardMaterial({ color: 0x402e2c })
  const lid = new T.Group()
  group.add(lid)
  lid.position.set(0, 1.6, -0.86)
  function part(parent: T.Group, g: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
    const mesh = new T.Mesh(g, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
  part(group, box(2.86, 1.55, 1.72), wood, 0, 0.8, 0)
  part(group, box(2.62, 0.06, 1.52), band, 0, 1.59, 0)
  part(lid, box(2.9, 0.68, 1.76), wood, 0, 0.35, 0.86)
  for (const x of [-1.08, 1.08]) {
    part(group, box(0.22, 1.56, 1.79), band, x, 0.8, 0)
    part(lid, box(0.23, 0.72, 1.83), brass, x, 0.35, 0.86)
    for (const y of [0.5, 1.16]) part(group, new T.SphereGeometry(0.07, 8, 5), brass, x, y, 0.9)
  }
  for (const y of [0.18, 1.47]) part(group, box(2.98, 0.17, 1.84), brass, 0, y, 0)
  part(lid, box(0.56, 0.68, 0.14), brass, 0, -0.05, 1.79)
  part(lid, box(0.12, 0.23, 0.16), band, 0, -0.06, 1.8)
  part(group, box(0.22, 6, 0.22), wood, -1.92, 2.5, 0)
  part(group, box(3.2, 0.24, 0.31), wood, -0.81, 5.2, 0)
  part(group, box(0.16, 1.6, 0.18), wood, -1.39, 4.63, 0).rotation.z = -0.8
  part(group, box(0.06, 0.65, 0.06), brass, 0, 4.92, 0)
  const bell = new T.Group()
  bell.position.y = 4.65
  group.add(bell)
  part(bell, new T.CylinderGeometry(0.24, 0.51, 0.72, 12), brass, 0, -0.36, 0)
  part(bell, new T.SphereGeometry(0.13, 10, 6), brass, 0, -0.8, 0)
  part(bell, box(0.22, 0.66, 0.048), new T.MeshBasicMaterial({ color: 0xf15638 }), 0, -1.18, 0)
  const sparks = new T.Group()
  group.add(sparks)
  const light = new T.MeshBasicMaterial({ color: 0xffef87 })
  for (let i = 0; i < 14; i++) {
    part(sparks, new T.OctahedronGeometry(0.085), light, Math.sin(i * 4) * 1.6, 0, Math.cos(i * 4) * 1.2)
  }
  return { group, lid, bell, brass, sparks }
}

export function hamlets(scene: T.Scene, journey: Journey) {
  const farms = new Map<string, { farm: T.Group; rotor: T.Mesh }>()
  function spawn(x: number, z: number, landmark = false) {
    const farm = new T.Group(),
      rotor = new T.Mesh(sails, paint)
    rotor.position.set(0, 7.29, 2.38)
    const tower = new T.Mesh(mill, paint)
    tower.castShadow = rotor.castShadow = landmark
    farm.add(tower, rotor)
    farm.position.set(x, ground(x, z), z)
    farm.scale.setScalar(landmark ? 1.75 : 0.81)
    farm.rotation.y = landmark ? -1.28 : 0.923
    for (const [i, j, s] of [
      [-9, -3, 0.92],
      [8, 3, 0.77],
      [14, -4, 0.98],
      [4, -10, 0.67],
    ]) {
      const hut = new T.Mesh(house, paint)
      hut.add(new T.Mesh(panes, glass))
      hut.scale.setScalar(s)
      hut.position.set(i, 0, j)
      const loc = farm.localToWorld(hut.position.clone())
      hut.position.y = (ground(loc.x, loc.z) - farm.position.y) / farm.scale.y
      hut.rotation.y = hash(i, j) - 0.5
      farm.add(hut)
    }
    scene.add(farm)
    return { farm, rotor }
  }
  const special = spawn(village.x, village.z, true)
  const treasures = regionIds.map((id) => {
    const treasure = wayside(boxes[id])
    scene.add(treasure.group)
    return { ...treasure, id }
  })
  return (p: T.Vector3, t: number, night: number, castle: T.Vector3, dt: number) => {
    special.farm.visible = journey.active
    special.rotor.rotation.z = 0.4 + t * 0.54
    for (const treasure of treasures) {
      const { group, id } = treasure
      group.visible = journey.active && distance(p, boxes[id]) < 225
      if (!group.visible) continue
      const { lid, sparks, bell, brass } = treasure
      const opened = journey.data.opened.includes(id)
      const near = !opened && distance(castle, boxes[id]) <= 30
      bell.rotation.z = Math.sin(t * 3) * (near ? 0.36 : 0.08)
      lid.rotation.x = T.MathUtils.damp(lid.rotation.x, opened ? -1.94 : 0, 6, dt)
      brass.emissiveIntensity = near ? 2.3 + Math.sin(4 * t) : 0.32
      sparks.visible = near
      sparks.children.forEach((s, i) => {
        const k = (i / 14 + t * 0.41) % 1
        s.position.y = 1 + 4.5 * k
        s.scale.setScalar(Math.sin(k * Math.PI) * 1.65)
      })
    }
    glass.emissive.setRGB(night, night * 0.49, night * 0.075)
    const seen = new Set<string>()
    for (let x = Math.round(p.x / 225) - 1; x <= Math.round(p.x / 225) + 1; x++) {
      for (let z = Math.round(p.z / 225) - 1; z <= Math.round(p.z / 225) + 1; z++) {
        const key = x + ',' + z
        seen.add(key)
        if (!farms.has(key))
          farms.set(key, spawn(x * 225 - 65 + hash(x, z) * 68, z * 225 - 8 - hash(z, x) * 66))
        const { farm, rotor } = farms.get(key)!
        rotor.rotation.z = 0.6 + t * 0.39
        farm.visible = farm.position.distanceTo(p) < 245 && (!journey.active || !inside(farm.position))
      }
    }
    farms.forEach(({ farm }, key) => {
      if (!seen.has(key)) {
        scene.remove(farm)
        farms.delete(key)
      }
    })
  }
}
