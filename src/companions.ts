import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { ground, normal } from './math'
import { bindWalker, walkers } from './stroll'

// Keep the feet grounded even when the castle shadow camera is far away.
function contact() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const shade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  shade.addColorStop(0, '#202317bd')
  shade.addColorStop(.44, '#2023177a')
  shade.addColorStop(1, '#20231700')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 64, 64)
  return new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false,
  }))
}

async function load() {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/companions.glb')
  const shadow = contact()
  const figures = walkers.map(fit => {
    const source = scene.getObjectByName(fit.name)
    if (!(source instanceof T.Mesh) || !source.material.map) throw Error('人物模型缺失 ' + fit.name)
    const map = source.material.map
    map.anisotropy = 4
    // Pigment keeps the painted folds and sky fill, without the PBR reflection lobe.
    const paint = new T.MeshLambertMaterial({ map })
    paint.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 fill = reflectedLight.indirectDiffuse;
        vec3 key = reflectedLight.directDiffuse;
        // Soften baked whites and the hard transition into a sunlit fold.
        vec3 cloth = fill * vec3(1.12,1.11,1.14) + key * .72;
        vec3 soft = cloth / (1. + .23 * cloth);
        outgoingLight = soft * vec3(1.03,1.015,1.);
        #include <opaque_fragment>
      `)
    }
    source.material.dispose()
    source.material = paint
    const { mesh, animate, shoes } = bindWalker(source, fit)
    const contacts = shoes.map(() => {
      const shade = shadow.clone()
      shade.scale.set(.23 * fit.height, 1, .31 * fit.height)
      scene.add(shade)
      return shade
    })
    source.removeFromParent()
    scene.add(mesh)
    return (t: number) => {
      animate(t)
      shoes.forEach((shoe, i) => {
        const shade = contacts[i]
        const at = shade.position.copy(shoe.position).multiplyScalar(fit.height)
          .applyQuaternion(mesh.quaternion).add(mesh.position)
        at.y = ground(at.x, at.z) + .018
        shade.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, normal(at.x, at.z))
        shade.rotateY(mesh.rotation.y)
      })
    }
  })
  return { scene, figures }
}

// Begin streaming when exploration starts. A missing optional file must not stall the world.
export function lakeCompanions(parent: T.Group) {
  const group = new T.Group()
  parent.add(group)
  let retry = 0
  let cast: Awaited<ReturnType<typeof load>> | undefined
  return (t: number, camera: T.Camera, exploring: boolean) => {
    group.visible = exploring && Math.hypot(camera.position.x - 182, camera.position.z - 79) < 155
    if (cast) {
      if (group.visible) for (const animate of cast.figures) animate(t)
      return
    }
    if (!exploring || t < retry) return
    retry = Infinity
    load().then(people => {
      cast = people
      group.add(people.scene)
    }).catch(() => {
      retry = t + 15
      console.warn('湖畔人物加载失败，稍后重试')
    })
  }
}
