import { cards } from './revisit'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { SceneProgress } from './journey'
import type { Buildings } from './buildings'
import { axle, farmAt, millHeight, rotorAngle, rotorSize, stoneHeight, timberHeight, village, type Farm } from './village'
import { boxes, distance, regionIds, inside, type Point } from './world'
import { ground } from './math'

const timber = 0x603826, clay = 0xb04024
const paint = new T.MeshLambertMaterial({ vertexColors: true })
const glass = new T.MeshLambertMaterial({ color: 0x312c2c })
glass.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', `
    #include <fog_vertex>
    #ifdef USE_FOG
      vFogDepth*=.62;
    #endif
  `)
}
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
  for (let i = 0; i < 6; i++) {
    part(group, box(0.025, 1.36, 0.035), band, i * 0.4 - 1, 0.82, 0.86)
    part(lid, box(0.025, 0.028, 1.74), band, i * 0.4 - 1, 0.69, 0.86)
  }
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

export function hamlets(scene: T.Scene, journey: SceneProgress, buildings: Buildings) {
  const farms = new Map<string, { farm: T.Group; rotor: T.Mesh }>()
  const windowPane = box(0.64, 0.94, 0.19)
  function spawn({ tower: b, houses }: Farm, landmark = false) {
    const farm = new T.Group(), mill = new T.Group()
    const rotor = buildings.create('Sails')
    rotor.position.set(axle.x, axle.y, axle.z)
    rotor.scale.setScalar(rotorSize)
    const tower = buildings.create('Mill')
    tower.castShadow = rotor.castShadow = tower.receiveShadow = landmark
    tower.scale.setScalar(millHeight)
    mill.add(tower, rotor)
    mill.scale.setScalar(b.scale)
    mill.rotation.y = b.yaw
    mill.position.y = -0.11 * b.scale
    farm.add(mill)
    farm.position.set(b.x, ground(b.x, b.z), b.z)
    for (const [i, { x, z, scale, yaw }] of houses.entries()) {
      const hut = buildings.create(i % 2 ? 'TimberHouse' : 'StoneHouse')
      hut.castShadow = hut.receiveShadow = landmark
      hut.scale.setScalar(scale * (i % 2 ? timberHeight : stoneHeight))
      hut.position.set(x, ground(x, z) - 0.075 * scale, z).sub(farm.position)
      hut.rotation.y = yaw
      farm.add(hut)
    }
    scene.add(farm)
    return { farm, rotor }
  }
  const special = spawn(village, true)
  const markers = geometry((add) => {
    for (const [x, z] of [[12, 4], [29, -8.4], [44, -4], [53, -12.4], [75, -1.7], [99, -6.2], [109, 4.9]]) {
      const y = ground(x, z)
      add(box(0.21, 1.75, 0.21), timber, x, y + 0.79, z)
      add(box(0.47, 0.12, 0.47), timber, x, y + 1.68, z)
      add(new T.ConeGeometry(0.5, 0.41, 6), clay, x, y + 2.44, z)
      const lantern = new T.Mesh(windowPane, glass)
      lantern.scale.set(0.6, 0.55, 2)
      lantern.position.set(x, y + 1.99, z)
      special.farm.add(lantern)
      lantern.position.sub(special.farm.position)
    }
  })
  const posts = new T.Mesh(markers, paint)
  posts.position.copy(special.farm.position).negate()
  special.farm.add(posts)
  const treasures = ([...regionIds, 'night'] as const).map((id) => {
    const point = id === 'night' ? cards.forest : boxes[id]
    const treasure = wayside(point)
    if (id === 'night') {
      treasure.group.name = 'NightChest'
      treasure.group.rotation.y = -1.03
      treasure.brass.color.setHex(0x96fff7)
      treasure.brass.emissive.setHex(0x178c8a)
    }
    scene.add(treasure.group)
    return { ...treasure, id, point }
  })
  return (p: T.Vector3, t: number, night: number, castle: T.Vector3, dt: number) => {
    special.farm.visible = journey.active
    special.rotor.rotation.z = rotorAngle(t)
    for (const treasure of treasures) {
      const { group, id, point } = treasure
      group.visible = journey.active && !journey.cruising && (id !== 'night' || journey.nightBox) && distance(p, point) < 225
      if (!group.visible) continue
      const { lid, sparks, bell, brass } = treasure
      const opened = id === 'night' ? journey.data.cards.includes('forest') : journey.data.opened.includes(id)
      const near = !opened && distance(castle, point) <= 30
      bell.rotation.z = Math.sin(t * 3) * (near ? 0.36 : 0.08)
      lid.rotation.x = T.MathUtils.damp(lid.rotation.x, opened ? -1.94 : 0, 6, dt)
      brass.emissiveIntensity = near ? 2.3 + Math.sin(4 * t) : opened ? .32 : .38 + night * .83
      sparks.visible = near
      sparks.children.forEach((s, i) => {
        const k = (i / 14 + t * 0.41) % 1
        s.position.y = 1 + 4.5 * k
        s.scale.setScalar(Math.sin(k * Math.PI) * 1.65)
      })
    }
    buildings.night.value = night
    glass.emissive.setRGB(night, night * 0.49, night * 0.075)
    const seen = new Set<string>()
    for (let x = Math.round(p.x / 225) - 1; x <= Math.round(p.x / 225) + 1; x++) {
      for (let z = Math.round(p.z / 225) - 1; z <= Math.round(p.z / 225) + 1; z++) {
        const key = x + ',' + z
        seen.add(key)
        if (!farms.has(key))
          farms.set(key, spawn(farmAt(x, z)))
        const { farm, rotor } = farms.get(key)!
        rotor.rotation.z = 0.6 + t * 0.39
        farm.visible = farm.position.distanceTo(p) < 245 && (!journey.active || (farm.position.x <= 420 && !inside(farm.position)))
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
