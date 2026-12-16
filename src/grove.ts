import * as T from 'three'
import { gate, gatePosts, oak } from './landmarks'
import { boxes, distance, roadDistance, woodland } from './world'
import { cards } from './revisit'
import { cos, ground, random, sin, tau, v } from './math'
import type { Add } from './planting'

// Tapered, fluted sections follow each root and fork. All branches share a
// single mesh, and only the leaves above them can fade in the camera path.
function oldOak(parent: T.Group, add: Add, rand: () => number) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const { x, z } = oak, y = ground(x, z)
  const bark = new T.Color(0x794630), moss = new T.Color(0x859c3e)
  function limb(points: T.Vector3[], radii: number[], sides: number, seed: number, root = false) {
    const path = new T.CatmullRomCurve3(points)
    const steps = (points.length - 1) * 3
    const frames = path.computeFrenetFrames(steps, false)
    const start = positions.length / 3
    const c = new T.Color()
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, mid = path.getPointAt(u)
      const j = Math.min(radii.length - 2, Math.floor(u * (radii.length - 1)))
      const radius = T.MathUtils.lerp(radii[j], radii[j + 1], u * (radii.length - 1) - j)
      for (let k = 0; k < sides; k++) {
        const a = k * tau / sides + .17 * sin(u * 4 + seed) + .23 * u
        const ridge = .7 * sin(5 * a + u * 4) + .3 * cos(13 * a + seed + u * 3)
        const dir = v().addScaledVector(frames.normals[i], cos(a)).addScaledVector(frames.binormals[i], sin(a))
        const p = mid.clone().addScaledVector(dir, radius * (1 + .116 * ridge))
        positions.push(p.x, p.y, p.z)
        const growth = root ? dir.y * .95 + .14 * ridge : Math.max(0, 1 - p.y * .28) * (.44 + .31 * ridge)
        c.copy(bark).lerp(moss, T.MathUtils.smoothstep(growth, .14, .74))
          .multiplyScalar(.86 + .28 * ridge + .11 * sin(a * 25) + .16 * dir.y)
        colors.push(c.r, c.g, c.b)
        if (i === steps) continue
        const left = start + i * sides + k, right = start + i * sides + (k + 1) % sides
        indices.push(left, right, left + sides, right, right + sides, left + sides)
      }
    }
  }
  limb([v(0, -2, 0), v(.1, 1), v(-.53, 7, .12), v(.4, 13, -.22), v(-.8, 18, .7),
    v(1, 23), v(1.6, 29)], [5.1, 4.5, 3.58, 3.23, 2.82, 1.69, .41], 38, 1)
  for (let i = 0; i < 12; i++) {
    const a = (i + rand() * .51) / 12 * tau
    const at = (r: number, h: number, twist = 0) => v(r * cos(a + twist), h, r * sin(a + twist))
    const run = 7.4 + rand() * 2.2
    const foot = at(run, 0, .06)
    foot.y = ground(x + foot.x, z + foot.z) - .28 - y
    limb([at(2, 4.6), at(3.3, 2.1), at(4.4, .98, -.1), at(6.4, .28), foot],
      [1.42, 1.66, 1.1, .71, .075], 11, i * .37, true)
    const level = 17.6 + i % 4 * 1.34
    const end = 11 + rand() * 4
    limb([at(.4, level - 6), at(2.65, level - 2), at(4.16, level, .13),
      at(7.4, level + 2, .05), at(end, level + 6.3)], [1.82, 1.42, 1.05, .77, .32], 10, i)
    limb([at(6, level + 1.1, .11), at(8.4, level + 4, .28), at(11, level + 7, .42)],
      [.78, .5, .14], 8, i)
    for (let j = 0; j < 5; j++) {
      const pos = at(end * (1 - .18 * j), level + 6 + j * 2.2, rand() * .39)
      const width = 5.1 + rand() * 3.2
      add('crown', [0x226351, 0x377c50, 0x549545, 0x82a53a, 0xa9b945][j],
        x + pos.x, y + pos.y, z + pos.z, width, 3.4 + rand() * 2, width * .86, .1 * cos(i), a)
    }
    const p = at(8.2, level + 3, .084)
    const drop = 4 + rand() * 4
    add('post', 0x5b482d, x + p.x, y + p.y - drop / 2, z + p.z, .046, drop, .046)
    add('lamp', 0xffdf7c, x + p.x, y + p.y - drop, z + p.z, .32, .65, .32)
    add('cone', 0x754636, x + p.x, y + p.y - drop + .52, z + p.z, .47, .36, .47)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  material.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 grainPos;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngrainPos=position;')
    s.fragmentShader = 'varying vec3 grainPos;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float a=atan(grainPos.x,grainPos.z);
      float line=82.*a+.8*grainPos.y+2.*sin(13.*a+.74*grainPos.y);
      diffuseColor.rgb*=.96+.09*sin(line)+.06*sin(3.*line)+.055*sin(grainPos.y*5.+a*19.);
    `)
  }
  const mesh = new T.Mesh(geo, material)
  mesh.name = 'OldOak'
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
}

// A winding string of mushrooms from the gateway to the south clearing.
export const gladePath = new T.CatmullRomCurve3([
  v(gate.x - 9, 0, gate.z), v(152, 0, 190), v(170, 0, 186),
  v(185, 0, 182), v(200, 0, 186), v(cards.forest.x, 0, cards.forest.z),
])

export function forest(root: T.Group, add: Add) {
  const rand = random(599)
  const timber = 0x644129
  oldOak(root, add, rand)
  for (let i = 0; i < 1060; i++) {
    const x = 98 + rand() * 185, z = 114 + rand() * 136
    if (woodland(x, z) > 1 || roadDistance(x, z) < 12 || distance({ x, z }, oak) < 23 ||
      distance({ x, z }, boxes.forest) < 22 || distance({ x, z }, cards.forest) < 21 ||
      (x > 161 && x < 221 && z > 173 && z < 211)) continue
    const y = ground(x, z), h = 8 + rand() * 16, tone = rand()
    add('trunk', timber, x, y + 2, z, .56, 7, .56)
    for (let j = 0; j < 3; j++) {
      const r = h * (.27 - j * .046)
      const palette = tone < .42 ? [0x133f35, 0x14523e, 0x337749] : [0x123c44, 0x1b584d, 0x378168]
      add('fir', palette[j], x, y + (.33 + .21 * j) * h, z, r, h * .54, r, .015, j + tone)
    }
  }
  for (let i = 0; i < 1600; i++) {
    const x = 103 + rand() * 154, z = 122 + rand() * 100
    const d = roadDistance(x, z)
    if (woodland(x, z) > 1 || (d > 12 && distance({ x, z }, oak) > 22) || d < 3) continue
    const size = .7 + rand() * 1.18
    add('fern', [0x32824e, 0x85a942, 0x337552][i % 3], x, ground(x, z) - .12, z, size, size, size, 0, rand() * tau)
  }
  for (let i = 0; i < 136; i++) {
    const u = (i % 68) / 68
    const p = gladePath.getPointAt(u)
    const trail = i < 68
    const x = trail ? p.x + rand() * 2 : 246 - 52 * u + 4 * sin(u * 17)
    const z = trail ? p.z + (i % 2 ? 1 : -1) * (3.9 + rand() * 2.5) : 113 + 51 * u + 3 * cos(u * 9)
    const h = .43 + rand() * 1.26, y = ground(x, z)
    add('post', 0xffefc2, x, y + h * .46, z, h * .197, h, h * .197)
    add('cap', trail || i % 3 ? 0x55d9df : 0xef8063, x, y + h, z, h * .68, h * .81, h * .68, rand() * .27)
  }
  for (const { x, z } of gatePosts) {
    const bottom = ground(x, z), top = gate.lintel, sign = Math.sign(z - gate.z)
    add('post', timber, x, (bottom + top) / 2, z, 1.96, top - bottom + 4, 1.96)
    for (const dy of [2, 4.5, 16, 19]) add('drum', 0xb27635, x, bottom + dy, z, 2, .24, 2)
    for (let i = 0; i < 5; i++) {
      add('crown', [0x265a44,0x467646,0x81a742][i % 3], x + rand() * 3 - 1.5, top + 4 + rand() * 4,
        z - sign * i * 3.5, 5.2, 3.9, 5.4, .2, rand() * 3)
    }
    add('post', timber, x, top + .3, z - sign * 2, 1.42, 12, 1.42, 0, 0, -sign * 1.22)
    add('lamp', 0xffcf6b, x - 1.88, bottom + 8.5, z, .68, 1.1, .68)
  }
  add('box', timber, gate.x, gate.lintel + 1, gate.z, 2.8, 2, gate.halfWidth * 2)
  for (let i = -8; i <= 8; i++) {
    const drop = 1.35 + .55 * sin(i)
    add('post', 0x92714c, gate.x, gate.lintel - drop / 2, gate.z + i * 1.9, .04, drop, .04)
    add('lamp', i % 2 ? 0x83eae0 : 0xffce66, gate.x, gate.lintel - drop, gate.z + i * 1.9, .19, .31, .19)
  }
}
