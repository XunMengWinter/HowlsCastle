import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { waterY } from '../world'
import type { Atmos } from '../sky'
import { coastX, creek } from './terrain'

export const level = waterY + 0.15

// One reflection pass for both waterways. Both lie at the same water level.
// Irregular grid columns follow the coast, with extra resolution in the surf.
export function shoreline(parent: T.Group) {
  const vertices: number[] = [],
    edge: number[] = [],
    triangles: number[] = []
  function patch(width: number, depth: number, point: (i: number, j: number) => [number, number, number]) {
    const start = edge.length
    for (let j = 0; j <= depth; j++)
      for (let i = 0; i <= width; i++) {
        const [x, z, d] = point(i, j)
        vertices.push(x, -z, 0)
        edge.push(d)
        if (!i || !j) continue
        const c = start + j * (width + 1) + i,
          b = c - 1,
          a = b - width - 1,
          d0 = a + 1
        if (Math.min(edge[a], edge[b], edge[c], edge[d0]) < 1.3) triangles.push(a, b, d0, b, c, d0)
      }
  }
  patch(78, 172, (i, j) => [228 + i, j - 208, creek(228 + i, j - 208)])
  patch(95, 288, (i, j) => {
    const z = j < 64 ? -288 - (64 - j) * 17 : j > 232 ? 384 + (j - 232) * 17 : -288 + 4 * (j - 64)
    const d = i < 28 ? (i - 5) * 0.99 : 22.77 + (i - 27) ** 1.7
    return [coastX(z) + d, z, -d]
  })
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('bank', new T.Float32BufferAttribute(edge, 1))
  geometry.setIndex(triangles)
  const water = new Reflector(geometry, {
    textureWidth: 600,
    textureHeight: 384,
    multisample: 0,
    clipBias: 0.001,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: new T.Matrix4() },
        clock: { value: 0 },
        night: { value: 0 },
        sunset: { value: 0 },
        mist: { value: 0 },
        weather: { value: 0 },
        air: { value: new T.Color() },
        strength: { value: 0 },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        attribute float bank;
        uniform float clock;
        varying vec4 projected;
        varying vec3 sea;
        varying float edge;
        void main(){
          edge=bank;
          projected=textureMatrix*vec4(position,1.);
          sea=(modelMatrix*vec4(position,1.)).xyz;
          if(sea.x>380.) {
            sea.y+=smoothstep(0.,18.,-edge)*(.095*sin(sea.z*.31+sea.x*.51+clock*1.35)
            +.062*sin(sea.z*.7-sea.x*.24+clock*1.06));
          }
          gl_Position=projectionMatrix*viewMatrix*vec4(sea,1.);
        }
      `,
      fragmentShader: `
        uniform float clock,night,sunset,weather,mist,strength;
        uniform vec3 air;
        uniform sampler2D tDiffuse;
        varying vec4 projected;
        varying vec3 sea;
        varying float edge;
        float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float grain(vec2 x){vec2 p=floor(x),f=fract(x); f=f*f*(3.-2.*f);
          return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+vec2(1)),f.x),f.y);}
        void main(){
          if(edge>.83)discard;
          vec3 ray=sea-cameraPosition;
          float dist=length(ray);
          ray=normalize(ray);
          vec2 q=sea.xz;
          bool ocean=sea.x>380.;
          float depth=max(-edge,0.);
          float t=clock*(.93+weather*.42);
          float low=1.-clamp(-ray.y,0.,1.);
          float flow=grain(q*vec2(.42,.17)+vec2(t*.23,-t*.12));
          float curl=sin(q.x*.96+q.y*.43+t*1.19+flow*3.18)+sin(q.x*.19-q.y*1.03-t*.8);
          float grainy=grain(q*vec2(2.15,.58)+.35*curl+t*.4);
          float chop=sin(q.x*3.37+curl*.78+t*1.7)*cos(q.y*1.65+3.*flow-t*.52);
          vec2 ripple=vec2(chop*.89+curl,.5*curl+1.24*chop+grainy-.5);
          vec2 uv=projected.xy/max(.0001,projected.w)+ripple*(.0027+weather*.0031);
          vec3 refl=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
          float foam=1.-smoothstep(.038,.27,abs(depth-.58-.43*curl-.52*flow));
          vec3 col;
          if(ocean){
            col=mix(vec3(.08,.69,.62),vec3(.011,.27,.5),smoothstep(0.,27.,depth+curl));
            col=mix(col,vec3(.026,.135,.302),smoothstep(19.,114.,depth));
            col*=.8+.26*flow+.2*grainy;
            col=mix(col,vec3(.23,.165,.24),sunset*.58);
            col=mix(col,vec3(.007,.038,.103),night);
            col=mix(col,refl,strength*(.12+.46*low)*(1.-smoothstep(21.,86.,depth)));
            float roll=fract(depth*.115+t*.142+flow*.094+chop*.009);
            foam+=smoothstep(.90,1.,roll)*(1.-smoothstep(2.,17.,depth))*smoothstep(.28,.9,grainy);
            float line=abs(dot(normalize(ray.xz+vec2(.0001)),vec2(-.301,.954)));
            float gleam=pow(clamp(1.-line+.078*curl,0.,1.),6.)*smoothstep(.31,.91,grainy+chop*.23);
            col+=gleam*mix(vec3(.92,.66,.29),vec3(.45,.71,1.),night)*(.18+sunset*1.44+night*.46);
          } else {
            col=mix(vec3(.043,.28,.252),vec3(.072,.56,.506),smoothstep(0.,9.,depth));
            col*=.73+.29*flow+.11*grainy;
            col=mix(col,vec3(.32,.165,.26),.5*sunset);
            col=mix(col,vec3(.017,.055,.13),night);
            col=mix(col,refl,strength*(.28+.56*low));
            col*=.56+.44*smoothstep(12.,21.,abs(q.y+112.));
          }
          float glint=smoothstep(.88,.988,chop)*smoothstep(.36,.81,grainy);
          vec3 glow=mix(vec3(.9,1.,1.),vec3(.52,.74,.88),night);
          col+=glow*(foam*.62+glint*.89)*(1.-night*.8)*(1.-weather*.55);
          float haze=.78*smoothstep(72.,350.,dist);
          vec3 horizon=mix(vec3(.51,.77,.91),vec3(.84,.456,.38),sunset);
          horizon=mix(horizon,vec3(.052,.107,.224),night);
          if(ocean)horizon=mix(horizon,air,clamp(mist+1.6*weather,0.,1.));
          col=mix(col,horizon,clamp(haze+mist*.71+weather*.21,0.,.99));
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }
      `,
    },
  })
  water.name = 'PetalBrookAndSea'
  water.position.y = level
  water.rotation.x = -Math.PI / 2
  water.layers.set(1)
  water.camera.layers.set(2)
  parent.add(water)
  const uniforms = (water.material as T.ShaderMaterial).uniforms
  const render = water.onBeforeRender.bind(water)
  const clip = new T.Matrix4(),
    frustum = new T.Frustum()
  const stream = new T.Box3(new T.Vector3(235, -6, -193), new T.Vector3(302, -4, -39))
  const sea = new T.Box3(new T.Vector3(472, -6, -310), new T.Vector3(670, -4, 361))
  water.onBeforeRender = (renderer, scene, camera, geo, material, group) => {
    const { x, y, z } = camera.position
    if (scene.fog) uniforms.air.value.copy(scene.fog.color)
    uniforms.strength.value = 0
    if (y <= level) return
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const creekDist = Math.hypot(x - 268, z + 112)
    const seaDist = Math.abs(x - coastX(z))
    const strength = Math.max(
      frustum.intersectsBox(stream) ? 1 - T.MathUtils.smoothstep(creekDist, 61, 95) : 0,
      frustum.intersectsBox(sea) ? 1 - T.MathUtils.smoothstep(seaDist, 69, 115) : 0,
    )
    if (!strength) return
    const target = water.getRenderTarget()
    if (
      !renderer.extensions.has('EXT_color_buffer_float') &&
      !renderer.extensions.has('EXT_color_buffer_half_float')
    )
      target.texture.type = T.UnsignedByteType
    const aspect = renderer.domElement.width / renderer.domElement.height
    const w = Math.min(812, Math.round((renderer.getRenderTarget() ? 574 : 364) * Math.sqrt(aspect)))
    target.setSize(w, Math.min(812, Math.round(w / aspect)))
    render(renderer, scene, camera, geo, material, group)
    uniforms.strength.value = strength
  }
  return (t: number, env: Atmos) => {
    uniforms.clock.value = t
    uniforms.night.value = env.night
    uniforms.sunset.value = env.sunset + 0.66 * env.dawn
    uniforms.weather.value = env.rain + 0.63 * env.snow
    uniforms.mist.value = env.mist
  }
}
