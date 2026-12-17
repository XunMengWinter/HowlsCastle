import * as T from 'three'
import { v, cos, sin, tau } from './math.ts'
import { mount, unit } from './chassis.ts'
import { bindLegs } from './legs.ts'
import type { Walker } from './walk.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const iron = 0x39373e,
  copper = 0x775141,
  gold = 0xc4965e,
  dark = 0x2e282c
const surface = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.47, metalness: 0.48 })
// Scratches and oxidised irregularities stay attached to the local surface.
surface.onBeforeCompile = (s) => {
  s.vertexShader =
    'varying vec3 objectPos;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nobjectPos=position;')
  s.fragmentShader =
    `
 varying vec3 objectPos;
 float speckle(vec3 p){
   vec3 k=fract(floor(p)*vec3(.1731,.1529,.2041));
   k+=dot(k,k.zxy+33.33);
   return fract((k.x+k.y)*k.z);
 }
 ` +
    s.fragmentShader.replace(
      '#include <color_fragment>',
      `
  #include <color_fragment>
  vec3 p=objectPos*vec3(1.,2.,1.);
  float grit=speckle(p*83.);
  float ox=speckle(p*16.+.7*grit);
  float stripe=speckle(vec3(floor(p.y*90.)));
  diffuseColor.rgb*=.76+.16*grit+.19*ox+.09*stripe;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.27,.21),.18*smoothstep(.74,1.,ox));
 `,
    )
}
// Bake each rigid assembly into a single vertex-coloured mesh.
function assembly(
  build: (
    add: (
      geo: T.BufferGeometry,
      c: number,
      x?: number,
      y?: number,
      z?: number,
      rx?: number,
      ry?: number,
      rz?: number,
    ) => void,
  ) => void,
) {
  const parts: T.BufferGeometry[] = []
  build((g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    if (g.index) g = g.toNonIndexed()
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const data = new Float32Array(g.attributes.position.count * 3),
      color = new T.Color(c)
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i)
    g.setAttribute('color', new T.BufferAttribute(data, 3))
    parts.push(g)
  })
  const mesh = new T.Mesh(mergeGeometries(parts), surface)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
const cyl = (r: number, h: number, b = r, n = 16) => new T.CylinderGeometry(r, b, h, n)
const sphere = (r: number) => new T.SphereGeometry(r, 14, 9)
const box = (x: number, y: number, z: number) => new T.BoxGeometry(x, y, z)
const ring = (r: number, t: number) => new T.TorusGeometry(r, t, 7, 32)
function wheel() {
  return assembly((add) => {
    add(cyl(0.18, 1.6), dark, 0, 0, -0.78, Math.PI / 2)
    add(ring(0.91, 0.106), copper)
    add(ring(0.85, 0.033), gold, 0, 0, 0.081)
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24
      add(box(0.15, 0.14, 0.175), i % 3 ? copper : gold, cos(a) * 1.04, sin(a) * 1.04, 0, 0, 0, a)
      if (i % 3 === 0) {
        add(box(0.8, 0.125, 0.1), copper, cos(a) * 0.48, sin(a) * 0.48, 0, 0, 0, a)
        add(sphere(0.049), gold, cos(a) * 0.72, sin(a) * 0.72, 0.06)
      }
    }
    add(cyl(0.32, 0.27), iron, 0, 0, 0, Math.PI / 2)
    add(cyl(0.235, 0.31, 0.235, 8), gold, 0, 0, 0, Math.PI / 2)
    add(cyl(0.155, 0.39, 0.155, 6), copper, 0, 0, 0, Math.PI / 2)
  })
}
export function rig(mesh: T.SkinnedMesh, hull: T.Group, walker: Walker) {
  const wheels = [
    [0.1, -2.95, 3.81, 0.72],
    [1.6, -3.14, -3.34, 0.87],
    [-1.02, -2.6, 3.81, 0.43],
  ].map(([x, y, z, k]) => {
    const g = wheel()
    g.position.copy(mount(x, y, z))
    g.scale.setScalar(k * unit)
    g.rotation.y = z < 0 ? Math.PI : 0
    hull.add(g)
    return g
  })
  const animateLegs = bindLegs(mesh, hull, walker)
  return (t: number, state = walker) => {
    const { position, heading, phase, speed, flight, terrain: ground } = state
    hull.position.copy(position)
    hull.position.y = state.y + 0.036 * sin(t * 1.8)
    // Average the slope across the stance, not the small bumps below the centre.
    const { x, z } = position
    const slope = v(ground(x - 5, z) - ground(x + 5, z), 10, ground(x, z - 5) - ground(x, z + 5)).normalize()
    slope.lerp(v(0, 1), flight.tuck).normalize()
    hull.position.addScaledVector(slope, 8)
    hull.position.y -= 8
    hull.rotation.set(flight.bank + 0.014 * sin(tau * phase) * speed, heading,
      flight.pitch + 0.012 * cos(tau * phase * 2) * speed, 'YXZ')
    hull.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(v(0, 1), slope))
    wheels.forEach((o, i) => (o.rotation.z = (i === 2 ? 1.6 : -0.65) * (t + phase * 1.7)))
    hull.updateMatrixWorld()
    animateLegs(state)
  }
}
