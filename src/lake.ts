import { lakeCompanions } from './companions'
import { waterline } from './landmarks'
import { cards, watchSeconds } from './revisit'
import type { SceneProgress } from './journey'
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { shore, streamBed, waterY } from './world'
import { ground, noise, random } from './math'
import type { Atmos } from './sky'

// The virtual camera sees the same peaks, clouds, trees and moving castle.
// Skip the dense, subpixel meadow blades (layer 1) and reuse existing shadows.
export function lake(parent: T.Group, env: Atmos, journey: SceneProgress) {
  const geo = new T.PlaneGeometry(136, 180, 136, 180)
  const p = geo.attributes.position
  const bank = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    const x = 178 + p.getX(i),
      z = 30 - p.getY(i)
    bank[i] = Math.min(shore(x, z), streamBed(x, z))
  }
  geo.setAttribute('bank', new T.BufferAttribute(bank, 1))
  // Only submit cells that intersect water. The shoreline itself is cut by the terrain.
  const faces: number[] = []
  const indices = geo.index!.array
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    if (Math.min(bank[a], bank[b], bank[c]) < 1) faces.push(a, b, c)
  }
  geo.setIndex(faces)
  const mirror = new Reflector(geo, {
    textureWidth: 768,
    textureHeight: 480,
    multisample: 0,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: new T.Matrix4() },
        clock: { value: 0 },
        twilight: { value: 0 },
        rain: { value: 0 },
        night: { value: 0 },
        gleam: { value: 0 },
        watch: { value: 0 },
        cape: { value: new T.Vector2(cards.lake.x, cards.lake.z) },
        strength: { value: 0 },
        veil: { value: 0 },
        skyTint: { value: new T.Color() },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        attribute float bank;
        varying vec4 projected;
        varying vec3 world;
        varying float coast;
        void main(){
          projected=textureMatrix*vec4(position,1.);
          world=(modelMatrix*vec4(position,1.)).xyz;
          coast=bank;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float clock, rain, night, twilight, strength, veil;
        uniform float gleam, watch;
        uniform vec2 cape;
        uniform vec3 skyTint;
        varying vec4 projected;
        varying vec3 world;
        varying float coast;
        float random(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        void main(){
          if(coast>.65) discard;
          vec2 q=world.xz;
          float depth=max(0.,-coast);
          float dist=distance(cameraPosition,world);
          float low=1.-clamp((cameraPosition.y-world.y)/max(.01,dist),0.,1.);
          float stream=1.-smoothstep(134.,152.,q.x);
          float wind=sin(dot(q,vec2(.81,.34))+clock*1.46)+sin(dot(q,vec2(.17,.74))-clock*.64);
          float wave=sin(dot(q,vec2(1.5,3.5))+clock*1.33+wind)*cos(q.y*1.33+wind+clock*.78);
          vec2 ripple=vec2(wind*.43+wave*.5,sin(2.3*q.x+.7*q.y+wind+clock)+wave);
          if(rain>.01){
            vec2 cell=q*1.4;
            float seed=random(floor(cell));
            float phase=fract(clock*1.7+seed);
            vec2 radial=fract(cell)-.5+.105*vec2(sin(seed*75.),cos(seed*59.));
            float ring=1.-smoothstep(.01,.055,abs(length(radial)-.34*phase));
            ripple+=rain*radial*ring*(1.-phase)*13.;
          }
          vec2 uv=projected.xy/max(.001, projected.w);
          uv+=ripple*(.00135+.0028*rain+.0032*stream)*(.28+.72*smoothstep(0.,2.,depth));
          vec3 reflected=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
          vec3 base=mix(vec3(.065,.31,.54),vec3(.047,.42,.46),stream);
          base=mix(base,vec3(.21,.22,.36),twilight*.62);
          base=mix(base,vec3(.021,.048,.117),night);
          base=mix(base,skyTint,veil*.46);
          float amount=strength*(.34+.64*low)*(1.-.22*rain-.22*stream);
          vec3 col=mix(base,reflected,amount);
          float edge=1.-smoothstep(-.12,2.45,depth+.12*wind);
          vec3 shallows=mix(vec3(.045,.27,.225),vec3(.012,.04,.057),night);
          col=mix(col,shallows,edge*.61);
          col*=.63+.37*smoothstep(0.,.48,depth);
          float spark=smoothstep(.91,.99,wave)*smoothstep(.6,1.35,wind);
          col+=vec3(.42,.51,.52)*spark*(1.-night)*(.32+stream);
          float foam=1.-smoothstep(.01,.18,abs(depth-.37-.11*wind));
          col+=vec3(.26,.38,.36)*foam*smoothstep(.37,.97,wave)*(.88-.68*night);
          if(gleam>.01){
            vec2 delta=q-cape;
            float arc=abs(delta.x+.97*sin(delta.y*.31+clock*.76)+wave*.44);
            float gleamLine=(1.-smoothstep(.12,2.7,arc))*(1.-smoothstep(4.,14.,abs(delta.y)));
            float converge=length(delta)-mix(9.,.5,watch);
            float crest=1.-smoothstep(.04,.64,abs(converge+.15*wind));
            float light=gleamLine*(.4+.92*smoothstep(-.35,.93,wave))+crest*smoothstep(0.,.24,watch);
            col+=vec3(.87,1.,1.)*light*gleam*smoothstep(.05,.86,depth);
          }
          col*=.46+.54*smoothstep(11.,15.,abs(q.y)+max(0.,abs(q.x-128.)-6.));
          col=mix(col,skyTint,smoothstep(42.,190.,dist)*(.57+veil*.34));
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    },
  })
  // Reflector defaults to a half-float target. Fall back to an 8-bit
  // attachment on devices without renderable half floats.
  mirror.name = 'AlpineWater'
  mirror.rotation.x = -Math.PI / 2
  mirror.position.set(178, waterline, 30)
  parent.add(mirror)
  const uniforms = (mirror.material as T.ShaderMaterial).uniforms
  const renderMirror = mirror.onBeforeRender.bind(mirror)
  const bounds = new T.Box3(new T.Vector3(115, waterY, -53), new T.Vector3(233, waterY + 1, 108))
  const frustum = new T.Frustum(),
    clip = new T.Matrix4()
  mirror.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
    const dist = Math.hypot(camera.position.x - 184, camera.position.z - 63)
    const strength = 1 - T.MathUtils.smoothstep(dist, 85, 132)
    uniforms.strength.value = 0
    if (!strength || camera.position.y <= mirror.position.y) return
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    if (!frustum.intersectsBox(bounds)) return
    const target = mirror.getRenderTarget()
    if (
      !renderer.extensions.has('EXT_color_buffer_float') &&
      !renderer.extensions.has('EXT_color_buffer_half_float')
    ) {
      target.texture.type = T.UnsignedByteType
    }
    const aspect = renderer.domElement.width / renderer.domElement.height
    const width = Math.max(1, Math.round(Math.min(896, renderer.domElement.width, 580 * Math.sqrt(aspect))))
    target.setSize(width, Math.max(1, Math.min(896, Math.round(width / aspect))))
    renderMirror(renderer, scene, camera, geometry, material, group)
    uniforms.strength.value = strength
  }
  const clouds = valleyMist(parent, env)
  const companions = lakeCompanions(parent)
  const blossoms = distantFlowers(parent, env)
  return (t: number, camera: T.Camera) => {
    companions(t, camera, !journey.cruising)
    clouds(t, camera)
    blossoms()
    uniforms.clock.value = t
    uniforms.night.value = env.night
    const observing = journey.revisit.watching === 'lake'
    uniforms.gleam.value = +(observing || (journey.revisit.hour === cards.lake.hour && journey.data.opened.includes('lake')))
    uniforms.watch.value = observing ? journey.revisit.elapsed / watchSeconds : 0
    uniforms.rain.value = env.rain
    uniforms.twilight.value = env.sunset + env.dawn
    uniforms.veil.value = env.mist + env.rain * 0.5 + env.snow * 0.7
    uniforms.skyTint.value.setHex(0xc1e1ed).multiplyScalar(1 - 0.88 * env.night - 0.37 * env.sunset)
  }
}

// One softened noise map for drifting banks of cloud. The height of the vapour
// is independent of the camera and each patch thins out as the viewer enters it.
function valleyMist(parent: T.Group, env: Atmos) {
  const source = document.createElement('canvas')
  source.width = 256
  source.height = 96
  const ctx = source.getContext('2d')!
  const data = ctx.createImageData(256, 96)
  for (let j = 0; j < 96; j++) {
    for (let i = 0; i < 256; i++) {
      const u = i / 128 - 1,
        v = j / 48 - 1
      const f =
        noise(u * 4, v * 3) +
        0.42 * noise(u * 9, v * 7) +
        0.26 * noise(u * 22, v * 11) +
        0.09 * noise(u * 53, v * 36)
      const fade = Math.max(0, 1 - u * u - v * v)
      data.data.set(
        [255, 255, 255, Math.round(255 * fade * fade * T.MathUtils.smoothstep(f, 0.26, 1.15))],
        4 * (j * 256 + i),
      )
    }
  }
  ctx.putImageData(data, 0, 0)
  const map = new T.CanvasTexture(source)
  const wisps = [
    [146, 25, 6, 65, 18],
    [168, 24, 4, 56, 13],
    [192, 21, 6, 55, 23],
    [203, 34, 3, 32, 10],
    [149, 62, 2, 35, 9],
    [168, 76, 1, 21, 5],
    [198, 67, 1.5, 26, 6],
    [213, 54, 3, 34, 11],
    [226, 82, 2.8, 45, 9],
    [180, 107, 3, 45, 14],
    [202, 104, 2.6, 48, 10],
    [154, 35, 10, 84, 19],
    [144, 85, 3, 36, 8],
    [146, 44, 3, 49, 10],
  ].map(([x, z, h, w, d]) => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false }))
    sprite.scale.set(w, d, 1)
    parent.add(sprite)
    return { x, z, h, sprite }
  })
  const tone = new T.Color()
  return (t: number, camera: T.Camera) => {
    tone.setRGB(
      1 - 0.77 * env.night,
      1 - 0.34 * env.sunset - 0.69 * env.night,
      1 - 0.59 * env.sunset - 0.46 * env.night,
    )
    for (const [i, { x, z, h, sprite }] of wisps.entries()) {
      sprite.position.set(
        x + 4 * Math.sin(t * 0.048 + i * 2),
        waterY + h + Math.sin(t * 0.21 + i) * 0.45,
        z + 2 * Math.cos(t * 0.09 + i),
      )
      const fade = T.MathUtils.smoothstep(camera.position.distanceTo(sprite.position), 8, 23)
      sprite.material.color.copy(tone)
      sprite.material.opacity =
        (0.31 + 0.4 * env.mist + 0.093 * env.dawn - 0.18 * env.night) *
        fade *
        (0.91 + 0.09 * Math.cos(i + t * 0.18))
    }
  }
}

// The detailed grass patches fade out at 46 m. Keep a fine stipple of flowers
// visible on distant banks, including their reflections and the aerial view.
function distantFlowers(parent: T.Group, env: Atmos) {
  const rand = random(831)
  const points: number[] = [],
    colors: number[] = []
  const palette = [0xfff7e1, 0xffc948, 0xffef74, 0xffa1ab, 0xff9c9c, 0xc4a6f8].map((c) => new T.Color(c))
  for (let i = 0; i < 52000; i++) {
    const x = 136 + rand() * 100,
      z = 20 + rand() * 90
    const d = shore(x, z)
    if (d < 0.48 || d > 7 || noise(x * 0.23, z * 0.23) * 0.68 + rand() * 0.64 < 0.59) continue
    points.push(x, ground(x, z) + 0.24 + rand() * 0.17, z)
    const c = palette[Math.floor(rand() * palette.length)]
    colors.push(c.r, c.g, c.b)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const mat = new T.PointsMaterial({ size: 0.31, vertexColors: true, transparent: true, depthWrite: false })
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying float attenuation;\n' +
      s.vertexShader
        .replace(
          '#include <project_vertex>',
          `
      #include <project_vertex>
      float d=length(mvPosition.xyz);
      attenuation=smoothstep(24.,42.,d)*(1.-smoothstep(83.,134.,d));`,
        )
        .replace(
          '#include <logdepthbuf_vertex>',
          `
      gl_PointSize=clamp(gl_PointSize,1.,4.);
      #include <logdepthbuf_vertex>`,
        )
    s.fragmentShader =
      'varying float attenuation;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      diffuseColor.a*=attenuation*(1.-smoothstep(.08,.5,distance(gl_PointCoord,vec2(.5))));
      if(diffuseColor.a<.04)discard;`,
      )
  }
  parent.add(new T.Points(geo, mat))
  return () => mat.color.setScalar(1 - 0.83 * env.night - 0.36 * env.rain - 0.24 * env.sunset - 0.22 * env.snow)
}
