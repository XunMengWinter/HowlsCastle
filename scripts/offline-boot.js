// fflate 0.8.2 (MIT), shipped with Three.js. Keep the decoder local so the
// HTML works offline even in a WebView without DecompressionStream.
import { inflateSync } from 'three/addons/libs/fflate.module.js'

const bytes = atob(document.getElementById('program').textContent)
const code = new TextDecoder().decode(inflateSync(Uint8Array.from(bytes, (c) => c.charCodeAt(0))))
const assets = JSON.parse(document.getElementById('media').textContent)
const app = document.createElement('script')
app.type = 'module'
app.textContent = code.replace(/__inline_(\d+)__/g, (_, n) => assets[n])
document.head.append(app)
