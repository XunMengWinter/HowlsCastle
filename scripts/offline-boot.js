// fflate 0.8.2 (MIT), shipped with Three.js. Keep the decoder local so the
// HTML works offline even in a WebView without DecompressionStream.
import { inflateSync, strFromU8 } from 'three/addons/libs/fflate.module.js'

const bytes = atob(document.getElementById('program').textContent)
const code = new TextDecoder().decode(inflateSync(Uint8Array.from(bytes, (c) => c.charCodeAt(0))))
const assets = JSON.parse(document.getElementById('media').textContent)
for (const [i, item] of assets.entries()) {
  if (!item.startsWith('deflate:')) continue
  const packed = Uint8Array.from(atob(item.slice(8)), c => c.charCodeAt(0))
  assets[i] = 'data:model/gltf-binary;base64,' + btoa(strFromU8(inflateSync(packed), true))
}
const app = document.createElement('script')
app.type = 'module'
app.textContent = code.replace(/__inline_(\d+)__/g, (_, n) => assets[n])
document.head.append(app)
