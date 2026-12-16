import * as T from 'three'
import { berths, boathouse, headland, ledges, pier, waterline } from './landmarks'
import type { Buildings } from './buildings'
import { sin, v } from './math'

export function harbour(root: T.Group, buildings: Buildings, halo: T.Texture) {
  function place(name: Parameters<Buildings['create']>[0], p: { x: number, z: number, scale: number, yaw?: number }, y: number) {
    const mesh = buildings.create(name)
    mesh.position.set(p.x, y, p.z)
    mesh.scale.setScalar(p.scale)
    mesh.rotation.y = p.yaw ?? 0
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
    return mesh
  }
  place('Boathouse', boathouse, boathouse.y)
  const dock = place('Pier', pier, pier.y)
  place('Headland', headland, headland.y)
  for (const shelf of ledges) place('Ledge', shelf, waterline - .31)

  // Reuse a pair of brass lanterns on the rope-bound platform posts.
  const metal = new T.MeshStandardMaterial({ color: 0x754227, metalness: .55, roughness: .38 })
  const lens = new T.MeshBasicMaterial()
  const cap = new T.ConeGeometry(.56, .52, 8)
  const base = new T.CylinderGeometry(.35, .5, .26, 8)
  const glass = new T.CylinderGeometry(.32, .38, .87, 8)
  const glow = new T.SpriteMaterial({ map: halo, color: 0xffb145, depthWrite: false, blending: T.AdditiveBlending })
  for (const sign of [-1, 1]) {
    const lamp = new T.Group()
    const top = new T.Mesh(cap, metal), foot = new T.Mesh(base, metal)
    const light = new T.Mesh(glass, lens)
    const aura = new T.Sprite(glow)
    foot.position.y = .07
    top.position.y = 1.29
    aura.position.y = light.position.y = .63
    aura.scale.setScalar(4)
    lamp.position.set(pier.x + (sign < 0 ? -7.64 : 7.84), pier.y + 1.4, pier.z - .54)
    lamp.add(top, light, foot, aura)
    root.add(lamp)
  }

  const rope = new T.LineBasicMaterial({ color: 0x805334 })
  const boats = berths.map((berth, i) => {
    const hull = place(berth.name, berth, waterline)
    // The bow travels with the hull. The other end stays on the outer bollard.
    const tie = v(i ? 195.1 : 190.95, pier.y + .28, 36.9)
    const end = v(), knot = v(0, i ? .231 : .218, .46)
    const line = new T.BufferGeometry()
    const points = new T.BufferAttribute(new Float32Array(9 * 3), 3)
    line.setAttribute('position', points)
    const mooring = new T.Line(line, rope)
    root.add(mooring)
    return { hull, tie, end, points, knot }
  })
  return (t: number, night: number, rain: number) => {
    lens.color.setRGB(.95 + night, .53 + .35 * night, .18)
    glow.opacity = night * .85
    dock.material.color.setScalar(.88 - .29 * rain)
    dock.material.roughness = .86 - .44 * rain
    boats.forEach(({ hull, tie, end, points, knot }, i) => {
      hull.position.y = waterline + .035 * sin(t * 1.45 + i * 2)
      hull.rotation.z = .033 * sin(t * .89 + i * 2)
      hull.rotation.x = .015 * sin(t * 1.13 + i)
      hull.localToWorld(end.copy(knot))
      for (let j = 0; j <= 8; j++) {
        const u = j / 8
        points.setXYZ(j, tie.x + (end.x - tie.x) * u, tie.y + (end.y - tie.y) * u - 1.15 * u * (1 - u),
          tie.z + (end.z - tie.z) * u)
      }
      points.needsUpdate = true
    })
  }
}
