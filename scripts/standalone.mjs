import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { build } from 'vite'

let html = readFileSync('dist/index.html', 'utf8')
const inline = (path) => readFileSync('dist/' + path, 'utf8')
const data = (file, type, dir = 'dist/') =>
  'data:' + type + ';base64,' + readFileSync(dir + file).toString('base64')
const texture = (key) => data(key + '.webp', 'image/webp', 'assets/standalone/')
// Deflate only the runtime. GLBs and WebPs stay byte-identical, once per page.
const [{ output }] = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: { write: false, lib: { entry: 'scripts/offline-boot.js', formats: ['es'] } },
})
const boot = output.find((item) => item.type === 'chunk').code
html = html.replace('/clouds.jpg', texture('clouds'))
html = html.replace(
  /<link rel="stylesheet"[^>]*href="\/?([^"]+)">/,
  (_, path) => '<style>' + inline(path) + '</style>',
)
html = html.replace(/<script type="module"[^>]*src="\/?([^"]+)"><\/script>/, (_, path) => {
  let code = inline(path).replaceAll('/enamel-8k.webp', '')
  const media = []
  function bind(url, value) {
    assert(code.includes(url), '找不到离线资源 ' + url)
    code = code.replaceAll(url, '__inline_' + media.length + '__')
    media.push(value)
  }
  for (const name of ['alpine', 'pasture', 'summits', 'enamel']) {
    bind('/' + name + (name === 'enamel' ? '.webp' : '.jpg'), texture(name))
  }
  for (const name of ['village', 'lake', 'hull'])
    bind('/' + name + '.glb', data(name + '.glb', 'model/gltf-binary'))
  const compressed = deflateRawSync(Buffer.from(code), { level: 9 }).toString('base64')
  return (
    '<script id="media" type="application/json">' +
    JSON.stringify(media) +
    '</script>' +
    '<script id="program" type="application/octet-stream">' +
    compressed +
    '</script>' +
    '<script type="module">' +
    boot.replaceAll('</script', '<\\/script') +
    '</script>'
  )
})
assert.equal(html.match(/data:model\/gltf-binary;base64,/g)?.length, 3, '离线模型未完整内嵌')
assert.equal(html.match(/data:image\/webp;base64,/g)?.length, 5, '离线底色、云图或牧场贴图缺失')
assert(!html.includes('/enamel-8k.webp'), '离线版不能请求 8K')
const size = Buffer.byteLength(html)
console.log('Offline HTML', size, 'bytes ·', (size / 2 ** 20).toFixed(2), 'MiB')
if (size > 12 * 2 ** 20) console.warn('离线文件超过 12 MiB 建议值')
writeFileSync('哈尔的移动城堡.html', html)
writeFileSync('山脊牧场.html', html.replace('<body>', '<body data-start="pasture">'))
writeFileSync('自动巡航.html', html.replace('<body>', '<body data-start="cruise">'))
