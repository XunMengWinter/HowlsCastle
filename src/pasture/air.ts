import * as T from 'three'
import { cos, random, sin, tau, v } from '../math'
import { mount } from '../chassis'
import { beat, crossing, frame, modelMetres } from './layout'

function paintedSky(root: T.Group, image: T.Texture, skyMap: T.Texture) {
  image.wrapS = T.MirroredRepeatWrapping
  const mat = new T.ShaderMaterial({
    depthWrite: false,
    uniforms: { peaks: { value: image }, skyMap: { value: skyMap } },
    vertexShader: `
      varying vec2 coord;
      void main(){
        // Reproject onto a distant cyclorama behind the moving mist banks.
        coord=vec2(.5,1.-435./724.)+vec2(position.x/1340.,(position.y-12.)/724.)*(1800./1620.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D peaks, skyMap;
      varying vec2 coord;
      void main(){
        vec2 uv=coord;
        float sky=max(0.,uv.y-1.);
        uv.y=clamp(uv.y-sky-min(.05,sky),0.,1.);
        vec3 c=texture2D(peaks,uv).rgb;
        // Extend the zenith and lateral edges without reflecting peaks
        // above the frame when the viewer pulls back or turns a phone.
        float outer=max(0.,abs(uv.x-.5)-.5);
        vec3 air=mix(vec3(.893,.913,.93),vec3(.36,.71,.94),smoothstep(.59,.91,uv.y));
        c=mix(c,air,smoothstep(.0,.15,outer));
        vec2 overhead=vec2(.184+.812*uv.x,min(.997,.427+1.36*sky));
        vec3 high=sRGBTransferOETF(texture2D(skyMap,overhead)).rgb;
        vec3 blue=mix(vec3(.286,.645,.868),vec3(.128,.422,.756),smoothstep(.01,1.07,sky));
        float cumulus=smoothstep(.09,.96,high.r)*(1.-smoothstep(.32,.52,sky));
        vec3 extension=mix(blue,vec3(.47,.42,.38)+high*.59,cumulus);
        c=mix(c,extension,smoothstep(.0,.083,sky));
        c=mix(c,vec3(.88,.91,.85),.065+.22*(1.-smoothstep(.3,.88,coord.y)));
        gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
        #include <colorspace_fragment>
      }
    `,
  })
  const sky = new T.Mesh(new T.PlaneGeometry(6000, 6000), mat)
  sky.position.z = -1620
  sky.name = 'Summits'
  sky.renderOrder = -10
  root.add(sky)
}

// Luminous layers placed at different depths. Density evolves in the shader,
// while the bank centres drift independently across the valley.
function banks(parent: T.Group) {
  const rand = random(211)
  const texels = Uint8Array.from({ length: 256 * 256 }, () => rand() * 256)
  const tex = new T.DataTexture(texels, 256, 256, T.RedFormat)
  tex.magFilter = tex.minFilter = T.LinearFilter
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.needsUpdate = true
  const clock = { value: 0 }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { grains: { value: tex }, clock },
    vertexShader: `
      attribute vec3 details;
      varying vec2 local;
      varying vec3 bank;
      void main(){
        bank=details;
        local=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D grains;
      uniform float clock;
      varying vec2 local;
      varying vec3 bank;
      float n(vec2 p){return texture2D(grains,p/256.).r;}
      float fluff(vec2 p) {
        mat2 M=mat2(1.7,1.21,-1.21,1.7);
        float u=.51*n(p);
        p=M*p+7.;
        u+=.26*n(p);
        p=M*p-63.;
        u+=.14*n(p);
        p=M*p+vec2(sin(clock*3.),cos(clock*2.))*.63;
        u+=.064*n(p)+.026*n(M*p);
        return u;
      }
      void main(){
        float r=dot(local,local);
        if(r>1.) discard;
        vec2 p=local*vec2(bank.z,1.75)+vec2(bank.y-.61*sin(clock+bank.y),bank.y*.73-.19*cos(clock));
        float f=fluff(p);
        float alpha=smoothstep(.06,.62,.69-r+.98*(f-.5));
        float sun=smoothstep(-.27,.51,local.y*.52+local.x*.26+f-.5);
        vec3 fog=mix(vec3(.774,.818,.848),vec3(.998,.99,.946),sun);
        gl_FragColor=sRGBTransferEOTF(vec4(fog,alpha*bank.x));
        #include <colorspace_fragment>
      }
    `,
  })
  // Reference lens coordinates, screen-space extents, distance and density.
  const places = [
    [1120, -483, 958, 254, 1390, .67],
    [186, -416, 717, 178, 1360, .65],
    [394, -386, 381, 109, 1340, .43],
    [-72, 162, 413, 355, 1320, .78],
    [1457, 215, 470, 386, 1300, .91],
    [1073, -44, 548, 194, 1280, .51],
    [1260, 102, 685, 409, 1240, .58],
    [74, 53, 458, 292, 1170, .71],
    [1179, 352, 690, 325, 1090, .82],
    [905, 220, 627, 130, 955, .89],
    [203, 281, 710, 164, 908, .77],
    [871, 311, 661, 226, 880, .89],
    [750, 409, 637, 242, 790, .98],
    [1276, 462, 792, 356, 755, .92],
    [1060, 364, 590, 349, 694, .99],
    [72, 301, 489, 233, 636, .67],
    [830, 361, 481, 220, 519, .81],
    [1187, 422, 419, 305, 487, .81],
    [990, 320, 420, 271, 466, .76],
    [550, 342, 389, 188, 410, .68],
    [402, 391, 635, 324, 254, .33],
    [966, 439, 629, 142, 257, .21],
  ]
  const geo = new T.PlaneGeometry()
  const attributes = new T.InstancedBufferAttribute(new Float32Array(places.length * 3), 3)
  geo.setAttribute('details', attributes)
  const fog = new T.InstancedMesh(geo, mat, places.length)
  fog.name = 'ValleyClouds'
  fog.renderOrder = 2
  fog.frustumCulled = false
  const transform = new T.Object3D()
  parent.add(fog)
  places.forEach(([, , w, h, , opacity], i) => {
    attributes.setXYZ(i, opacity, rand() * 119, w / h * 1.32)
  })
  // One closer cloud crosses in front of the ridge but behind the farm.
  // It is fully opaque across the castle at the exact change of stride.
  const curtain = new T.Mesh(new T.PlaneGeometry(274, 177), new T.ShaderMaterial({
    uniforms: { clock, grains: { value: tex }, strength: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 local;
      void main(){
        local=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 local;
      uniform sampler2D grains;
      uniform float clock, strength;
      float n(vec2 p) {return texture2D(grains,p/256.).r;}
      void main() {
        vec2 q=local*vec2(6.7,4.6)+vec2(clock*1.7,clock*.27);
        float f=.51*n(q)+.26*n(q*2.13)+.13*n(q*4.39)+.065*n(q*8.36)+.035*n(q*16.23);
        float r=length(local*vec2(1.,1.13))-.24*(f-.5);
        float cloud=1.-smoothstep(.50,.9,r);
        vec3 c=mix(vec3(.745,.802,.831),vec3(.994,.987,.945),smoothstep(.18,.89,f+.31*local.y));
        gl_FragColor=sRGBTransferEOTF(vec4(c,cloud*strength));
        #include <colorspace_fragment>
      }`,
  }))
  curtain.name = 'PassingMist'
  curtain.renderOrder = 4
  parent.add(curtain)
  return (t: number) => {
    const offset = t - crossing
    curtain.visible = Math.abs(offset) < 4
    curtain.material.uniforms.strength.value = 1 - T.MathUtils.smoothstep(Math.abs(offset), 1.1, 4)
    curtain.position.set(-33 + offset * 40, 48 + 8 * sin(offset * 1.3), -226)
    clock.value = t * beat
    places.forEach(([u, y, w, h, d], i) => {
      const k = d / frame.lens
      const dx = 34 * sin(clock.value + i * 1.79)
      transform.position.set((u - 670 + dx) * k, frame.eye + (frame.horizon - y + 9 * sin(clock.value + i)) * k, -d)
      transform.scale.set(w * k, h * k, 1)
      transform.rotation.z = .095 * sin(i * 12.65)
      transform.updateMatrix()
      fog.setMatrixAt(i, transform.matrix)
    })
    fog.instanceMatrix.needsUpdate = true
  }
}

export function makePuff() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const rand = random(7232)
  const ctx = canvas.getContext('2d')!
  for (let i = 0; i < 83; i++) {
    const a = rand() * tau, r = rand() * 61
    const x = 96 + cos(a) * r, y = 96 + sin(a) * r
    const g = ctx.createRadialGradient(x, y, 0, x, y, 11 + rand() * 27)
    g.addColorStop(0, '#ffffff9b')
    g.addColorStop(1, '#ffffff00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 192, 192)
  }
  return new T.CanvasTexture(canvas)
}

export function atmosphere(parent: T.Group, image: T.Texture, hull: T.Group, puff: T.Texture, skyMap: T.Texture) {
  paintedSky(parent, image, skyMap)
  const clouds = banks(parent)
  const rand = random(142)
  const ports = [mount(-3.82, 6.87, -3.2), mount(-3.82, 6.87, 3.2),
    mount(-1.78, 7.97, -2.05), mount(-1.73, 7.77, .19)]
  const origin = ports.map(() => v())
  const steam = Array.from({ length: 76 }, (_, i) => {
    const material = new T.SpriteMaterial({
      map: puff, color: i % 4 < 2 ? 0x363736 : 0x707875,
      depthWrite: false, transparent: true,
    })
    const sprite = new T.Sprite(material)
    sprite.renderOrder = 1
    parent.add(sprite)
    return { sprite, phase: (Math.floor(i / 4) + rand() * .26) / 19, angle: rand() * tau }
  })
  return (t: number) => {
    clouds(t)
    ports.forEach((p, i) => origin[i].copy(p).applyMatrix4(hull.matrixWorld).multiplyScalar(modelMetres))
    steam.forEach(({ sprite, phase, angle }, i) => {
      const life = (t * 6 / 24 + phase) % 1
      sprite.position.copy(origin[i % 4])
      sprite.position.x += life * (41 + 5.1 * cos(angle + beat * t))
      sprite.position.y += life * (18 + 4.3 * sin(angle)) + Math.sqrt(life) * 4
      sprite.position.z += life * (sin(angle) * 5 - 6)
      sprite.scale.setScalar(3.8 + life * (12 + 6 * sin(angle)))
      sprite.material.rotation = angle + t * beat * 2
      sprite.material.opacity = (1 - life) ** 1.79 * .93
    })
  }
}
