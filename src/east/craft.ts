import * as T from 'three'
import { v } from '../math'

const shapes = {
  box: new T.BoxGeometry(),
  beam: new T.CylinderGeometry(0.43, 0.54, 1, 8),
  pole: new T.CylinderGeometry(0.5, 0.5, 1, 16),
  spire: new T.ConeGeometry(0.5, 1, 12),
  drum: new T.CylinderGeometry(0.465, 0.5, 1, 24),
  ball: new T.SphereGeometry(0.5, 12, 8),
  stone: new T.DodecahedronGeometry(0.5, 0),
  pane: new T.BoxGeometry(),
  light: new T.SphereGeometry(0.5, 10, 8),
  halo: new T.CylinderGeometry(0.5, 0.5, 1, 18),
}
type Shape = keyof typeof shapes
const up = v(0, 1, 0)

// A district is batched independently. The frame transform allows the
// windows, roof and protections of every building to share one orientation.
export class Craft {
  private origin = new T.Matrix4()
  private dummy = new T.Object3D()
  private items = new Map<Shape, { matrix: T.Matrix4; color: T.Color }[]>()
  at(x = 0, y = 0, z = 0, yaw = 0) {
    this.origin.makeRotationY(yaw).setPosition(x, y, z)
  }
  private post(kind: Shape, color: number) {
    if (!this.items.has(kind)) this.items.set(kind, [])
    this.dummy.updateMatrix()
    this.items
      .get(kind)!
      .push({ matrix: this.dummy.matrix.clone().premultiply(this.origin), color: new T.Color(color) })
  }
  piece(
    kind: Shape,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
    yaw = 0,
    pitch = 0,
  ) {
    this.dummy.position.set(x, y, z)
    this.dummy.scale.set(w, h, d)
    this.dummy.rotation.set(pitch, yaw, roll, 'YXZ')
    this.post(kind, color)
  }
  box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
    yaw = 0,
    pitch = 0,
  ) {
    this.piece('box', color, x, y, z, w, h, d, roll, yaw, pitch)
  }
  rod(color: number, a: T.Vector3, b: T.Vector3, width: number, square = false) {
    const unit = b.clone().sub(a)
    this.dummy.position.lerpVectors(a, b, 0.5)
    this.dummy.scale.set(width, unit.length(), width)
    this.dummy.quaternion.setFromUnitVectors(up, unit.normalize())
    this.post(square ? 'box' : 'beam', color)
  }
  bake(parent: T.Group, name: string, subject?: { value: T.Vector3 }) {
    const paint = new T.MeshLambertMaterial()
    const glow = new T.MeshBasicMaterial()
    paint.customProgramCacheKey = () => (subject ? 'cherry-bark' : 'coastal-paint')
    // Brush marks use world coordinates so the grain continues over the
    // separate planks, the stone door surrounds and the edge of a roof.
    paint.onBeforeCompile = (s) => {
      if (subject) s.uniforms.subject = subject
      s.vertexShader =
        'varying vec3 brushPos;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nbrushPos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;',
        )
      s.fragmentShader =
        `
        varying vec3 brushPos;
        uniform vec3 subject;
        float chips(vec2 uv){
          vec3 q=fract(vec3(uv.xyx)*.1031);
          q+=dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
      ` +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        ${
          subject
            ? `
        vec3 sight=subject-cameraPosition;
        vec3 point=brushPos-cameraPosition;
        float u=clamp(dot(point,sight)/max(.01,dot(sight,sight)),0.,1.);
        float gap=length(point-sight*u);
        // Remove only branches between the eye and the castle. Keep
        // wood at the subject and behind it intact, including in photos.
        float coverage=max(smoothstep(3.5+5.*u,5.4+6.*u,gap),smoothstep(.74,.91,u));
        coverage*=smoothstep(1.6,3.5,length(point));
        if(coverage<.999 && chips(floor(gl_FragCoord.xy))>coverage)discard;
        `
            : ''
        }
        vec2 xy=vec2(brushPos.x+.8*brushPos.z,brushPos.y+.36*brushPos.z);
        float pigment=chips(floor(xy*vec2(4.5,17.)));
        float stroke=chips(floor(xy*vec2(1.23,6.)));
        float fade=1.-smoothstep(28.,105.,distance(brushPos,cameraPosition));
        diffuseColor.rgb*=1.-fade*(.19*pigment+.095*stroke);
      `,
        )
    }
    if (subject) {
      // Lantern cores must fade with the wire and caps on a close fly-by.
      glow.onBeforeCompile = paint.onBeforeCompile
      glow.customProgramCacheKey = () => 'cherry-lights'
    }
    const interior = { value: 0 }
    const pane = new T.MeshBasicMaterial()
    pane.onBeforeCompile = (s) => {
      s.uniforms.interior = interior
      s.vertexShader =
        'varying vec3 glassPos;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nglassPos=position;')
      s.fragmentShader =
        'varying vec3 glassPos; uniform float interior;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>
          float gleam=smoothstep(.28,.42,fract(glassPos.y+.43*(glassPos.x+glassPos.z)));
          vec3 pane=mix(vec3(.048,.113,.155),vec3(.24,.41,.48),glassPos.y+.55)+.092*gleam;
          diffuseColor.rgb=mix(pane,diffuseColor.rgb*1.46,.17+.83*interior);
        `,
        )
    }
    for (const [kind, list] of this.items) {
      const emissive = kind === 'pane' || kind === 'light' || kind === 'halo'
      const mesh = new T.InstancedMesh(
        shapes[kind],
        kind === 'pane' ? pane : emissive ? glow : paint,
        list.length,
      )
      mesh.name = name + '-' + kind
      list.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      })
      mesh.castShadow = mesh.receiveShadow = !emissive
      parent.add(mesh)
    }
    this.items.clear()
    return (night: number, dusk: number) => {
      interior.value = Math.min(1, night + 0.79 * dusk)
      glow.color.setScalar(0.76 + night * 1.4 + dusk * 0.45)
    }
  }
}

let glowMap: T.CanvasTexture | undefined
export function bloom(color: number, size: number, x: number, y: number, z: number) {
  if (!glowMap) {
    const c = document.createElement('canvas')
    c.width = c.height = 96
    const ctx = c.getContext('2d')!,
      gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(0.2, '#fff8')
    gradient.addColorStop(0.55, '#fff2')
    gradient.addColorStop(1, '#fff0')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 96, 96)
    glowMap = new T.CanvasTexture(c)
  }
  const spot = new T.Sprite(
    new T.SpriteMaterial({
      color,
      map: glowMap,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  spot.position.set(x, y, z)
  spot.scale.setScalar(size)
  return spot
}
