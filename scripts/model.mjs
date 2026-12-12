import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const source = '设计资产/tripo_convert_c4b34c17-9a86-4f3d-8701-c580283e8097.glb'
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const root = (await io.read(source)).getRoot()
const prim = root.listMeshes()[0].listPrimitives()[0]
const pos = prim.getAttribute('POSITION').getArray()
const normal = prim.getAttribute('NORMAL').getArray()
const uv = prim.getAttribute('TEXCOORD_0').getArray()
const indices = prim.getIndices().getArray()
const pbr = prim.getMaterial()
const image = pbr.getBaseColorTexture().getImage()

// Keep the whole undercarriage in one drawable. Lock the shared rim on both
// sides of the split so that switching hull detail never opens a crack.
const rim = new Uint8Array(pos.length / 3)
const legs = new Uint32Array(indices.length)
let end = 0, lower = 0
for (let i = 0; i < indices.length; i += 3) {
  const a = indices[i], b = indices[i + 1], c = indices[i + 2]
  const cut = -4.78 / 16
  const below = +(pos[a * 3 + 1] < cut) + +(pos[b * 3 + 1] < cut) + +(pos[c * 3 + 1] < cut)
  if (below) {
    if (below < 3) rim[a] = rim[b] = rim[c] = 1
    legs[lower++] = a
    legs[lower++] = b
    legs[lower++] = c
  } else {
    indices[end++] = a
    indices[end++] = b
    indices[end++] = c
  }
}
const doc = new Document()
doc.getRoot().getAsset().extras = root.getAsset().extras
const buf = doc.createBuffer()
const material = doc.createMaterial('Enamel')
  .setBaseColorFactor(pbr.getBaseColorFactor())
  .setRoughnessFactor(pbr.getRoughnessFactor())
  .setMetallicFactor(pbr.getMetallicFactor())
doc.createExtension(KHRMeshQuantization).setRequired(true)
doc.createExtension(EXTMeshoptCompression).setRequired(true)

function level(name, input, target) {
  const [faces, error] = MeshoptSimplifier.simplifyWithAttributes(
    input, pos, 3, uv, 2, [1, 1], rim, target * 3, 0.01, ['Prune'],
  )
  const output = faces.slice()
  const [remap, size] = MeshoptEncoder.reorderMesh(output, true, true)
  console.log(name, { triangles: faces.length / 3, vertices: size, error })
  const mesh = doc.createPrimitive().setMaterial(material)
  const attribute = (key, data, ArrayType, n, scale) => {
    const array = new ArrayType(size * n)
    for (let i = 0; i < remap.length; i++) {
      const j = remap[i]
      if (j >= size) continue
      for (let k = 0; k < n; k++) array[j * n + k] = Math.round(data[i * n + k] * scale)
    }
    mesh.setAttribute(key, doc.createAccessor().setType('VEC' + n).setArray(array).setNormalized(true).setBuffer(buf))
  }
  attribute('POSITION', pos, Int16Array, 3, 2 * 32767)
  attribute('NORMAL', normal, Int8Array, 3, 127)
  attribute('TEXCOORD_0', uv, Uint16Array, 2, 65535)
  mesh.setIndices(doc.createAccessor().setType('SCALAR').setArray(output).setBuffer(buf))
  const scene = doc.createScene(name)
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(mesh)))
  if (name === 'Detail') doc.getRoot().setDefaultScene(scene)
  return faces
}
const detail = level('Detail', indices.subarray(0, end), 260000)
level('Distant', detail, 60000)
level('Legs', legs.subarray(0, lower), 52000)
function webp(size, quality) {
  return execFileSync('cwebp', [
    '-quiet', '-mt', '-q', quality, '-resize', size, size, '-o', '-', '--', '-',
  ], { input: image, maxBuffer: 32 << 20 })
}
const base = webp('4096', '94')
const closeup = webp('8192', '90')
await io.write('public/hull.glb', doc)
await writeFile('public/enamel.webp', base)
await writeFile('public/enamel-8k.webp', closeup)
