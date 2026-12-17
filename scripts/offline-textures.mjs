// Optional export only. npm run build reads the committed, lighter 4K map
// and full-size sky without requiring cwebp or the original Tripo project.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'

const dir = 'assets/standalone/'
mkdirSync(dir, { recursive: true })
const source = '设计资产/tripo_convert_c4b34c17-9a86-4f3d-8701-c580283e8097.glb'
const root = (await new NodeIO().read(source)).getRoot()
const input = root.listMeshes()[0].listPrimitives()[0].getMaterial().getBaseColorTexture().getImage()
execFileSync('cwebp', [
  '-quiet', '-mt', '-q', '80', '-resize', '4096', '4096', '-o', dir + 'enamel.webp', '--', '-',
], { input })
execFileSync('cwebp', ['-quiet', '-mt', '-q', '85', 'public/clouds.jpg', '-o', dir + 'clouds.webp'])
for (const [file, source, quality] of [
  ['alpine', '水晶湖泊/雪山云海', '75'],
  ['summits', '山脊牧场/雪峰云海', '76'],
  ['pasture', '山脊牧场/草地笔触', '75'],
]) {
  execFileSync('cwebp', ['-quiet', '-mt', '-q', quality, '设计资产/' + source + '.png', '-o', dir + file + '.webp'])
}
