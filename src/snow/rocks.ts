import * as T from 'three'
import { cos, ground, noise, random, sin, tau, v } from '../math'
import { roadDistance } from '../world'
import { sightline } from '../planting'
import { bellTower, chalet, crags, iceRadius } from './terrain'

// Each buttress has its own ridged profile and leaning summit, inside the
// radius used by the walker. Snow collects on ledges and near the crown.
function buttress(x: number, z: number, r: number, h: number, seed: number) {
  const p: number[] = [],
    index: number[] = [],
    tints: number[] = []
  const base = ground(x, z),
    rand = random(872 + seed)
  const a0 = rand() * tau,
    u = 0.24 * cos(a0),
    w = 0.24 * sin(a0)
  function spine(cx: number, cz: number, size: number, altitude: number, angle: number, n: number, rows: number) {
    const first = p.length / 3
    const ridge = rand() * 23,
      lean = 0.19 + rand() * 0.21
    const dx = lean * cos(angle + 0.91),
      dz = lean * sin(angle + 0.91)
    const stretch = 0.55 + rand() * 0.23
    const ledgeAxis = 0.37 + rand() * 0.36
    for (let i = 0; i <= rows; i++) {
      const k = i / rows,
        ledge = k + 0.024 * sin(k * 23 + ridge) * sin(k * Math.PI)
      for (let j = 0; j < n; j++) {
        const a = (j * tau) / n,
          c = cos(a),
          s = sin(a)
        const fold = noise(3 * c + ridge + k * 0.92, 3 * s - k * 0.6)
        const slot = Math.abs(noise(c * 7 + ridge, s * 7 + k * 1.6) - 0.47)
        const cut = noise(c * 21 + ridge + k * 4, s * 19 - k * 2.3)
        const ridges = 0.52 + 0.29 * fold + 0.53 * slot + 0.14 * cut
        const scale = Math.min(1, ridges)
        const ax = scale * c * (1 - k) ** ledgeAxis + k * dx
        const az = scale * s * stretch * (1 - k) ** 0.95 + k * dz
        let px = cx + size * (ax * cos(angle) - az * sin(angle))
        let pz = cz + size * (ax * sin(angle) + az * cos(angle))
        const edge = Math.hypot(px, pz) / r
        const bound = edge < 0.71 ? 1 : edge / (0.71 + 0.29 * Math.tanh((edge - 0.71) / 0.29))
        px /= bound
        pz /= bound
        const summit = k * 0.14 * (1 - k) ** 0.34 * (fold - 0.42 + 1.5 * (slot - 0.16))
        const py = Math.min(
          altitude,
          (ledge + summit - 0.07 * (1 - k) ** 2) * altitude + 0.053 * h * (1 - k) * (cut - 0.5),
        )
        p.push(px, i ? py : Math.min(py, ground(x + px, z + pz) - base - 1.2), pz)
        const a1 = first + i * n + j,
          a2 = first + i * n + ((j + 1) % n)
        if (i !== rows) index.push(a1, a1 + n, a2, a2, a1 + n, a2 + n)
      }
    }
  }
  spine(u * r * 0.22, w * r * 0.22, r, h, a0, 46, 24)
  // Overlapping pinnacles form broken shoulders, all within the same proxy.
  for (let i = 0; i < 7; i++) {
    const a = a0 + (i * tau) / 7
    const span = r * (0.31 + 0.27 * rand())
    spine(cos(a) * span, sin(a) * span, r * (0.51 + 0.27 * rand()), h * (0.32 + 0.63 * rand()), a, 24, 13)
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  mesh.setIndex(index)
  mesh.computeVertexNormals()
  const normal = mesh.attributes.normal,
    pts = mesh.attributes.position
  for (let i = 0; i < pts.count; i++) {
    const px = pts.getX(i),
      py = pts.getY(i),
      pz = pts.getZ(i)
    const channel = noise(0.41 * px + 0.3 * py, 0.36 * pz + 0.28 * py + seed)
    const glint = noise(0.78 * px + 0.19 * pz, 1.08 * py + seed)
    // Slope, weathering and height feed a continuous rock/snow boundary.
    tints.push(normal.getY(i) * 0.77 + (py / h) * 0.42 + 0.31 * (channel - 0.5), glint, py / h)
  }
  mesh.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  return mesh
}

function mineral(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader =
    'varying vec3 fault;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfault=position;')
  shader.fragmentShader =
    `
    varying vec3 fault;
    float hashStone(vec2 p){
      vec3 q=fract(vec3(p.xyx)*.1031);
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float vein(vec2 p) {
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hashStone(i),hashStone(i+vec2(1,0)),f.x),
        mix(hashStone(i+vec2(0,1)),hashStone(i+vec2(1)),f.x),f.y);
    }
  ` +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    vec2 uv = fault.xz + fault.y*vec2(.19,-.33);
    float textureA=vein(uv*1.8)+.53*vein(uv*4.6)+.24*vein(uv*11.);
    float streak=vein(vec2(fault.x*.29+fault.z*.16,fault.y*1.52+fault.z*.36));
    float slab=smoothstep(.45,.58,.63*textureA+.43*streak);
    vec3 grey=mix(vec3(.062,.091,.128),vec3(.24,.273,.296),slab)*(.53+.62*vColor.g);
    vec3 ice=mix(vec3(.48,.67,.84),vec3(1.,.97,.86),.65*vColor.g+.19*textureA);
    float ledge=vColor.r+.32*(textureA-.88)+.15*(streak-.53);
    float cover=max(smoothstep(.48,.56,ledge), smoothstep(.77,.89,vColor.b+.092*textureA));
    cover=max(cover,1.-smoothstep(.0,.16,vColor.b+.052*(textureA-.88)));
    diffuseColor.rgb=mix(grey,ice,cover);
  `,
    )
}

function conifer(seed: number, distant = false) {
  const pos: number[] = [],
    rgb: number[] = []
  const rand = random(seed)
  const white = new T.Color(0xf5faff),
    blue = new T.Color(0xaac9df)
  const needle = new T.Color(0x1b494b),
    light = new T.Color(0x477677),
    trunk = new T.Color(0x594536)
  function tri(a: T.Vector3, b: T.Vector3, c: T.Vector3, col: T.Color) {
    pos.push(...a.toArray(), ...b.toArray(), ...c.toArray())
    rgb.push(...col.toArray(), ...col.toArray(), ...col.toArray())
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6,
      b = ((i + 1) * tau) / 6
    tri(v(cos(a) * 0.074, -0.09, sin(a) * 0.074), v(0, 0.6, 0), v(cos(b) * 0.074, -0.09, sin(b) * 0.074), trunk)
  }
  const tilt = (rand() - 0.5) * 0.31
  // Drooping fans in staggered whorls. Uneven clumps of snow sit on top of
  // individual boughs so a whole forest doesn't read as horizontal stripes.
  for (let row = distant ? 1 : 0; row < 8; row += distant ? 2 : 1) {
    const k = 1 - row * 0.101,
      y = 0.14 + 0.11 * row
    const count = distant ? 6 : row > 5 ? 7 : 10
    const peak = v(tilt * y, Math.min(1.086, y + 0.13 + 0.15 * k), 0)
    for (let i = 0; i < count; i++) {
      const a = ((i + rand() * 0.4) * tau) / count + row * 2.4
      const span = (0.84 * tau) / count
      const dist = k * (0.62 + 0.61 * rand())
      const low = y + 0.064 * rand() - 0.052 * k
      const point = (d: number, dy: number, r: number) =>
        v(tilt * y + dist * r * cos(a + d), low + dy, dist * r * sin(a + d))
      const tip = point(0, 0, 1),
        left = point(-span, 0.045, 0.53),
        right = point(span, 0.039, 0.57)
      const crest = point(0, 0.094, 0.61)
      const green = needle.clone().lerp(light, 0.19 + 0.54 * rand())
      tri(left, peak, tip, green)
      tri(tip, peak, right, green)
      tri(left, peak, right, needle)
      if (rand() > 0.23 || row > 5) {
        const snow = blue.clone().lerp(white, rand())
        const edge = point(0, 0.025 + rand() * 0.022, 0.96)
        const l = point(-span * 0.81, 0.073, 0.54),
          r = point(span * 0.85, 0.062, 0.61)
        tri(l, crest, edge, snow)
        tri(edge, crest, r, snow)
        tri(l, peak, crest, snow)
        tri(crest, peak, r, snow)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  return geo
}

export function highCountry(root: T.Group, anchor: { value: T.Vector3 }) {
  const rand = random(715472)
  const rock = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  rock.onBeforeCompile = mineral
  for (const [i, [x, z, r, h]] of crags.entries()) {
    const mesh = new T.Mesh(buttress(x, z, r, h, i), rock)
    mesh.position.set(x, ground(x, z), z)
    mesh.name = 'SnowCrag'
    mesh.receiveShadow = mesh.castShadow = true
    root.add(mesh)
  }
  const trees = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  trees.onBeforeCompile = (s) => sightline(s, anchor)
  const fir = [conifer(258), conifer(953)]
  const distant = conifer(953, true)
  const cells: Array<(cam: T.Vector3, print: boolean) => void> = []
  const shape = new T.Object3D()
  const rocks = new T.DodecahedronGeometry(1, 0)
  const stones = new T.MeshLambertMaterial({ flatShading: true })
  // Modest cells keep the far slopes out of the draw list.
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 4; col++) {
      const ix = col * 92 - 124,
        iz = -145 - row * 84
      const wood = new T.InstancedMesh(fir[(col + row) % 2], trees, 150)
      const rubble = new T.InstancedMesh(rocks, stones, 140)
      let f = 0,
        s = 0
      for (let j = 0; j < 260; j++) {
        const x = ix + rand() * 92,
          z = iz - rand() * 84
        const g = ground(x, z),
          trail = roadDistance(x, z)
        if (
          iceRadius(x, z) < 1.05 ||
          trail < 5 ||
          Math.hypot(x - chalet.x, z - chalet.z) < 13 ||
          Math.hypot(x - bellTower.x, z - bellTower.z) < 10 ||
          crags.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r * 0.76)
        )
          continue
        const density = noise(x * 0.037, z * 0.037) + 0.32 * noise(x * 0.12, z * 0.12)
        const yard = x > -27 && x < 4 && z > -208 && z < -137
        if (!yard && f < 150 && trail > 13 && g < 39 && density > 0.65 + g * 0.004) {
          const height = 3.1 + rand() * 9,
            r = height * (0.18 + 0.078 * rand())
          shape.position.set(x, g - 0.33, z)
          shape.rotation.set(0.04 * (rand() - 0.5), rand() * tau, 0.11 * (rand() - 0.5))
          shape.scale.set(r, height, r)
          shape.updateMatrix()
          wood.setMatrixAt(f++, shape.matrix)
        } else if (s < 140 && rand() < 0.65) {
          const r = 0.11 + rand() ** 4 * Math.min(trail / 7, 2.1)
          shape.position.set(x, g - r * 0.18, z)
          shape.rotation.set(0.22 * rand(), rand() * tau, 0.14 * rand())
          shape.scale.set(r * 1.25, r * 0.73, r)
          shape.updateMatrix()
          rubble.setMatrixAt(s, shape.matrix)
          rubble.setColorAt(s++, new T.Color(rand() < 0.43 ? 0xe1eff7 : rand() < 0.42 ? 0x58718a : 0x8795a3))
        }
      }
      wood.count = f
      rubble.count = s
      if (f) {
        wood.castShadow = wood.receiveShadow = true
        root.add(wood)
      }
      if (s) root.add(rubble)
      const detail = wood.geometry
      cells.push((cam, print) => {
        const dist = (cam.x-ix-46)**2 + (cam.z-iz+42)**2
        wood.visible = dist < 364**2
        wood.geometry = print || dist < 157**2 ? detail : distant
        rubble.visible = print || dist < 226**2
      })
    }
  return (camera: T.Vector3, print: boolean) => {
    for (const update of cells) update(camera, print)
  }
}
