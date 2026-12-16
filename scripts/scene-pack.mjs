// Shared offline export path. Apply measured pivots before quantisation.
import { execFileSync } from 'node:child_process'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const io = new NodeIO()
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  .registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])

export function scenePack(title) {
  const doc = new Document()
  doc.createExtension(KHRMeshQuantization).setRequired(true)
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
  doc.createExtension(EXTTextureWebP).setRequired(true)
  const buffer = doc.createBuffer()
  const scene = doc.createScene(title)
  doc.getRoot().setDefaultScene(scene)

  async function read(source) {
    const root = (await io.read('设计资产/场景模型/' + source + '.glb')).getRoot()
    return root.listMeshes()[0].listPrimitives()[0]
  }
  function add(name, mesh, pixels, { p, n, uv, indices }, transform) {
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
      const { point, dir } = transform(x, y, z, nx, ny, nz)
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
  return { read, add, write: (path) => io.write(path, doc) }
}
