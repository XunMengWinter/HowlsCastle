// Second batch of Tripo models. Only the shipping copies are modified.
import assert from 'node:assert/strict'
import { MeshoptSimplifier } from 'meshoptimizer'
import { scenePack } from './scene-pack.mjs'

const out = scenePack('Lake')
async function pack(name, source, pixels, faces, pivot = 0) {
  const mesh = await out.read('Tripo原始模型/' + source + '3d模型')
  const attribute = (key) => mesh.getAttribute(key).getArray()
  let p = attribute('POSITION'), n = attribute('NORMAL'), uv = attribute('TEXCOORD_0')
  let indices = mesh.getIndices().getArray()
  assert.equal(indices.length, faces * 3, source)
  assert(uv.every((v) => v >= 0 && v <= 1))
  if (name === 'Boathouse') {
    // The arch has open slivers between the voussoirs and the timber frame.
    // Recess a plaster panel behind the door using a patch of its own gable.
    const a = p.length / 3
    p = new Float32Array([...p, .393, .31, .295, .393, .31, -.295, .393, .49, -.295, .393, .49, .295])
    n = new Float32Array([...n, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0])
    uv = new Float32Array([...uv, .602, .807, .602, .815, .592, .815, .592, .807])
    indices = new Uint32Array([...indices, a, a + 1, a + 2, a, a + 2, a + 3])
  }
  if (name === 'Sailboat') {
    // Replace the overlapping pair at the bottom corner by the missing
    // triangle. Its three vertices share the same linen UV island.
    assert.deepEqual([...indices.slice(712 * 3, 714 * 3)], [1313, 1314, 1315, 1316, 1317, 1318])
    indices = new Uint32Array([...indices.slice(0, 712 * 3), 1306, 1305, 1307, ...indices.slice(714 * 3)])
  }
  if (name === 'Headland' || name === 'Ledge' || name === 'Rowboat') {
    const [reduced, error] = MeshoptSimplifier.simplifyWithAttributes(
      indices, p, 3, uv, 2, [.28, .28], null, 5000 * 3, .009, ['Prune'],
    )
    assert(error <= .009)
    indices = reduced
  }
  out.add(name, mesh, pixels, { p, n, uv, indices }, (x, y, z, nx, ny, nz) => {
    // The house doors and pier extension face +X, both bows already face +Z.
    if (name === 'Boathouse' || name === 'Pier') {
      return { point: [-z, y - pivot, x], dir: [-nz, ny, nx] }
    }
    return { point: [x, y - pivot, z], dir: [nx, ny, nz] }
  })
}
await pack('Boathouse', '可爱小屋', 1536, 9207)
await pack('Pier', '木质码头', 1280, 9758, .105)
await pack('Sailboat', '木质帆船', 1024, 9384, .064)
await pack('Rowboat', '木船', 768, 9554, .088)
await pack('Headland', '岩石阶梯', 1024, 10298)
await pack('Ledge', '岩石', 768, 10639)
await out.write('public/lake.glb')
