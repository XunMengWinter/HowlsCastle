import * as T from 'three'
import { v, cos, sin, random, tau, ground } from './math'
import { mount } from './chassis'
import type { Flight } from './flight'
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
function snowfall(scene: T.Scene) {
  const rand = random(417)
  const geo = new T.BufferGeometry()
  const seeds = Float32Array.from({ length: 16000 * 3 }, () => rand())
  geo.setAttribute('position', new T.BufferAttribute(seeds, 3))
  const uniforms = { clock: { value: 0 }, strength: { value: 0 }, height: { value: 0 } }
  const flakes = new T.Points(geo, new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float clock, strength, height;
      varying float alpha;
      void main() {
        // Keep two scales of snow stationary in world space as the camera moves.
        float radius = gl_VertexID < 2400 ? 10. : 32.;
        float size = fract(position.x * 47.3 + position.y * 21.7);
        float phase = position.z * 31. + clock * (.8 + size);
        vec3 drift = vec3(-.56 * clock + .32 * sin(phase),
                          -clock * (.77 + .94 * size),
                          .14 * clock + .31 * cos(phase * .77));
        vec3 delta = mod(position * (2. * radius) + drift - cameraPosition, 2. * radius) - radius;
        float dist = length(delta);
        alpha = strength * smoothstep(.65, 2.8, dist) * (1. - smoothstep(.67, 1., dist / radius));
        alpha *= .56 + .41 * size;
        vec3 eye = mat3(viewMatrix) * delta;
        gl_Position = projectionMatrix * vec4(eye, 1.);
        float diameter = (.025 + .078 * size) * (radius < 15. ? .46 : 1.);
        gl_PointSize = clamp(.5 * height * projectionMatrix[1][1] * diameter / max(1., -eye.z), 1.6, height * .016);
      }`,
    fragmentShader: `
      varying float alpha;
      void main() {
        float edge = 1. - smoothstep(.12, .5, length(gl_PointCoord - .5));
        gl_FragColor = vec4(.96, .985, 1., alpha * edge);
      }`,
  }))
  flakes.frustumCulled = false
  flakes.renderOrder = 1
  flakes.onBeforeRender = (renderer) => { uniforms.height.value = renderer.domElement.height }
  scene.add(flakes)
  return (t: number, amount: number) => {
    flakes.visible = amount > 0.005
    uniforms.clock.value = t
    uniforms.strength.value = amount
  }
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
  const jets = [
    mount(-1.78, 7.97, -2.05),
    mount(-3.82, 6.87, 3.2),
    mount(-3.82, 6.87, -3.2),
    mount(-1.73, 7.77, 0.19),
  ]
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
  // Projected once on the high-detail mesh, avoiding dozens of full raycasts on load.
  const place = (dx: number, dz: number, pts: number[][]) => {
    const dir = v(dx, 0, dz)
    for (const [x, y, z] of pts) {
      const pane = new T.Mesh(glass, windows)
      pane.position.copy(mount(x, y, z)).addScaledVector(dir, 0.065)
      pane.quaternion.setFromUnitVectors(v(0, 0, 1), dir)
      const lamp = sprite(glow, hull, true)
      lamp.position.copy(pane.position).addScaledVector(dir, 0.11)
      lamp.scale.setScalar(1.57)
      lamp.material.color.setHex(0xff9428)
      hull.add(pane)
      lamps.push(lamp)
    }
  }
  place(0, 1, [
    [-0.38, 5.05, 2.399],
    [-1.24, 3.8, 2.363],
    [-0.17, 3.8, 2.588],
    [0.77, 3.8, 2.596],
    [1.74, 3.8, 2.352],
    [-0.3, 2.22, 3.862],
    [1.84, 1.69, 4.131],
    [2.78, 1.69, 4.115],
    [-1.12, -0.25, 4.365],
    [-0.36, -0.25, 4.472],
    [2.65, -0.73, 4.53],
    [3.28, -0.73, 3.756],
    [3.78, -0.73, 3.547],
  ])
  place(0, -1, [
    [0.4, 5.46, -1.445],
    [2.4, 3.79, -0.94],
    [1.8, 2.69, -2.693],
    [1.37, 2.69, -2.945],
    [-0.26, 1.64, -3.988],
    [-0.83, 1.64, -4.11],
    [1.37, -0.23, -3.888],
    [0.57, -0.23, -4.361],
    [2.63, 0.11, -2.855],
  ])
  place(1, 0, [
    [2.504, 5.08, 1.25],
    [2.595, 5.08, -0.3],
    [2.272, 3.82, -1],
    [1.531, 2.7, -2.87],
    [1.583, -0.24, -3.84],
    [0.46, -0.24, -4.42],
    [5.871, -1.64, 1.08],
    [5.84, -1.64, 0.31],
  ])
  place(-1, 0, [
    [-2.306, 3.78, -1.09],
    [-2.847, 3.78, -0.13],
    [-2.755, 3.78, 1],
    [-2.045, 3.78, 1.91],
    [-4.464, 1.09, -1.14],
    [-4.462, 1.09, 1.42],
  ])
  const banner = new T.PlaneGeometry(3, 0.6, 18, 4)
  const flag = new T.Mesh(
    banner,
    new T.MeshStandardMaterial({ color: 0xe03b23, side: T.DoubleSide, roughness: 0.87 }),
  )
  flag.position.copy(mount(-0.18, 8.81, -0.63))
  hull.add(flag)
  const pole = new T.Mesh(
    new T.CylinderGeometry(0.038, 0.054, 4.2),
    new T.MeshStandardMaterial({ color: 0xa86827 }),
  )
  pole.position.copy(flag.position)
  pole.position.y -= 1.68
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
  const snow = snowfall(scene)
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
  // Sparse, world-anchored banks pass between the hills and the flying castle.
  const banks = Array.from({ length: 32 }, () => {
    const m = sprite(puff, scene)
    const span = 28 + 46 * rand()
    m.scale.set(span, span * (0.18 + rand() * 0.18), 1)
    return { m, x: rand() * 240, y: 26 + rand() * 26, z: rand() * 240 }
  })
  function onHull(t: number, night = 0, sunset = 0) {
    const dark = night + sunset * 0.67
    windows.visible = dark > 0.12
    windows.color.setRGB(1, 0.57, 0.083).multiplyScalar(Math.min(2, dark * 3))
    lamps.forEach((lamp, i) => {
      lamp.visible = dark > 0.01
      lamp.material.opacity = dark * (0.84 + 0.16 * sin(t * 3 + i))
    })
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
    return dark
  }
  return {
    land, onHull,
    update(dt: number, t: number, cam: T.Camera, flight: Flight, beacon = false) {
      const { night, sunset } = env
      const dark = onHull(t, beacon ? 2 + .75 * sin(t * 6) : night, sunset)
      const plume = flight.spread * flight.power
      const trail = v(-flight.velocity, 0, 0).applyQuaternion(hull.quaternion)
      for (const s of steam) {
        const { m, idx, a } = s
        s.age = (s.age + dt * (idx % 2 ? 0.23 : 0.19) * (1 + plume)) % 1
        const q = s.age
        m.position.copy(jets[idx]).applyMatrix4(hull.matrixWorld)
        m.position.addScaledVector(trail, q * 1.45)
        m.position.x -= q * (10 + cos(a)) * (idx % 2 ? 0.77 : 1)
        m.position.y += q * (6 + sin(a)) + Math.sin(q * 3) * 1.2
        m.position.z += q * (cos(a + t * 0.4) * 1.45 + 0.3)
        m.scale.setScalar(0.92 + q * (6.2 + 3 * plume))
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
        d.m.material.color.setHex(d.start.z < -177 ? 0xe1f4ff : 0xf0db9f).multiplyScalar(1 - night * 0.72)
        d.m.material.opacity = 0.44 * (1 - d.age) * (1 - env.snow)
      }
      const pos = motes.attributes.position
      const p = cam.position
      const haze = T.MathUtils.smoothstep(flight.height, 12, 32)
      for (const { m, x, y, z } of banks) {
        m.visible = haze > 0
        if (!m.visible) continue
        const dx = T.MathUtils.euclideanModulo(x - t * 1.5 - p.x, 240) - 120
        const dz = T.MathUtils.euclideanModulo(z - p.z, 240) - 120
        m.position.set(p.x + dx, y, p.z + dz)
        const distance = m.position.distanceTo(p)
        m.material.opacity = 0.52 * haze * T.MathUtils.smoothstep(distance, 4, 42) *
          (1 - T.MathUtils.smoothstep(distance, 86, 120))
        m.material.color.setHex(0xfff8ef).multiplyScalar(1 - 0.76 * night - 0.15 * sunset)
      }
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
      fire.material.opacity = (0.72 + dark * 0.27) * (1 - env.snow)
      snow(t, env.snow)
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
          18 + y + sin(a * 4 + y) + Math.max(0, ground(hull.position.x, hull.position.z)),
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
