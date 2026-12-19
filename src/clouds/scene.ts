import * as T from 'three'
import type { SkyView } from '../skyfolk/view'
import type { Walker } from '../walk'
import { distance } from '../world'
import { cos, ground, sin, tau } from '../math'
import { available, complete, havens, hourHint, ids, next, paths, routeAt, shards, visible, type Haven } from './routes'
import { glow, landscape, paint, ring } from './landscape'

function wayfinder(id: Haven) {
  const root = new T.Group(),
    colour = havens[id].colour
  root.name = 'Beacon-' + id
  const b = paint(38)
  if (id === 'ice') {
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6
      b.box(colour, cos(a) * 3, sin(a) * 3, 0, 6, 0.62, 0.7, 0, a)
      for (const side of [-1, 1])
        b.box(
          '#fffde2',
          4 * cos(a) - side * sin(a) * 0.76,
          4 * sin(a) + side * cos(a) * 0.76,
          0,
          2.3,
          0.44,
          0.44,
          0,
          a + side * 0.69,
        )
    }
  } else if (id === 'flame') {
    b.stonework('#ff802b', 0, 0, 0, 4, 5.7, 4, 2)
    for (const y of [-5, 5]) b.column('#ffd07b', 0, y, 0, 2, 2.15, 1)
    for (let i = 0; i < 5; i++) b.box('#ffdf61', i * 0.55 - 1, -7.5, 0, 0.17, 4, 0.17)
  } else {
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      b.add(
        new T.OctahedronGeometry(1.3).scale(i % 2 ? 2 : 4, 0.48, 0.55),
        i % 2 ? colour : '#ffe5a3',
        cos(a) * 3,
        sin(a) * 3,
        0,
        0,
        0,
        a,
      )
    }
  }
  const symbol = b.finish(root, id === 'flame' ? 0x8b3313 : 0x454670)
  const hoop = ring(root, 16, 0.24, colour)
  ring(root, 16.9, 0.09, '#ffefce')
  const motes = new T.InstancedMesh(new T.OctahedronGeometry(0.33), glow(colour), 54)
  motes.frustumCulled = false
  root.add(motes)
  const dummy = new T.Object3D()
  return {
    root,
    draw(t: number, j: SkyView, w: Walker) {
      const c = j.data.clouds,
        p = next(c, id)
      const gap = distance(p, w.position)
      const y = ground(p.x, p.z) + Math.max(25, Math.min(57, w.flight.height + 10))
      root.position.set(p.x, y, p.z)
      root.rotation.y = id === 'flame' ? Math.PI / 2 : 0
      hoop.scale.setScalar(1 + 0.035 * sin(t * 2))
      symbol.rotation.z = id === 'flame' ? 0.15 * sin(t) : t * 0.32
      symbol.position.y = 10 + sin(t * 2)
      for (let i = 0; i < 54; i++) {
        const f = (i / 54 + t * 0.27) % 1
        const a = i * 2.4,
          r = 1.7 + f * 4
        dummy.position.set(r * sin(a), r * cos(a), (id === 'flame' ? -1 : 1) * Math.min(65, gap) * (1 - f))
        dummy.scale.setScalar(0.68 + sin(Math.PI * f))
        dummy.updateMatrix()
        motes.setMatrixAt(i, dummy.matrix)
      }
      motes.instanceMatrix.needsUpdate = true
    },
  }
}

function build(id: Haven) {
  const { root, animate } = landscape(id)
  const h = havens[id]
  const seal = ring(root, 8.8, 0.17, h.colour)
  seal.position.y = 0.23
  seal.rotation.x = Math.PI / 2
  const marks = (id === 'ice' ? shards : [0]).map((z) => {
    const m = new T.Group()
    root.add(m)
    m.position.set(0, 0.34, z)
    const circle = ring(m, id === 'ice' ? 3.9 : 6.2, 0.18, h.colour)
    circle.rotation.x = Math.PI * 0.5
    const petals = new T.InstancedMesh(new T.OctahedronGeometry(0.61), glow(h.colour), 8)
    const dummy = new T.Object3D()
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      dummy.position.set(2 * cos(a), 0, 2 * sin(a))
      dummy.rotation.y = -a
      dummy.scale.set(2.6, 0.38, 0.79)
      dummy.updateMatrix()
      petals.setMatrixAt(i, dummy.matrix)
    }
    m.add(petals)
    return { m, circle, petals }
  })
  const tablets: T.Mesh<T.OctahedronGeometry, T.MeshBasicMaterial>[] = []
  if (id === 'stars') {
    // The three sockets mirror the inscription in the controls.
    for (let i = 0; i < 3; i++) {
      const x = 11 * (i - 1),
        z = -19
      const base = new T.Mesh(new T.CylinderGeometry(1.2, 1.86, 2, 6), new T.MeshLambertMaterial({ color: '#817096' }))
      base.position.set(x, 1, z)
      root.add(base)
      const crystal = new T.Mesh(new T.OctahedronGeometry(1.32), glow('#ffc968'))
      crystal.position.set(x, 4, z)
      crystal.scale.y = 1.6
      root.add(crystal)
      tablets.push(crystal)
    }
  }
  const rays = ring(root, 1, 0.016, h.colour, tau, 0.7)
  rays.rotation.x = Math.PI / 2
  const flash = new T.InstancedMesh(new T.OctahedronGeometry(0.21), glow(h.colour), 90)
  flash.frustumCulled = false
  const point = new T.Object3D()
  root.add(flash)
  return {
    root,
    draw(j: SkyView, t: number) {
      const c = j.data.clouds,
        done = complete(c, id),
        burst = j.clouds.source === id ? j.clouds.burst : 0
      animate(t, done, burst, c.lights)
      tablets.forEach((gem, i) => {
        const lit = done || j.clouds.inlaid > i
        gem.material.color.set(lit ? havens[j.clouds.pattern[i]].colour : '#635983')
        gem.position.y = (lit ? 6 : 3.9) + sin(t * 2 + i) * 0.42
        gem.rotation.y = t
      })
      seal.material.color.set(done ? '#fff7c8' : h.colour)
      for (const [i, { m, circle, petals }] of marks.entries()) {
        const lit = id === 'ice' ? !!(c.petals & (1 << i)) : done
        m.rotation.y = t * 0.44
        circle.material.color.set(lit ? '#fff3ab' : id === 'ice' ? '#1365d9' : h.colour)
        petals.material.color.copy(circle.material.color)
        petals.position.y = lit ? 0.09 : 0.22 + 0.18 * sin(t * 3 + i)
      }
      flash.visible = rays.visible = burst > 0
      if (!burst) return
      const progress = 1 - (burst % 2) / 2
      rays.position.y = 1 + progress * 11
      rays.scale.setScalar(9 + progress * 22)
      rays.material.opacity = (1 - progress) * 0.6
      for (let i = 0; i < 90; i++) {
        const f = (i * 0.618 + t * 0.26) % 1,
          a = i * 2.4 + t * 0.6
        point.position.set((8 + f * 8) * cos(a), f * 24, (8 + f * 8) * sin(a))
        point.scale.setScalar(0.1 + 1.32 * sin(f * Math.PI))
        point.updateMatrix()
        flash.setMatrixAt(i, point.matrix)
      }
      flash.instanceMatrix.needsUpdate = true
    },
  }
}

export function cloudScene(parent: T.Group) {
  const islands = new Map<Haven, ReturnType<typeof build>>()
  const beacons = new Map<Haven, ReturnType<typeof wayfinder>>()
  const group = new T.Group()
  parent.add(group)
  return (j: SkyView, w: Walker, t: number) => {
    group.visible = true
    const c = j.data.clouds
    for (const id of ids) {
      const h = havens[id]
      let scene = islands.get(id)
      const show = (j.cruising || visible(c, id)) && distance(w.position, h) < 255
      if (show && !scene) {
        scene = build(id)
        islands.set(id, scene)
        group.add(scene.root)
      }
      if (scene) {
        scene.root.visible = show
        if (show) scene.draw(j, t)
      }
      if (!paths[id].length) continue
      let guide = beacons.get(id)
      const active =
        !j.cruising && available(c, id) &&
        !visible(c, id) &&
        !hourHint(id, j.revisit.hour) &&
        (routeAt(j.data.target) === id || distance(w.position, next(c, id)) < 132)
      if (active && !guide) {
        guide = wayfinder(id)
        beacons.set(id, guide)
        group.add(guide.root)
      }
      if (guide) {
        guide.root.visible = active
        if (active) guide.draw(t, j, w)
      }
    }
  }
}
