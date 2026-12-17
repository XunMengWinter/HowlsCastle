import { TextureLoader, MirroredRepeatWrapping } from 'three'

// Both modes share the two GPU textures. First observation stays lightweight.
function request() {
  const loader = new TextureLoader()
  return Promise.all([loader.loadAsync('/summits.jpg'), loader.loadAsync('/pasture.jpg')])
    .then(([peaks, paint]) => {
      peaks.wrapS = paint.wrapS = paint.wrapT = MirroredRepeatWrapping
      paint.anisotropy = 4
      return { peaks, paint }
    })
}
let loaded: ReturnType<typeof request> | undefined
export function pastureArt() {
  return loaded ??= request().catch(error => {
    loaded = undefined
    throw error
  })
}
