import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { bindWings } from './wings'
import { mount, unit } from './chassis'
import type { Atmos } from './sky'

export async function castle(renderer: T.WebGLRenderer) {
  const textures = new T.TextureLoader()
  const [model, map] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/hull.glb'),
    textures.loadAsync('/enamel.webp'),
  ])
  const mesh = (name: string) => {
    const node = model.scenes.find((scene) => scene.name === name)?.children[0]
    if (!(node instanceof T.Mesh) || !(node.material instanceof T.MeshStandardMaterial)) {
      throw new Error(`缺少城堡网格或材质 ${name}`)
    }
    return node
  }
  const source = mesh('Detail')
  const detail = new T.SkinnedMesh(source.geometry, source.material)
  const distant = mesh('Distant')
  const legs = new T.SkinnedMesh(mesh('Legs').geometry, detail.material)
  legs.castShadow = legs.receiveShadow = true
  const nearGeometry = detail.geometry
  const material = detail.material
  const dry = material.roughness
  function applyMap(texture: T.Texture) {
    texture.colorSpace = T.SRGBColorSpace
    texture.flipY = false
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    material.map?.dispose()
    material.map = texture
  }
  applyMap(map)
  detail.castShadow = detail.receiveShadow = true
  detail.scale.setScalar(8 * unit)
  detail.position.copy(mount(0, 0, 0))
  const hull = new T.Group()
  legs.position.copy(detail.position)
  legs.scale.copy(detail.scale)
  hull.add(detail, legs)
  const wings = bindWings(detail, distant.geometry, hull)

  // An 8K mip chain needs ~341 MiB. Only fetch it for sustained desktop close-ups.
  const device = navigator as Navigator & { deviceMemory?: number, connection?: { saveData?: boolean } }
  const closeup = '/enamel-8k.webp'
  let canUpgrade = Boolean(closeup) && renderer.capabilities.maxTextureSize >= 8192 &&
    matchMedia('(pointer: fine)').matches && (device.deviceMemory ?? 0) >= 8 && !device.connection?.saveData
  let nearTime = 0
  return {
    hull,
    legs,
    closeView(rain = 0) {
      detail.geometry = nearGeometry
      material.roughness = dry - .36 * rain
    },
    wings,
    update(cam: T.PerspectiveCamera, env: Atmos, ratio: number, dt: number) {
      // Hysteresis prevents flicker while orbiting the transition distance.
      const distance = cam.position.distanceTo(hull.position)
      const threshold = 48 * Math.min(1, cam.aspect) * ratio
      const far = distance > threshold + (detail.geometry === nearGeometry ? 4 : -4)
      detail.geometry = far ? distant.geometry : nearGeometry
      material.roughness = dry - 0.36 * env.rain
      if (canUpgrade) {
        nearTime = distance < 17 && ratio >= 0.95 ? nearTime + dt : 0
        if (nearTime > 0.65) {
          canUpgrade = false
          textures.loadAsync(closeup).then(applyMap).catch(() => console.warn('高清贴图不可用，继续使用 4K 贴图'))
        }
      }
    },
  }
}
