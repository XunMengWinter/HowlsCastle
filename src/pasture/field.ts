import * as T from 'three'
import { cos, noise, random, sin } from '../math'
import { beat, hillside, modelMetres } from './layout'
import type { Walker } from '../walk'

// The long and short brush strokes use different spatial frequencies. Both
// sets of UVs stay fixed to the slope when the camera is moved.
export function pastureField(parent: T.Group, paint: T.Texture) {
  paint.wrapS = paint.wrapT = T.MirroredRepeatWrapping
  paint.anisotropy = 4
  const ground = new T.PlaneGeometry(470, 424, 384, 256).rotateX(-Math.PI / 2).translate(0, 0, -220)
  const p = ground.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i)
    const x = u + Math.sign(u) * .044 * Math.max(0, Math.abs(u) - 157) ** 2
    const z = p.getZ(i) > -9 ? -1 : p.getZ(i)
    p.setXYZ(i, x, hillside(x, z), z)
  }
  ground.computeVertexNormals()
  const wind = { value: 0 }
  const shade = { value: new T.Vector2() }
  const feet = { value: Array.from({ length: 4 }, () => new T.Vector3()) }
  const mat = new T.ShaderMaterial({
    uniforms: { paint: { value: paint }, wind, shade, feet },
    vertexShader: `
      varying vec3 P, N;
      void main(){
        P=position;
        N=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 P, N;
      uniform sampler2D paint;
      uniform float wind;
      uniform vec2 shade;
      uniform vec3 feet[4];
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1237,.0921,.1621));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float lump(vec2 p){
        vec2 s=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(s),hash(s+vec2(1,0)),f.x),mix(hash(s+vec2(0,1)),hash(s+1.),f.x),f.y);
      }
      float fadeSpot(vec2 delta,vec2 extent) {
        return 1.-smoothstep(.5,1.,length(delta/extent));
      }
      void main(){
        float x=P.x,d=-P.z;
        vec2 p=vec2(x,d);
        float hill=smoothstep(163.,245.,d);
        float broad=lump(p*vec2(.054,.082));
        float finger=lump(p*vec2(.24,.97));
        float ripple=lump(p*vec2(.7,3.));
        vec2 uv=vec2(x*.013,d*.009+P.y*.013+x*.002);
        uv+=.037*vec2(broad,sin(.102*x+.07*d))+.002*vec2(finger,ripple);
        vec3 wash=texture2D(paint,uv+vec2(.24,.51)).rgb;
        vec3 stroke=texture2D(paint,p*vec2(.022,.038)+.31+.051*broad).rgb;
        vec3 col=mix(wash,stroke,.33);
        col*=vec3(.955,.978,1.03);
        col+=vec3(.035,.036,.006)*(finger+.3*ripple-.59);
        // Moving sunlight follows the long axis of the wind.
        vec2 a=vec2(x*.018+d*.009-.17*sin(wind),d*.043+x*.010+.11*cos(wind));
        float cloud=lump(a)+lump(a*2.64)*.25;
        float belt=sin(d*.073+.78*sin(x*.069)+.013*x+sin(wind)*.42);
        float sunny=clamp(.43+1.28*(cloud-.55)+.34*belt+.12*finger,0.,1.);
        col=mix(col*vec3(.53,.73,.80),col*vec3(1.17,1.085,1.07),mix(.72,sunny,hill));
        vec3 lime=vec3(.855,.907,.46);
        float glint=smoothstep(.55,.86,broad+.065*sin(d*1.5)+.082*finger);
        col=mix(col,lime,glint*.28);
        col+=vec3(.055,.026,.008)*smoothstep(-20.,9.,x)*(1.-hill);
        float sweep=P.y+.172*x-.55*sin(.048*x+.66)-.4*broad;
        float roll=1.-smoothstep(1.4,7.8,abs(sweep-6.45));
        col*=1.-vec3(.18,.115,.014)*roll*smoothstep(154.,202.,d);
        col=mix(col,vec3(.77,.853,.568),.36*hill*(.36+sunny));
        col*=mix(vec3(.91,.95,.93),vec3(1.02,1.015,.92),smoothstep(-46.,-5.,x));
        col+=.087*(.5-ripple)*vec3(.8,1.,1.);
        col+=.035*sin(.132*d+.167*x+.6*sin(.23*x)+sin(wind)*.49);
        col*=.94+.18*dot(normalize(N),normalize(vec3(.9,.55,.3)));
        float veil=smoothstep(202.,335.,d)*(.112+.157*smoothstep(-53.,90.,x));
        col=mix(col,vec3(.76,.88,.81),veil);
        // Dusty tracks fan out between the yard and the low meadow.
        float fuzz=(broad-.5)*3.9+(finger-.5)*2.1+(ripple-.5)*.72;
        float lane=abs(d-(142.7-.32*x+2.*sin(.17*x))+fuzz);
        float yard=fadeSpot(p-vec2(-11.,141.),vec2(12.,11.));
        float trail=abs(x+12.+.28*(d-131.)+2.3*sin(d*.31)+fuzz);
        float path=(1.-smoothstep(1.2,3.35,lane))*(1.-smoothstep(9.,16.,x));
        path=max(path,(1.-smoothstep(1.,5.6,trail))*smoothstep(112.,128.,d)*(1.-smoothstep(143.,150.,d)));
        path=max(path,fadeSpot(p-vec2(-8.,119.),vec2(10.,7.))*.87);
        path=max(path,fadeSpot(p-vec2(1.,117.4),vec2(14.,3.6))*.68);
        path=max(path,fadeSpot(p-vec2(9.,140.),vec2(18.,3.4))*.54);
        path=max(path,yard*.57);
        path=max(path,fadeSpot(p-vec2(-15.,151.),vec2(11.,7.5))*.92);
        col=mix(col,mix(vec3(.72,.56,.37),vec3(.94,.84,.7),.3+.52*stroke.g+.21*finger),
          clamp(path*(.69+.37*ripple+.18*broad),0.,.96));
        float shadow=fadeSpot(p-vec2(-21.5,159.),vec2(16.8,9.8));
        shadow=max(shadow,fadeSpot(p-vec2(-42.,179.),vec2(11.,10.)));
        shadow=max(shadow,.64*fadeSpot(p-vec2(-49.,169.),vec2(22.,4.2)));
        float side=abs(d-158.+.28*(x+21.));
        float brim=(1.-smoothstep(.34,1.1,side/max(.18,(x+31.)*.89)))*smoothstep(-33.,-27.,x)*(1.-smoothstep(-23.,-20.,x));
        col*=1.-max(shadow,brim)*vec3(.54,.51,.39);
        vec2 walk=P.xz-shade;
        col*=1.-.31*fadeSpot(walk+vec2(18.,10.),vec2(48.,34.));
        for(int i=0;i<4;i++){
          vec3 off=P-feet[i];
          col*=1.-.52*fadeSpot(off.xz,vec2(6.1,4.3))*(1.-smoothstep(.2,4.6,abs(off.y)));
        }
        gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
        #include <colorspace_fragment>
      }
    `,
  })
  const land = new T.Mesh(ground, mat)
  land.name = 'PastureSlope'
  parent.add(land)
  limestone(parent)
  tuftedGrass(parent, wind)
  return (t: number, walker: Walker) => {
    wind.value = beat * t
    shade.value.set(walker.position.x, walker.position.z).multiplyScalar(modelMetres)
    walker.feet.forEach((foot, i) => feet.value[i].copy(foot.position).multiplyScalar(modelMetres))
  }
}

function limestone(parent: T.Group) {
  const rand = random(489)
  const stone = new T.IcosahedronGeometry(1, 0)
  const paint = new T.MeshLambertMaterial({ flatShading: true })
  const count = 1700
  const rocks = new T.InstancedMesh(stone, paint, count)
  const ref = new T.Object3D(), c = new T.Color()
  let idx = 0
  for (let n = 0; n < 145; n++) {
    const a = rand() * 263 - 140, b = n < 45 ? 299 + 18 * rand() : 192 + 110 * rand()
    for (let i = 0; i < 6 + rand() * 10 && idx < count; i++) {
      const x = a + rand() * 12, z = -b + 3 * rand()
      const size = .085 + rand() ** 4 * (i === 0 ? 1.83 : .76)
      ref.position.set(x, hillside(x, z) - size * .092, z)
      ref.scale.set(size * (1.1 + rand()), size * (.25 + rand() * .26), size)
      ref.rotation.set(rand() * .36, rand() * 3, rand() * .24 - .16)
      ref.updateMatrix()
      rocks.setMatrixAt(idx, ref.matrix)
      c.setHex([0xc9c9ae, 0xe3e1d1, 0x9ba58b, 0xb4bab0, 0x9d9d97][i % 5])
      rocks.setColorAt(idx++, c)
    }
  }
  rocks.count = idx
  rocks.name = 'RidgeStones'
  parent.add(rocks)
}

function tuftedGrass(parent: T.Group, wind: { value: number }) {
  const rand = random(441)
  const pos: number[] = [], tone: number[] = [], flex: number[] = []
  const c = new T.Color()
  function leaf(x: number, y: number, z: number, k: number, lit: number) {
    pos.push(x, y, z)
    tone.push(c.r * lit, c.g * lit, c.b * lit)
    flex.push(k)
  }
  for (let i = 0; i < 18500; i++) {
    const d = 22 + rand() ** 1.08 * 278
    const bx = (rand() - .5) * d * 1.1
    const patch = noise(bx * .19, d * .21)
    if (patch < .34 || Math.abs(d - (142.7 - .32 * bx + 2 * sin(.17 * bx))) < 2.1 && bx < 15) continue
    const flowers = i % 6 === 0 && patch > .55
    const size = .065 + rand() * (d > 183 ? .45 : .185)
    const light = .85 + rand() * .35
    for (let j = 0; j < 5; j++) {
      const x = bx + (rand() - .5) * size * 13, z = -d + (rand() - .5) * size * 4
      const y = hillside(x,z) - .009, h = size * (.58 + rand() * .71), w = .16 * h
      const tilt = h * (.32 + rand() * .44)
      c.setHex(i % 3 ? 0xb9d15b : 0x85a743)
      leaf(x - w, y, z, 0, .7 * light)
      leaf(x + w, y, z, 0, .72 * light)
      leaf(x + tilt, y + h, z, h, 1.36 * light)
      if (flowers && rand() > .34) {
        c.setHex(i % 4 === 0 ? 0xfff6be : i % 4 === 1 ? 0xeaf6ed : 0x95d4f1)
        leaf(x + tilt - w * 2, y + h, z, h, light)
        leaf(x + tilt, y + h * .71, z, h, .88)
        leaf(x + tilt + w * 2, y + h * 1.08, z, h, light)
      }
    }
  }
  // Distant clusters of small chalk-blue and white wildflowers.
  for (let i = 0; i < 360; i++) {
    const d = 52 + rand() * 255, x = (rand() - .5) * d * .92
    if (Math.abs(d-143+.33*x) < 5 || (d > 136 && d < 181 && x < -6)) continue
    const tone = [0xa9cdff, 0xdef4c4, 0xe9f1ff, 0xbee9eb][i % 4]
    const scale = d > 170 ? .32 : .119
    const len = 3 + rand() * 7
    for (let j = 0; j < 12; j++) {
      const u = x + rand() * len, z = -d + rand() * 2.4
      const y = hillside(u, z) + (.3 + .64 * rand()) * scale
      const s = (.21 + rand()) * scale
      c.setHex(tone)
      const slant = .27 * sin(i + j)
      for (let k = 0; k < 6; k++) {
        leaf(u, y, z, .2 * s, 1.06)
        for (const a of [k * 1.0472, (k + 1) * 1.0472]) {
          leaf(u + s * cos(a), y + s * (.52 * sin(a) + slant * cos(a)), z, .2 * s, .87 + .14 * sin(a))
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tone, 3))
  geo.setAttribute('flex', new T.Float32BufferAttribute(flex, 1))
  const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.uniforms.breeze = wind
    s.vertexShader = 'attribute float flex; uniform float breeze;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed=position;
      transformed.x+=flex*(.32*sin(.64*position.x+.23*position.z-breeze*9.)+.11*cos(17.*breeze+position.z));
    `)
  }
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'WindblownMeadow'
  parent.add(mesh)
}
