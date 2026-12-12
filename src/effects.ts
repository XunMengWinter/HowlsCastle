import * as T from 'three'
import { v, cos, sin, random, tau, ground } from './math'
import type { Atmos } from './sky'
function paint(draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = el.height = 256
  const c = el.getContext('2d')!
  draw(c)
  const tex = new T.CanvasTexture(el)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
export function effects(scene: T.Scene, hull: T.Group, env: Atmos) {
  const rand = random(200)
  const glow = paint((c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    for (const [r, a] of [
      [0, 1],
      [0.09, 0.88],
      [0.23, 0.39],
      [0.51, 0.093],
      [1, 0],
    ])
      g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
  })
  const puff = paint((c) => {
    c.filter = 'blur(2px)'
    for (let i = 0; i < 54; i++) {
      const a = rand() * tau,
        r = rand() * 79,
        x = 128 + cos(a) * r,
        y = 128 + sin(a) * r,
        b = 17 + rand() * 27
      const g = c.createRadialGradient(x, y, b * 0.37, x, y, b)
      g.addColorStop(0, 'rgba(255,255,255,.49)')
      g.addColorStop(1, 'rgba(224,225,244,0)')
      c.fillStyle = g
      c.fillRect(x - b, y - b, b * 2, b * 2)
    }
  })
  const sprite = (map: T.Texture, group: T.Object3D, add = false) => {
    const m = new T.Sprite(
      new T.SpriteMaterial({
        map,
        depthWrite: false,
        transparent: true,
        blending: add ? T.AdditiveBlending : T.NormalBlending,
      }),
    )
    group.add(m)
    return m
  }
  const jets = [v(-3.88, 7.28, 1.28), v(-5.12, 6.03, 2.4), v(-3.4, 4.77, -5.56), v(-0.72, 6.41, -4.24)]
  const steam = Array.from({ length: 88 }, (_, i) => ({
    m: sprite(puff, scene),
    idx: i % 4,
    age: rand(),
    a: rand() * tau,
  }))
  const dust = Array.from({ length: 18 }, () => ({ m: sprite(puff, scene), age: 100, start: v(), angle: 0 }))
  let next = 0
  function land(p: T.Vector3) {
    for (let i = 0; i < 6; i++) {
      const d = dust[next++ % dust.length]
      d.start.copy(p)
      d.age = 0
      d.angle = (i * tau) / 6
    }
  }
  const lamps: T.Sprite[] = []
  const windows = new T.MeshBasicMaterial({ color: 0xffc353 })
  const glass = new T.PlaneGeometry(0.18, 0.31)
  // Project window centres from the six-view contact sheet onto the uneven facade.
  const place = (dir: T.Vector3, pts: number[][]) => {
    for (const [x, y] of pts) {
      const ray = new T.Raycaster(v(dir.z * x, y, -dir.x * x).addScaledVector(dir, 12), dir.clone().negate())
      const hit = ray.intersectObject(hull.children[0], true)[0]
      if (!hit) continue
      const pane = new T.Mesh(glass, windows)
      pane.position.copy(hit.point).addScaledVector(dir, 0.052)
      pane.quaternion.setFromUnitVectors(v(0, 0, 1), dir)
      const lamp = sprite(glow, hull, true)
      lamp.position.copy(pane.position).addScaledVector(dir, 0.11)
      lamp.scale.setScalar(1.57)
      lamp.material.color.setHex(0xff9428)
      hull.add(pane)
      lamps.push(lamp)
    }
  }
  hull.updateMatrixWorld()
  place(v(0, 0, 1), [
    [-3.84, 0.88],
    [-2.64, 0.88],
    [-1.28, 1.92],
    [-0.68, 1.92],
    [0.96, 3.84],
    [1.68, 3.84],
    [0.32, 2.4],
    [1.36, -0.36],
    [2.32, -0.32],
    [4.2, -2],
    [4.84, -2],
    [-2.4, -2.32],
    [-3.56, -2.64],
    [-5.76, -2.04],
    [1.04, 5.32],
    [-1.08, 4.96],
  ])
  place(v(0, 0, -1), [
    [-1.36, 4.44],
    [-0.4, 4.44],
    [0.36, 1.48],
    [1, 1.48],
    [1.64, 1.48],
    [-1.84, 1.96],
    [-2.84, 0.16],
    [1.96, 2.36],
    [-2.8, -6.04],
    [-4.04, -1.76],
    [-0.4, -1.72],
  ])
  place(v(1, 0, 0), [
    [-3.4, 3.93],
    [-2.8, 3.93],
    [-1.3, 3.05],
    [1.42, 3.45],
    [-0.66, 5.1],
    [0.18, 5.1],
    [1, 5.1],
    [-4.3, -0.41],
    [-2.56, -1.95],
    [-2.14, -1.95],
    [2.08, -1.88],
    [2.81, -6.12],
    [3.92, 2.12],
  ])
  place(v(-1, 0, 0), [
    [-3.2, 4.06],
    [-2.7, 4.06],
    [-2.64, 1.79],
    [-4.89, -0.26],
    [-4.24, -0.26],
    [3.69, 3.9],
    [4.53, 3.87],
    [4.8, -2.5],
    [5.47, -2.5],
  ])
  const banner = new T.PlaneGeometry(3, 0.6, 18, 4)
  const flag = new T.Mesh(
    banner,
    new T.MeshStandardMaterial({ color: 0xe03b23, side: T.DoubleSide, roughness: 0.87 }),
  )
  flag.position.set(-1.34, 8.12, 0.45)
  hull.add(flag)
  const pole = new T.Mesh(
    new T.CylinderGeometry(0.038, 0.054, 4.2),
    new T.MeshStandardMaterial({ color: 0xa86827 }),
  )
  pole.position.set(-1.34, 6.43, 0.45)
  hull.add(pole)
  const ball = new T.Mesh(new T.SphereGeometry(0.11), new T.MeshStandardMaterial({ color: 0xffbf4a }))
  ball.position.copy(pole.position)
  ball.position.y += 2.1
  hull.add(ball)
  const motes = new T.BufferGeometry(),
    seeds = Array.from({ length: 350 }, () => [rand(), rand(), rand()])
  motes.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(seeds.length * 3), 3))
  const fire = new T.Points(
    motes,
    new T.PointsMaterial({
      map: glow,
      color: 0xffec90,
      size: 0.34,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  fire.frustumCulled = false
  scene.add(fire)
  const rainGeo = new T.BufferGeometry()
  rainGeo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(6 * 2500), 3))
  const rain = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({ transparent: true, depthWrite: false, color: 0xdaebff }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  const birds = Array.from({ length: 16 }, () => {
    const geom = new T.BufferGeometry()
    geom.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [-1, 0, 0.35, -0.4, 0.08, 0, 0, 0, 0.21, 0, 0, -0.09, 0.4, 0.08, 0, 1, 0, 0.35],
        3,
      ),
    )
    geom.setIndex([0, 1, 2, 1, 2, 3, 3, 2, 4, 4, 2, 5])
    const m = new T.Mesh(geom, new T.MeshBasicMaterial({ color: 0x213744, side: T.DoubleSide }))
    m.scale.setScalar(0.36 + rand() * 0.34)
    scene.add(m)
    return { m, x: rand() * 19, y: rand() * 5, z: rand() * 12 }
  })
  return {
    land,
    update(dt: number, t: number, cam: T.Camera) {
      const { night, sunset } = env
      const dark = night + sunset * 0.67
      windows.visible = dark > 0.12
      windows.color.setRGB(1, 0.57, 0.083).multiplyScalar(Math.min(2, dark * 3))
      lamps.forEach((lamp, i) => (lamp.material.opacity = dark * (0.84 + 0.16 * sin(t * 3 + i))))
      const fp = banner.attributes.position
      for (let i = 0; i < fp.count; i++) {
        const u = (i % 19) / 18,
          w = Math.floor(i / 19) / 4
        fp.setXYZ(
          i,
          -3 * u,
          0.67 * (0.5 - w) * (1 - u * 0.85) + 0.18 * u * sin(u * 6 - t * 5),
          0.33 * u * sin(u * 9 - t * 6),
        )
      }
      fp.needsUpdate = true
      banner.computeVertexNormals()
      for (const s of steam) {
        const { m, idx, a } = s
        s.age = (s.age + dt * (idx % 2 ? 0.23 : 0.19)) % 1
        const q = s.age
        m.position.copy(jets[idx]).applyMatrix4(hull.matrixWorld)
        m.position.x -= q * (10 + cos(a)) * (idx % 2 ? 0.77 : 1)
        m.position.y += q * (6 + sin(a)) + Math.sin(q * 3) * 1.2
        m.position.z += q * (cos(a + t * 0.4) * 1.45 + 0.3)
        m.scale.setScalar(0.92 + q * 6.2)
        m.material.rotation = a + t * 0.21
        m.material.color.setHex(idx % 2 ? 0xfff9e9 : 0xb8afad).multiplyScalar(1 - 0.76 * night)
        m.material.opacity = (1 - q) ** 1.47 * 0.74
      }
      for (const d of dust) {
        d.age += dt
        d.m.visible = d.age < 1
        if (!d.m.visible) continue
        const r = 0.4 + d.age * 1.47
        d.m.position.copy(d.start).add(v(r * cos(d.angle), d.age * 0.68, r * sin(d.angle)))
        d.m.scale.setScalar(r * 1.25)
        d.m.material.color.setHex(0xf0db9f).multiplyScalar(1 - night * 0.72)
        d.m.material.opacity = 0.44 * (1 - d.age)
      }
      const pos = motes.attributes.position
      const p = cam.position
      seeds.forEach(([x, y, z], i) => {
        const loop = (s: number) => s - 44 * Math.floor(s / 44 + 0.5)
        pos.setXYZ(
          i,
          p.x + loop(x * 44 - t * 0.92 - p.x),
          ground(p.x, p.z) + y * 12 + sin(t + x * 33),
          p.z + loop(z * 44 - p.z + sin(t * 0.7 + i)),
        )
      })
      pos.needsUpdate = true
      fire.material.size = 0.17 + dark * 0.45
      fire.material.opacity = 0.72 + dark * 0.27
      rain.visible = env.rain > 0.005
      if (rain.visible) {
        rain.material.opacity = 0.31 * env.rain
        const a = rainGeo.attributes.position
        for (let i = 0; i < a.count; i += 2) {
          const x = p.x + ((i * 3.67 + t * 3) % 40) - 20,
            y = p.y + 15 - ((i * 1.379 + t * 22) % 30),
            z = p.z + ((i * 2.345) % 40) - 20
          a.setXYZ(i, x, y, z)
          a.setXYZ(i + 1, x - 0.09, y + 0.62, z)
        }
        a.needsUpdate = true
      }
      birds.forEach(({ m, x, y, z }, i) => {
        const a = 0.06 * t - 0.46 + i * 0.017
        m.position.set(
          hull.position.x + 62 * sin(a) + x,
          18 + y + sin(a * 4 + y),
          hull.position.z - 62 * cos(a) + z,
        )
        m.rotation.y = -a - Math.PI / 2
        const wings = m.geometry.attributes.position
        wings.setY(0, 0.38 * sin(t * 4 + i))
        wings.setY(5, 0.38 * sin(t * 4 + i))
        wings.needsUpdate = true
      })
    },
  }
}
