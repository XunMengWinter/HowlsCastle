import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const village = ['Mill', 'Sails', 'StoneHouse', 'TimberHouse', 'Bridge'] as const
const lake = ['Boathouse', 'Pier', 'Sailboat', 'Rowboat', 'Headland', 'Ledge'] as const
type Part = typeof village[number] | typeof lake[number]
export type Buildings = Awaited<ReturnType<typeof loadBuildings>>

// All instances share one set of geometries and maps, including recycled farms.
export async function loadBuildings(renderer: T.WebGLRenderer) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [town, shore] = await Promise.all([loader.loadAsync('/village.glb'), loader.loadAsync('/lake.glb')])
  const night = { value: 0 }
  const parts = new Map<Part, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>>()
  for (const key of [...village, ...lake]) {
    const mesh = town.scene.getObjectByName(key) ?? shore.scene.getObjectByName(key)
    if (!(mesh instanceof T.Mesh) || !(mesh.material instanceof T.MeshStandardMaterial) || !mesh.material.map) {
      throw Error('场景模型缺失 ' + key)
    }
    parts.set(key, mesh)
    const mat = mesh.material
    mesh.material.map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
    if (key !== 'Mill' && key !== 'StoneHouse' && key !== 'TimberHouse' && key !== 'Boathouse') continue
    // Local pane bounds measured in each Tripo mesh, before placement.
    const windows = {
      Boathouse: `(abs(p.z)>.39 && length(p.xy-vec2(0.,.582))<.055)
        || (p.x>.30 && abs(p.z-.145)<.083 && abs(p.y-.244)<.066)`,
      Mill: `(abs(p.y-.346)<.031 && min(abs(p.x), abs(p.z))<.024)
        || (abs(p.y-.706)<.022 && abs(p.x)<.017 && p.z>.15)`,
      StoneHouse: `(abs(p.y-.27)<.066 && ((p.z>.3 && abs(p.x+.187)<.058)
        || (abs(p.x)>.32 && abs(p.z)<.083)))
        || (abs(p.z)>.3 && length(p.xy-vec2(0.,.613))<.049)`,
      TimberHouse: `(abs(p.x)>.2 && abs(p.z)<.07 && (abs(p.y-.21)<.055 || abs(p.y-.586)<.047))
        || (p.z>.17 && abs(p.x+.15)<.042 && abs(p.y-.208)<.055)
        || (abs(p.z)>.17 && abs(p.x)<.092 && abs(p.y-.48)<.044)
        || (abs(p.z)>.17 && abs(p.x)<.05 && abs(p.y-.64)<.05)`,
    }[key]
    mat.customProgramCacheKey = () => key
    mat.onBeforeCompile = (s) => {
      s.uniforms.night = night
      s.vertexShader =
        'varying vec3 panePosition;\n' +
        s.vertexShader
          .replace('#include <begin_vertex>', '#include <begin_vertex>\npanePosition=position;')
          .replace(
            '#include <fog_vertex>',
            `
          #include <fog_vertex>
          #ifdef USE_FOG
            vFogDepth*=.81;
          #endif`,
          )
      s.fragmentShader =
        'varying vec3 panePosition; uniform float night;\n' +
        s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
          #include <emissivemap_fragment>
          vec3 p=panePosition;
          if (${windows}) {
            vec3 c=diffuseColor.rgb;
            float pane=smoothstep(.17,.32,c.g)*smoothstep(.07,.17,c.g-c.b)
              *smoothstep(.10,.24,c.r-c.g)*(1.-smoothstep(.21,.35,c.b));
            totalEmissiveRadiance+=vec3(1.,.48,.105)*pane*night*1.55;
          }
        `,
        )
    }
  }
  return {
    night,
    create(name: Part) {
      return parts.get(name)!.clone()
    },
  }
}
