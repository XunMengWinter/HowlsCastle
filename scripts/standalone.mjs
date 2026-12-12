import { readFileSync, writeFileSync } from 'node:fs'
let html = readFileSync('dist/index.html', 'utf8')
const inline = (path) => readFileSync('dist/' + path, 'utf8')
const data = (file, type) => 'data:' + type + ';base64,' + readFileSync('dist/' + file).toString('base64')
const cloud = data('clouds.jpg', 'image/jpeg')
html = html.replace(
  /<link rel="stylesheet"[^>]*href="\/?([^"]+)">/,
  (_, path) => '<style>' + inline(path).replace('/clouds.jpg', cloud) + '</style>',
)
html = html.replace(/<script type="module"[^>]*src="\/?([^"]+)"><\/script>/, (_, path) => {
  const code = inline(path)
    .replace('/clouds.jpg', cloud)
    .replace('/enamel.webp', data('enamel.webp', 'image/webp'))
    .replace('/hull.glb', data('hull.glb', 'model/gltf-binary'))
    .replaceAll('</script', '<\\/script')
  return '<script type="module">' + code + '</script>'
})
writeFileSync('哈尔的移动城堡.html', html)
