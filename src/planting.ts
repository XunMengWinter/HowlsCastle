import * as T from 'three'
import type { Atmos } from './sky'
import { cos, sin, tau } from './math'

// One tuft of staggered stalks. The lighter shoulders of each ear catch the dusk light.
function stalks() {
  const points: number[] = [], colors: number[] = []
  const vertex = (x: number, y: number, z: number, l: number) => {
    points.push(x, y, z)
    colors.push(l, l * (.83 + .17 * l), l * .78)
  }
  for (let i = 0; i < 5; i++) {
    const a = i * tau / 5, x = cos(a) * .33, z = sin(a) * .33
    const y = .21 + .031 * i
    vertex(x * .5 + z * .22, -.55, z * .5 - x * .22, .26)
    vertex(x * .5 - z * .22, -.55, z * .5 + x * .22, .26)
    vertex(x, y + .01, z, .99)
    vertex(x * .84, y - .13, z * .84, .78)
    vertex(x + z * .14, y, z - x * .14, 1.04)
    vertex(x - z * .14, y, z + x * .14, 1.05)
    vertex(x + z * .14, y, z - x * .14, 1.04)
    vertex(x - z * .14, y, z + x * .14, 1.05)
    vertex(x * 1.34, y + .23, z * 1.34, 1.48)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geo
}

function needles() {
  const points: number[] = [], colors: number[] = []
  function tip(i: number, inner: boolean) {
    const a = i * tau / 18
    const r = (i % 2 ? .75 : 1) + .07 * cos(3 * a)
    points.push(cos(a) * r, inner ? -.29 : -.49 + sin(a * 5) * .043, sin(a) * r)
    const tone = inner ? .74 : 1.06 + .2 * sin(2 * a)
    colors.push(tone, tone, tone)
  }
  for (let i = 0; i < 18; i++) {
    tip(i + 1, !((i + 1) % 2))
    tip(i, !(i % 2))
    points.push(.03, .52, -.05)
    colors.push(1.42, 1.39, 1.28)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

function fern() {
  const points: number[] = []
  for (let j = 0; j < 5; j++) {
    const a = tau * j / 5
    const at = (u: number, side: number) => {
      const h = (.56 + j * .073) * sin(u * 1.95)
      points.push(u * cos(a) + side * sin(a), h - Math.abs(side) * .5, u * sin(a) - side * cos(a))
    }
    for (let i = 0; i < 5; i++) {
      for (const sign of [-1, 1]) {
        const t = i * .17
        at(t, 0)
        at(t + .31, sign * (.16 - t * .12))
        at(t + .19, -sign * .018)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.computeVertexNormals()
  return geo
}

// The follow camera can retreat into the forest when the group fans out.
// Clear near branches only while tracking, including the frozen K shot.
export const walkClearance = { value: 0 }

// Fade only the branches on the sightline instead of moving whole trees below the ground.
// Dither the cutout so the opaque foliage still writes depth in the reflection pass.
export function sightline(shader: T.WebGLProgramParametersWithUniforms, anchor: { value: T.Vector3 }) {
  shader.uniforms.anchor = anchor
  shader.uniforms.walkClearance = walkClearance
  shader.vertexShader = 'uniform float walkClearance; uniform vec3 anchor; varying float coverage;\n' + shader.vertexShader.replace(
    '#include <project_vertex>', `
    vec3 treePos=instanceMatrix[3].xyz;
    vec3 sight=anchor-cameraPosition;
    float reach=dot(sight,sight);
    float u=clamp(dot(treePos-cameraPosition,sight)/max(.01,reach),0.,1.);
    float gap=distance(treePos,cameraPosition+sight*u);
    float width=length(instanceMatrix[0].xyz);
    coverage=mix(.06,1.,smoothstep(width*.42,width+4.,gap));
    if(reach>8100.) coverage=smoothstep(width*.9,width+3.,distance(treePos,cameraPosition));
    coverage*=smoothstep(.3,3.,distance(treePos,cameraPosition)-width);
    if(walkClearance>0.){
      float d=distance(treePos.xz,cameraPosition.xz)-width;
      coverage*=smoothstep(walkClearance-1.,walkClearance+1.5,d);
    }
    #include <project_vertex>
  `)
  shader.fragmentShader = 'varying float coverage;\n' + shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>', `
    #include <clipping_planes_fragment>
    if(coverage<.999 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>coverage) discard;
  `)
}

export function workshop(parent: T.Group, clock: { value: number }, anchor: { value: T.Vector3 }) {
  const shapes = {
    stalk: stalks(), fir: needles(), fern: fern(), crown: new T.IcosahedronGeometry(1, 1),
    trunk: new T.CylinderGeometry(.78, 1, 1, 7),
    box: new T.BoxGeometry(), stone: new T.DodecahedronGeometry(1),
    cone: new T.ConeGeometry(1, 1, 9), post: new T.CylinderGeometry(.78, 1, 1, 10),
    drum: new T.CylinderGeometry(1, 1, 1, 20), hoop: new T.TorusGeometry(1, .028, 5, 24),
    lamp: new T.IcosahedronGeometry(1), window: new T.BoxGeometry(),
    cap: new T.LatheGeometry([[0,-.12],[.62,-.14],[1,-.025],[.96,.12],[.74,.45],[.4,.67],[0,.73]]
      .map(([x,y]) => new T.Vector2(x,y)), 10),
  }
  type Shape = keyof typeof shapes
  const parts = new Map<Shape, { matrix: T.Matrix4, color: T.Color }[]>()
  const dummy = new T.Object3D()
  const dusk = { value: 0 }, night = { value: 0 }, wet = { value: 0 }
  function add(shape: Shape, color: number, x: number, y: number, z: number,
    w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.updateMatrix()
    if (!parts.has(shape)) parts.set(shape, [])
    parts.get(shape)!.push({ matrix: dummy.matrix.clone(), color: new T.Color(color) })
  }
  function finish() {
    const diffuse = new T.MeshLambertMaterial()
    const grass = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
    grass.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { clock, dusk, night, wet })
      s.vertexShader = 'uniform float clock, dusk, night, wet;\n' + s.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed=position;
        vec2 p=instanceMatrix[3].xz;
        float wave=sin(dot(p,vec2(.31,.09))-clock*2.1)+.42*sin(p.y*.68-clock*3.2);
        float ear=max(0.,position.y+.55);
        vColor.rgb*=vec3(1.+.13*dusk,1.-.41*dusk,1.-.43*dusk)*(.89+.08*wave)*(1.-wet*.32);
        vColor.rgb=mix(vColor.rgb,vec3(.048,.063,.098)*(.7+.46*ear),night);
        vColor.rgb+=vec3(.51,.34,.073)*dusk*smoothstep(.27,.52,position.y)*(.61+.27*wave);
      `).replace('#include <project_vertex>', `
        // Bend along one world axis, even when individual clumps are rotated.
        vec4 stem=instanceMatrix*vec4(transformed,1.);
        stem.x+=(.12+.13*wave+.1*dusk)*ear*ear;
        vec4 mvPosition=modelViewMatrix*stem;
        gl_Position=projectionMatrix*mvPosition;
      `)
    }
    const foliage = (tinted: boolean) => {
      const mat = new T.MeshLambertMaterial({ vertexColors: tinted, side: T.DoubleSide })
      mat.onBeforeCompile = (s) => {
        sightline(s, anchor)
        s.uniforms.clock = clock
        s.vertexShader = 'uniform float clock;\n' + s.vertexShader.replace('#include <begin_vertex>', `
          vec3 transformed=position;
          vec3 seed=instanceMatrix[3].xyz;
          transformed.x+=sin(clock*1.41+seed.x*.3+seed.z*.15)*.035*(position.y+.55);
          transformed.z+=.019*cos(seed.z+clock*1.79+position.x*3.);
        `)
      }
      return mat
    }
    const fungi = new T.MeshLambertMaterial()
    fungi.onBeforeCompile = (s) => {
      s.uniforms.night = night
      s.vertexShader = 'varying vec3 capPos;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncapPos=position;')
      s.fragmentShader = 'varying vec3 capPos; uniform float night;\n' + s.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float spot=1.-smoothstep(.095,.15,length(fract(capPos.xz*2.7)-.5));
        float rim=1.-smoothstep(.02,.23,abs(capPos.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,1.,.71),max(.41*rim,spot*.83));
        totalEmissiveRadiance+=diffuseColor.rgb*(.08+night*(.71+.61*rim));
      `)
    }
    const lamp = new T.MeshBasicMaterial(), windows = new T.MeshLambertMaterial()
    const leaves = foliage(false), pine = foliage(true)
    for (const [key, items] of parts) {
      const material = key === 'lamp' ? lamp : key === 'window' ? windows : key === 'stalk' ? grass :
        key === 'cap' ? fungi : key === 'fir' ? pine :
        key === 'trunk' || key === 'fern' || key === 'crown' ? leaves : diffuse
      const batch = new T.InstancedMesh(shapes[key], material, items.length)
      batch.name = key
      items.forEach(({ matrix, color }, i) => {
        batch.setMatrixAt(i, matrix)
        batch.setColorAt(i, color)
      })
      batch.receiveShadow = true
      if (key === 'stalk' || key === 'fern') batch.layers.set(1)
      parent.add(batch)
    }
    parts.clear()
    return (env: Atmos) => {
      dusk.value = env.sunset
      night.value = env.night
      wet.value = env.rain
      windows.emissive.setRGB(1, .48, .12).multiplyScalar(.12 + env.night * 1.1 + env.sunset * .49)
      lamp.color.setScalar(.75 + env.night * .68)
    }
  }
  return { add, finish }
}
export type Add = ReturnType<typeof workshop>['add']
