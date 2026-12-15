// Bake the Tripo exports into one offline-capable GLB. Runtime coordinates
// face +Z, with the rotor centred on its axle and the road along X.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const io = new NodeIO()
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  .registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const doc = new Document()
doc.createExtension(KHRMeshQuantization).setRequired(true)
doc.createExtension(EXTMeshoptCompression).setRequired(true)
doc.createExtension(EXTTextureWebP).setRequired(true)
const buffer = doc.createBuffer()
const scene = doc.createScene('Village')
doc.getRoot().setDefaultScene(scene)

// The paving has an asymmetric hump. Align the measured cross sections to
// the walker's deck height and keep the masonry on either side of the lane.
const profile = [
  [-0.477, 0.284],
  [-0.168, 0.258],
  [-0.106, 0.27],
  [-0.011, 0.275],
  [0.087, 0.267],
  [0.187, 0.252],
  [0.289, 0.23],
  [0.407, 0.206],
  [0.47, 0.196],
]
function road(z) {
  for (let i = 1; i < profile.length; i++) {
    const [a, h] = profile[i - 1],
      [b, k] = profile[i]
    if (z <= b) return h + (k - h) * Math.max(0, (z - a) / (b - a))
  }
  return 0.196
}
function pave(p, n, uv, indices) {
  assert.equal(indices.length, 8296 * 3)
  // Tripo omitted one triangle on the east end. Reuse the UV of its missing corner.
  const [, b, c] = indices.slice(216 * 3, 216 * 3 + 3)
  const extra = p.length / 3
  return {
    p: new Float32Array([...p, p[3 * c], p[3 * b + 1], p[3 * b + 2]]),
    n: new Float32Array([...n, ...n.slice(3 * b, 3 * b + 3)]),
    uv: new Float32Array([...uv, uv[2 * c], uv[2 * b + 1]]),
    indices: new Uint32Array([...indices, b, extra, c]),
  }
}
async function pack(name, source, pixels) {
  const root = (await io.read('设计资产/场景模型/' + source + '.glb')).getRoot()
  const mesh = root.listMeshes()[0].listPrimitives()[0]
  const attribute = (key) => mesh.getAttribute(key).getArray()
  let p = attribute('POSITION'),
    n = attribute('NORMAL'),
    uv = attribute('TEXCOORD_0')
  let indices = mesh.getIndices().getArray()
  if (name === 'TimberHouse') {
    const [reduced, error] = MeshoptSimplifier.simplifyWithAttributes(
      indices,
      p,
      3,
      uv,
      2,
      [0.25, 0.25],
      null,
      28000 * 3,
      0.015,
      ['Prune'],
    )
    assert(error < 0.01 && reduced.length < 32000 * 3)
    indices = reduced
  }
  if (name === 'StoneHouse') {
    // A recessed liner closes pinholes around the two window sills. Sample
    // plaster from the original wall, leaving the outer facade untouched.
    const verts = [...p],
      normals = [...n],
      coords = [...uv],
      faces = [...indices]
    for (let side = 0; side < 4; side++) {
      const angle = (Math.PI * side) / 2
      const c = Math.cos(angle),
        s = Math.sin(angle)
      const start = verts.length / 3
      for (const [x, y] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        verts.push(0.315 * c - x * 0.32 * s, 0.025 + y * 0.414, 0.315 * s + x * 0.32 * c)
        normals.push(c, 0, s)
        coords.push((582 + x * 33) / 4096, (3684 + y * 28) / 4096)
      }
      for (const k of [0, 3, 2, 0, 2, 1]) faces.push(start + k)
    }
    p = new Float32Array(verts)
    n = new Float32Array(normals)
    uv = new Float32Array(coords)
    indices = new Uint32Array(faces)
  }
  if (name === 'Sails') {
    // One corner of the linen was triangulated twice, leaving a hole opposite it.
    assert.equal(indices.length, 10072 * 3)
    indices[880 * 3 + 2] = indices[878 * 3 + 2]
  }
  if (name === 'Bridge') {
    const filled = pave(p, n, uv, indices)
    p = filled.p
    n = filled.n
    uv = filled.uv
    indices = filled.indices
  }
  const [remap, count] = MeshoptEncoder.reorderMesh(indices, true, true)
  const position = new Int16Array(count * 3),
    normal = new Int8Array(count * 3),
    tex = new Uint16Array(count * 2)
  for (let i = 0; i < remap.length; i++) {
    const j = remap[i]
    if (j >= count) continue
    const x = p[3 * i],
      y = p[3 * i + 1],
      z = p[3 * i + 2]
    const nx = n[3 * i],
      ny = n[3 * i + 1],
      nz = n[3 * i + 2]
    let point = [-z, y, x],
      dir = [-nz, ny, nx]
    if (name === 'Sails') {
      // The original includes its own long shaft. Shorten it to meet the tower stub.
      point = [-z, y - 0.5, (x - 0.058) * 0.44]
      dir[2] /= 0.44
    }
    if (name === 'Bridge') {
      const half = Math.abs(x)
      const width = Math.min(half, 0.14) * 2.75 + Math.max(0, half - 0.14) * 0.75
      const crown = road(z)
      const dy = y - crown
      point = [z, dy * 0.62, -Math.sign(x) * width]
      dir = [nz, ny / 0.62, -nx / (half < 0.14 ? 2.75 : 0.75)]
    }
    const length = Math.hypot(...dir) || 1
    for (let k = 0; k < 3; k++) {
      position[j * 3 + k] = Math.round(point[k] * 32767)
      normal[j * 3 + k] = Math.round((dir[k] * 127) / length)
    }
    tex[j * 2] = Math.round(uv[i * 2] * 65535)
    tex[j * 2 + 1] = Math.round(uv[i * 2 + 1] * 65535)
  }
  const bytes = execFileSync(
    'cwebp',
    ['-quiet', '-mt', '-q', '84', '-resize', String(pixels), String(pixels), '-o', '-', '--', '-'],
    {
      input: mesh.getMaterial().getBaseColorTexture().getImage(),
      maxBuffer: 8 << 20,
    },
  )
  const map = doc.createTexture(name).setImage(bytes).setMimeType('image/webp')
  const material = doc.createMaterial(name).setBaseColorTexture(map).setMetallicFactor(0).setRoughnessFactor(0.89)
  const data = (type, array) =>
    doc.createAccessor().setType(type).setArray(array).setBuffer(buffer).setNormalized(true)
  const prim = doc
    .createPrimitive()
    .setMaterial(material)
    .setAttribute('POSITION', data('VEC3', position))
    .setAttribute('NORMAL', data('VEC3', normal))
    .setAttribute('TEXCOORD_0', data('VEC2', tex))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(indices).setBuffer(buffer))
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)))
  console.log(name, { triangles: indices.length / 3, vertices: count, webp: bytes.length })
}
await pack('Mill', '风车本体-修复', 2048)
await pack('Sails', 'Tripo原始模型/风车叶片', 1024)
await pack('StoneHouse', 'Tripo原始模型/小屋', 1536)
await pack('TimberHouse', 'Tripo原始模型/2层小屋', 1536)
await pack('Bridge', 'Tripo原始模型/石拱桥', 1536)
await io.write('public/village.glb', doc)
