// This repair targets the original Tripo windmill mesh and its 4096px atlas.
// All patches reuse actual clay and timber texels from the same roof.
import { NodeIO } from '@gltf-transform/core'
import { Vector3 } from 'three'
import assert from 'node:assert/strict'

const io = new NodeIO()
const dir = '设计资产/场景模型'
const doc = await io.read(dir + '/Tripo原始模型/风车本体.glb')
const mesh = doc.getRoot().listMeshes()[0]
const prim = mesh.listPrimitives()[0]
const attr = (name) => prim.getAttribute(name)
const positions = [...attr('POSITION').getArray()]
const normals = [...attr('NORMAL').getArray()]
const uv = [...attr('TEXCOORD_0').getArray()]
const original = prim.getIndices().getArray()
assert.equal(original.length, 8941 * 3)
assert.equal(positions.length, 13130 * 3)
const indices = []
// The underside of the circular roof was triangulated across the valley,
// leaving the back of the rafters visible through the outer shingles.
for (let i = 0; i < original.length; i += 3) {
  if ([253, 254, 475, 493, 586, 587, 1218, 1245, 3597, 3598].includes(i / 3)) continue
  // A reversed triangle at the foot of the door was invisible from the front.
  if (i === 115 * 3) indices.push(original[i], original[i + 2], original[i + 1])
  else indices.push(original[i], original[i + 1], original[i + 2])
}

function face(a, b, c, d, texture, outward) {
  const points = [a, b, c, d].map((p) => new Vector3(...p))
  const normal = new Vector3()
    .subVectors(points[1], points[0])
    .cross(new Vector3().subVectors(points[3], points[0]))
    .normalize()
  const flip = normal.dot(outward) < 0
  if (flip) normal.negate()
  const base = positions.length / 3
  for (let i = 0; i < 4; i++) {
    positions.push(...points[i].multiplyScalar(0.001))
    normals.push(...normal)
    uv.push(...texture[i].map((n) => n / 4096))
  }
  for (const k of flip ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3]) indices.push(base + k)
}

// Each shingle is curved across its width, with a bevel and a dark lower lip.
function shingle(id, point, outward) {
  const u = [1848, 1930, 2010, 1772][id % 4]
  const v = [3574, 3566, 3573, 3567][id % 4]
  const coords = (s, t) => [u + 64 * s, v + 67 * t]
  for (let j = 0; j < 4; j++) {
    const a = j / 4,
      b = (j + 1) / 4
    const p = (s, t, h) => point(s, t - t * 0.13 * (2 * s - 1) ** 4, h + 2 * Math.sin(s * Math.PI))
    face(
      p(a, 0, 0),
      p(b, 0, 0),
      p(b, 1, 4),
      p(a, 1, 4),
      [coords(a, 0), coords(b, 0), coords(b, 1), coords(a, 1)],
      outward,
    )
    face(
      p(a, 1, 4),
      p(b, 1, 4),
      p(b, 1, -9),
      p(a, 1, -9),
      [coords(a, 0.95), coords(b, 0.95), coords(b, 0), coords(a, 0)],
      new Vector3(...point(0.5, 1, 0)).sub(new Vector3(...point(0.5, 0, 0))),
    )
  }
  for (const s of [0, 1]) {
    const o = new Vector3(...point(s, 0, 0)).sub(new Vector3(...point(1 - s, 0, 0)))
    face(
      point(s, 0, 0),
      point(s, 0.87, 4),
      point(s, 0.87, -10),
      point(s, 0, -10),
      [coords(0.5, 0), coords(0.5, 0.9), coords(0.6, 0.9), coords(0.6, 0)],
      o,
    )
  }
}

// Replace the blurred central stripe where the two roof pitches meet.
for (const [row, r, count] of [
  [0, 60, 2],
  [1, 81, 3],
  [2, 104, 3],
  [3, 127, 4],
  [4, 148, 4],
  [5, 167, 5],
]) {
  for (let i = 0; i < count; i++) {
    if (row === 5 && i === 2) continue
    shingle(
      i + row,
      (s, t, h) => {
        const a = ((i + 0.995 * s) / count - 0.5) * 0.83
        const radius = r - 28 + t * 28
        return [
          -6 + Math.cos(a) * radius,
          962 - radius * 1.285 + h - (row === 0 ? 9 * (1 - t) : 0),
          -5 + Math.sin(a) * radius,
        ]
      },
      new Vector3(1, 1, 0),
    )
  }
}
// Tile both pitches of the projecting gable. The final column meets the fascia.
for (const sign of [-1, 1]) {
  for (let row = 0; row < 5; row++) {
    for (let i = Math.max(0, row - 2); i < 4; i++) {
      shingle(
        row + i,
        (s, t, h) => {
          const distance = row * 18 + t * 25
          const x = 101 + 29 * (i + 0.99 * s) - distance * 0.22
          return [x, 808 - 1.26 * distance + h - (x - 110) * 0.055, -5 + distance * sign]
        },
        new Vector3(0, 1, sign),
      )
    }
  }
}
// Rounded overlapping ridge caps, aligned with the original timber arch.
for (let i = 0; i < 4; i++) {
  shingle(
    i,
    (s, t, h) => {
      const x = 104 + 28 * i + 32 * t
      const angle = (s - 0.5) * 2.36
      return [x, 798 - 0.057 * (x - 110) + (16 + h) * Math.cos(angle), -5 + (16 + h) * Math.sin(angle)]
    },
    new Vector3(0, 1, 0),
  )
}
// Oak fascia below the projecting tile ends on both sides of the gable.
for (const side of [-1, 1]) {
  const cap = (x, d) => [x, 806 - 0.052 * (x - 105) - d * 0.8, -5 + d * side]
  face(
    cap(102, 0),
    cap(215, 0),
    cap(215, 23),
    cap(102, 23),
    [
      [1844, 3575],
      [2015, 3575],
      [2015, 3635],
      [1844, 3635],
    ],
    new Vector3(0, 1, side),
  )
  const timber = (x, d) => [x - d * 0.22, 785 - d * 1.26, -5 + side * d]
  face(
    timber(184, 0),
    timber(215, 0),
    timber(215, 94),
    timber(184, 94),
    [
      [1680, 3865],
      [1680, 3892],
      [1910, 3892],
      [1910, 3865],
    ],
    new Vector3(0, -1, -side),
  )
  const at = (d, h) => [214 - d * 0.22, 802 - 1.26 * d + h, -5 + d * side]
  face(
    at(0, 1),
    at(95, 1),
    at(95, -20),
    at(0, -20),
    [
      [1680, 3865],
      [1910, 3865],
      [1910, 3892],
      [1680, 3892],
    ],
    new Vector3(1, 0, 0),
  )
}
attr('POSITION').setArray(new Float32Array(positions))
attr('NORMAL').setArray(new Float32Array(normals))
attr('TEXCOORD_0').setArray(new Float32Array(uv))
prim.getIndices().setArray(new Uint32Array(indices))
mesh.setName('Mill')
await io.write(dir + '/风车本体-修复.glb', doc)
