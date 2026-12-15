import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lake } from './lake'
import type { Atmos } from './sky'
import type { Buildings } from './buildings'
import { bridgeSize, lampX, lampZ } from './village'
import { ground, random, sin, cos, tau, v } from './math'
import { boxes, distance, field, roadDistance, shore, sites, waterY, woodland } from './world'

// Crossed blades with golden seed heads. Each tuft shares one small vertex buffer.
function stalks() {
  const points: number[] = [], colors: number[] = []
  const vertex = (x: number, y: number, z: number, l: number) => {
    points.push(x, y, z)
    colors.push(l, l, l * 0.78)
  }
  for (let i = 0; i < 5; i++) {
    const a = i * tau / 5, x = cos(a) * 0.34, z = sin(a) * 0.34
    const y = 0.27 + 0.034 * i
    vertex(x * 0.5 + z * 0.28, -0.55, z * 0.5 - x * 0.28, 0.38)
    vertex(x * 0.5 - z * 0.28, -0.55, z * 0.5 + x * 0.28, 0.38)
    vertex(x, y, z, 1)
    vertex(x + z * 0.21, y - 0.12, z - x * 0.21, 0.9)
    vertex(x - z * 0.21, y - 0.12, z + x * 0.21, 0.9)
    vertex(x * 1.32, y + 0.21, z * 1.32, 1.6)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geo
}

// Static repeated details are grouped by shape, with one matrix and colour per instance.
function workshop(parent: T.Group, clock: { value: number }, anchor: { value: T.Vector3 }) {
  const shapes = {
    stalk: stalks(),
    fir: new T.ConeGeometry(1, 1, 8),
    trunk: new T.CylinderGeometry(0.78, 1, 1, 7),
    box: new T.BoxGeometry(),
    stone: new T.DodecahedronGeometry(1),
    cone: new T.ConeGeometry(1, 1, 8),
    post: new T.CylinderGeometry(0.78, 1, 1, 9),
    lamp: new T.IcosahedronGeometry(1),
  }
  type Shape = keyof typeof shapes
  const parts = new Map<Shape, { matrix: T.Matrix4, color: T.Color }[]>()
  const dummy = new T.Object3D()
  function add(shape: Shape, color: number, x: number, y: number, z: number,
    w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.updateMatrix()
    if (!parts.has(shape)) parts.set(shape, [])
    parts.get(shape)!.push({ matrix: dummy.matrix.clone(), color: new T.Color(color) })
  }
  function finish() {
    const diffuse = new T.MeshLambertMaterial()
    const grass = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
    grass.onBeforeCompile = (s) => {
      s.uniforms.clock = clock
      s.vertexShader = 'uniform float clock;\n' + s.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed=position;
        vec2 p=instanceMatrix[3].xz;
        transformed.x+=(.119*sin(p.x*.43+p.y*.25+clock*2.)+.06*sin(p.y+clock*3.))*(position.y+.5);
      `)
    }
    const fir = new T.MeshLambertMaterial()
    fir.onBeforeCompile = (s) => {
      s.uniforms.anchor = anchor
      s.vertexShader = 'uniform vec3 anchor;\n' + s.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed=position;
        vec3 p=instanceMatrix[3].xyz;
        vec3 dir=anchor-cameraPosition;
        float u=clamp(dot(p-cameraPosition,dir)/max(.01,dot(dir,dir)),0.,1.);
        float gap=distance(p,cameraPosition+dir*u);
        transformed.y-=1.8*(1.-smoothstep(10.,21.,gap));
      `)
    }
    for (const [key, items] of parts) {
      const material = key === 'lamp' ? new T.MeshBasicMaterial() : key === 'stalk' ? grass :
        key === 'fir' || key === 'trunk' ? fir : diffuse
      const batch = new T.InstancedMesh(shapes[key], material, items.length)
      items.forEach(({ matrix, color }, i) => {
        batch.setMatrixAt(i, matrix)
        batch.setColorAt(i, color)
      })
      batch.receiveShadow = true
      parent.add(batch)
    }
    parts.clear()
  }
  return { add, finish }
}
type Add = ReturnType<typeof workshop>['add']
const wood = 0x613928, cream = 0xffe7be, dark = 0x373039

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
  const lens = new T.MeshBasicMaterial()
  const glow = new T.SpriteMaterial({ map: halo, color: 0xffb240, depthWrite: false, blending: T.AdditiveBlending })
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
  return (night: number, rain: number) => {
    stone.color.setScalar(1 - 0.51 * rain)
    lens.color.setRGB(0.78 + night, 0.49 + 0.32 * night, 0.18)
    glow.opacity = night * 0.58
  }
}

function moorings(root: T.Group, buildings: Buildings) {
  const { x, z } = sites.dock
  const house = buildings.boathouse()
  house.position.set(x, ground(x,z)+.44,z+6)
  house.scale.setScalar(9)
  house.castShadow = house.receiveShadow = true
  root.add(house)

  const timber = new T.MeshLambertMaterial({color: wood})
  const linen = new T.MeshLambertMaterial({color: cream, side: T.DoubleSide})
  const boats = [-1,1].map(sign => {
    const boat = new T.Group()
    const hull = new T.SphereGeometry(1,20,10,0,tau,Math.PI/2,Math.PI/2)
    const planks = new T.MeshLambertMaterial({color: sign<0 ? 0x954538 : 0xb37a42,side:T.DoubleSide})
    const shell = new T.Mesh(hull,planks)
    shell.scale.set(1.12,1,3.3)
    const mast = new T.Mesh(new T.CylinderGeometry(.06,.085,5.8,7),timber)
    mast.position.set(0,2.8,-.75)
    const fabric = new T.BufferGeometry()
    fabric.setAttribute('position', new T.Float32BufferAttribute([
      0,5.55,-.7, 0,.74,-.7, 0,.84,2.36, .39*sign,2.27,.29,
    ],3))
    fabric.setIndex([0,1,3,1,2,3,2,0,3])
    fabric.computeVertexNormals()
    const sail = new T.Mesh(fabric,linen)
    const deck = new T.Mesh(new T.CircleGeometry(1,20).rotateX(-Math.PI/2),timber)
    deck.scale.set(1.12,1,3.3)
    boat.add(shell,deck,mast,sail)
    boat.position.set(x+5*sign,waterY+.7,32)
    boat.rotation.y=sign*.23
    root.add(boat)
    return boat
  })
  return (t: number) => {
    boats.forEach((boat,i)=>{
      boat.position.y=waterY+.68+.046*sin(t*1.45+i*2)
      boat.rotation.z=.036*sin(t*.89+i*2)
      boat.rotation.x=.017*sin(t*1.13+i)
    })
  }
}

function shoreVillage(add: Add, rand: () => number) {
  const { x, z } = sites.dock
  const y = ground(x, z) + 0.25
  for (let i = 0; i < 36; i++) {
    add('box', i % 2 ? 0xa87348 : 0xbd8655, x, y, z + i * 0.8, i < 18 ? 16 : 5, 0.42, 0.76)
    if (i % 4 === 0) for (const sign of [-1, 1]) {
      add('post', wood, x + sign * (i < 18 ? 7.6 : 2.2), y - 0.67, z + i * 0.8, 0.26, 4, 0.26)
    }
  }

  // Pale outcrop and reed beds on the far shore.
  for (let i = 0; i < 48; i++) {
    const a = rand() * tau, r = rand() * 10
    const x = sites.cape.x - 5 + cos(a) * r, z = sites.cape.z + sin(a) * r
    const h = 1.4 + (10 - r) * (0.42 + rand() * 0.69)
    add('stone', i % 3 ? 0xfff8df : 0xc2cbd1, x, ground(x, z) - 0.4, z, 2.8, h, 2.6, rand() * 0.4, a)
  }
  for (let i = 0; i < 540; i++) {
    const x = 225 + rand() * 25, z = 72 + rand() * 16
    if (shore(x, z) > 4 && x < 244) continue
    const y = ground(x, z), h = 0.8 + rand() * 2.2
    add('cone', i % 2 ? 0x738539 : 0xb2ae50, x, y + h / 2, z, 0.13, h, 0.12, -0.13)
    if (i % 3 === 0) add('post', 0x884226, x + 0.14, y + h, z, 0.09, 0.55, 0.09)
  }
}

function cottage(add: Add, x: number, y: number, z: number, wall: number, roof: number, k: number) {
  const block = (c: number, dx: number, dy: number, dz: number, w: number, h: number, d: number, a = 0) =>
    add('box', c, x + dx * k, y + dy * k, z + dz * k, w * k, h * k, d * k, a)
  block(wall, 0, 2, 0, 10, 7, 9)
  block(wall, 0, 5.36, 0, 7.04, 7.04, 8.94, Math.PI / 4)
  for (const s of [-1, 1]) {
    block(roof, s * 2.9, 7.65, 0, 8.65, 0.68, 11, -s * Math.PI / 4)
    block(cream, s * 2.9, 7.62, -5.52, 8.65, 0.45, 0.22, -s * Math.PI / 4)
    block(cream, s * 4.81, 2.53, -4.53, 0.38, 5.25, 0.33)
    block(wood, 0, 2.15, s * 4.53, 3.88, 4.45, 0.23)
    block(cream, 0, 2.15, s * 4.68, 0.24, 5.7, 0.19, 0.72)
    block(cream, 0, 2.15, s * 4.68, 0.24, 5.7, 0.19, -0.72)
    for (const dx of [-3.36, 3.36]) {
      block(dark, dx, 3, s * 4.54, 1.72, 2.11, 0.21)
      block(0xffc574, dx, 3, s * 4.59, 1.36, 1.78, 0.2)
    }
  }
  block(cream, 0, 5.05, -4.6, 10, 0.28, 0.22)
  block(dark, 0, 7.18, -4.54, 2.14, 2.14, 0.22)
  block(cream, 0, 10.88, 0, 0.68, 0.52, 11.4)
}

function forest(add: Add, rand: () => number) {
  for (let i = 0; i < 1050; i++) {
    const x = 98 + rand() * 185, z = 114 + rand() * 136
    if (woodland(x, z) > 1 || roadDistance(x, z) < 12 ||
        distance({ x, z }, sites.oak) < 24 || distance({ x, z }, boxes.forest) < 17) continue
    const y = ground(x, z), h = 9 + rand() * 14
    add('trunk', wood, x, y + 2, z, 0.52, 7, 0.52)
    for (let j = 0; j < 3; j++) {
      const r = h * (0.26 - j * 0.046)
      add('fir', [0x103f3a, 0x175544, 0x28725a][j], x, y + (0.35 + 0.21 * j) * h, z, r, h * 0.51, r)
    }
  }
  const { x, z } = sites.oak
  const y = ground(x, z)
  add('post', 0x533628, x, y + 9, z, 4.2, 24, 4.2)
  for (let i = 0; i < 15; i++) {
    const a = i / 15 * tau
    const dx = cos(a), dz = sin(a)
    add('stone', 0x67402d, x + 3 * dx, y + 1, z + 3 * dz, 6.4, 1.68, 1.3, -0.45, -a)
    add('post', wood, x + 4 * dx, y + 15 + i % 5, z + 4 * dz, 1.65, 14, 1.6, -0.86, -a)
    const r = 8 + rand() * 6
    for (let j = 0; j < 4; j++) {
      add('stone', [0x225942, 0x39784d, 0x639844, 0x90ae43][j],
        x + r * dx * (1 - j * 0.27), y + 20 + j * 3.8 + rand() * 4, z + r * dz * (1 - j * 0.27),
        6 + rand() * 4, 5, 7, 0.22, a)
    }
    add('lamp', 0xffe276, x + 9 * dx, y + 9 + rand() * 6, z + 9 * dz, 0.38, 0.74, 0.38)
  }
  for (let i = 0; i < 96; i++) {
    const a = i / 95
    const x = 245 - 105 * a + 5 * sin(a * 18)
    const z = 102 + a * 98 + 11 * sin(a * 3.1) + rand() * 5
    const h = 0.62 + rand() * 1.27, y = ground(x, z)
    add('post', cream, x, y + h / 2, z, 0.22, h, 0.22)
    add('lamp', i % 3 ? 0x79fff4 : 0xffb8a3, x, y + h, z, h * 0.64, h * 0.4, h * 0.64)
  }
  for (const s of [-1, 1]) {
    const x = sites.gate.x, z = sites.gate.z + s * 10, y = ground(x, z)
    add('post', wood, x, y + 6, z, 1.6, 15, 1.6)
    add('post', wood, x, y + 15, z - s * 5, 1.22, 14, 1.22, 0, 0, -s * 0.96)
    for (let j = 0; j < 7; j++) add('stone', 0x467646, x + rand() * 3, y + 16 + rand() * 3, z - s * j, 4, 3, 3)
  }
}

function harvest(add: Add, rand: () => number) {
  const { x, z } = sites.barn, y = ground(x, z)
  cottage(add, x, y, z, 0xc03f2b, 0x963123, 1.67)
  add('post', 0xb8a890, x + 15, y + 6, z, 4, 16, 4)
  add('cone', 0xa73524, x + 15, y + 16, z, 4.4, 4, 4.4)
  for (let i = 0; i < 18000; i++) {
    const x = -52 + 155 * rand(), z = 103 + 131 * rand()
    if (!field(x, z) || roadDistance(x, z) < 3) continue
    const h = 1.15 + 0.7 * rand(), y = ground(x, z)
    const bent = Math.abs(z - 168 - (x - 18) * 0.28) < 2.5 && x > 16 && x < 42
    add('stalk', bent ? 0xffec96 : i % 2 ? 0xffcd56 : 0xe99e33,
      x, y + (bent ? 0.22 : h / 2), z, 1.15, h, 1.15, bent ? 1.31 : 0.12, bent ? -0.3 : rand() * tau)
  }
  for (let i = 0; i < 31; i++) {
    const x = rand() * 133 - 42, z = 111 + rand() * 110
    if (roadDistance(x, z) < 8 || distance({ x, z }, boxes.wheat) < 9) continue
    add('post', 0xe2a551, x, ground(x, z) + 1.3, z, 1.7, 3.8, 1.7, Math.PI / 2)
  }
  const a = sites.scarecrow.x, b = sites.scarecrow.z, h = ground(a, b)
  add('post', wood, a, h + 4.2, b, 0.36, 10, 0.36)
  add('box', wood, a, h + 6, b, 9, 0.35, 0.42)
  add('cone', 0x427081, a, h + 5.35, b, 1.95, 4.7, 1.65)
  add('stone', 0xffd089, a, h + 8, b, 1.55, 1.55, 1.55)
  for (const s of [-1, 1]) {
    add('stone', dark, a + s * 0.56, h + 8, b + 1.35, 0.18, 0.27, 0.22)
    add('post', 0x427081, a + s * 2.24, h + 6, b, 0.82, 3, 0.82, Math.PI / 2)
  }
  add('post', 0xbe402e, a, h + 6.8, b, 1.42, 0.61, 1.4)
  add('post', 0xd79029, a, h + 9.1, b, 2.5, 0.26, 2.5)
  add('cone', 0xd79029, a, h + 10.2, b, 1.56, 2.4, 1.56)
}

export function regionsScene(scene: T.Scene, buildings: Buildings, env: Atmos) {
  const root = new T.Group(), rand = random(789)
  scene.add(root)
  const clock = { value: 0 }
  const updateWater = lake(root, env)
  const updateBoats = moorings(root, buildings)
  const anchor = { value: v() }
  const { add, finish } = workshop(root, clock, anchor)
  shoreVillage(add, rand)
  forest(add, rand)
  harvest(add, rand)
  finish()
  const dots = new T.BufferGeometry()
  const lights = Array.from({ length: 175 }, () => v(120 + rand() * 34, 2 + rand() * 14, 182 + rand() * 22))
  const positions = new T.Float32BufferAttribute(new Float32Array(lights.length * 3), 3)
  dots.setAttribute('position', positions)
  const fireflies = new T.Points(dots, new T.PointsMaterial({ color: 0xfff287, size: 0.36 }))
  root.add(fireflies)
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
  const mist = Array.from({ length: 24 }, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, opacity: 0.24 }))
    sprite.scale.set(65, 8, 1)
    sprite.position.set(120 + rand() * 140, 5 + rand() * 10, 120 + rand() * 100)
    root.add(sprite)
    return sprite
  })
  return (active: boolean, t: number, night: number, rain: number, p: T.Vector3, camera: T.Camera) => {
    root.visible = active
    if (!active) return
    updateBridge(night, rain)
    anchor.value.copy(p)
    anchor.value.y += 9
    clock.value = t
    updateWater(t, camera)
    updateBoats(t)
    lights.forEach((p, i) => positions.setXYZ(i, p.x + sin(i + t), p.y + cos(i + t * 1.4), p.z + sin(t * 0.7 + i)))
    positions.needsUpdate = true
    mist.forEach((m, i) => {
      m.position.y = 7 + i % 6 + 1.6 * sin(i + t * 0.24)
      m.material.opacity = 0.24 - 0.15 * night
    })
  }
}
