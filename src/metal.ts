import * as T from 'three'
import { v, cos, sin, tau, normal } from './math'
import { Walker } from './walk'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const iron = 0x483939,
  copper = 0x994f2c,
  gold = 0xd59146,
  steel = 0x81716a,
  dark = 0x2e282c,
  red = 0x8d3220
const up = v(0, 1)
const surface = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.54, metalness: 0.27 })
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
  diffuseColor.rgb*=.69+.26*grit+.2*ox+.14*stripe;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.27,.21),.27*smoothstep(.74,1.,ox));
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
const upper = assembly((add) => {
  add(cyl(0.47, 1, 0.36), iron, 0, 0.5)
  add(cyl(0.49, 0.4, 0.46), red, 0, 0.62)
  for (const y of [0.13, 0.36, 0.44, 0.78, 0.88])
    add(cyl(0.51, 0.04), y === 0.44 || y === 0.78 ? gold : copper, 0, y)
  for (const s of [-1, 1]) {
    add(cyl(0.083, 0.81), gold, s * 0.47, 0.5)
    add(cyl(0.18, 0.54), steel, s * 0.47, 0.43)
    add(cyl(0.19, 0.052), copper, s * 0.47, 0.7)
    add(box(0.24, 0.7, 0.14), copper, 0, 0.5, s * 0.46)
    for (let j = 0; j < 4; j++) add(sphere(0.055), gold, 0, 0.24 + j * 0.18, s * 0.55)
  }
})
const shin = assembly((add) => {
  add(cyl(0.34, 1, 0.21), steel, 0, 0.5)
  add(cyl(0.41, 0.42, 0.34), copper, 0, 0.76)
  for (const y of [0.18, 0.51, 0.61, 0.86])
    add(cyl(y > 0.4 ? 0.42 : 0.33, 0.05), y === 0.61 ? gold : iron, 0, y)
  for (const s of [-1, 1]) {
    add(cyl(0.08, 0.89), gold, s * 0.38, 0.5)
    add(cyl(0.13, 0.56), iron, s * 0.38, 0.64)
    add(cyl(0.15, 0.05), copper, s * 0.38, 0.34)
  }
})
const joint = assembly((add) => {
  const turn = Math.PI / 2
  add(sphere(0.58), dark)
  add(cyl(0.56, 1.03), copper, 0, 0, 0, turn)
  for (const s of [-1, 1]) {
    add(cyl(0.47, 0.12), iron, 0, 0, s * 0.535, turn)
    add(ring(0.41, 0.043), gold, 0, 0, s * 0.6)
    add(cyl(0.24, 0.2, 0.24, 8), gold, 0, 0, s * 0.6, turn)
    add(cyl(0.145, 0.24, 0.145, 6), steel, 0, 0, s * 0.63, turn)
    for (let i = 0; i < 8; i++)
      add(sphere(0.04), gold, 0.327 * cos((i * tau) / 8), 0.327 * sin((i * tau) / 8), s * 0.61)
  }
})
const shoe = assembly((add) => {
  add(cyl(0.48, 0.4, 0.71), iron, 0, 0.31)
  add(cyl(0.63, 0.14, 0.68), gold, 0, 0.31)
  add(sphere(0.44), copper, 0, 0.53)
  for (const a of [-0.72, 0, 0.72, Math.PI]) {
    const dx = cos(a),
      dz = sin(a),
      l = a > 3 ? 0.69 : 1
    add(box(0.91 * l, 0.33, 0.38), copper, 0.77 * l * dx, 0.23, 0.77 * l * dz, 0, -a)
    add(box(0.42, 0.3, 0.32), dark, 1.23 * l * dx, 0.15, 1.23 * l * dz, 0, -a)
    add(sphere(0.21), gold, 0.82 * l * dx, 0.25, 0.82 * l * dz)
  }
})
const piston = assembly((add) => {
  add(cyl(0.156, 0.055), steel)
  add(cyl(0.166, 0.05), gold, 0, 1, 0)
  add(cyl(0.09, 1), gold, 0, 0.5)
  add(cyl(0.165, 0.55), iron, 0, 0.725)
  add(cyl(0.18, 0.09), copper, 0, 0.48)
})
export function rig(scene: T.Scene, hull: T.Group, walker: Walker) {
  const wheels = [
    [-0.84, 0.26, 4.42, 1.02],
    [0.17, -3.38, -4.37, 0.87],
    [-2.1, -0.84, 4.48, 0.51],
  ].map(([x, y, z, k]) => {
    const g = wheel()
    g.position.set(x, y, z)
    g.scale.setScalar(k)
    g.rotation.y = z < 0 ? Math.PI : 0
    hull.add(g)
    return g
  })
  const legs = walker.feet.map(({ s, f }) => {
    const parts = [
      joint.clone(),
      upper.clone(),
      joint.clone(),
      shin.clone(),
      shoe.clone(),
      piston.clone(),
      piston.clone(),
    ]
    scene.add(...parts)
    parts[0].scale.setScalar(1.29)
    return { parts, anchor: v(f === 1 ? 2.73 : -2.13, -6.93, s * (f === 1 ? 1.52 : 2.06)) }
  })
  function bar(o: T.Mesh, a: T.Vector3, b: T.Vector3) {
    const vec = b.clone().sub(a)
    o.position.copy(a)
    o.scale.y = vec.length()
    o.quaternion.setFromUnitVectors(up, vec.normalize())
  }
  return (t: number) => {
    const { position, heading, phase, speed } = walker
    hull.position.copy(position)
    hull.position.y = walker.y + 0.036 * sin(t * 1.8)
    hull.rotation.set(0.026 * sin(tau * phase) * speed, heading, 0.022 * cos(tau * phase * 2) * speed, 'YXZ')
    wheels.forEach((o, i) => (o.rotation.z = (i === 2 ? 1.6 : -0.65) * (t + phase * 1.7)))
    hull.updateMatrixWorld()
    walker.feet.forEach(({ position: p, s, f }, i) => {
      const {
        parts: [hip, thigh, knee, lower, foot, rod, brace],
        anchor,
      } = legs[i]
      const a = anchor.clone().applyMatrix4(hull.matrixWorld),
        b = p.clone().add(v(0, 0.59))
      const axis = b.clone().sub(a),
        len = axis.length()
      axis.normalize()
      const pole = v(-0.95, 0, s * 0.65).applyAxisAngle(up, heading)
      pole.addScaledVector(axis, -pole.dot(axis)).normalize()
      const k = a
        .clone()
        .lerp(b, 0.47)
        .addScaledVector(pole, Math.sqrt(Math.max(0.18, 3.49 ** 2 - len ** 2 / 4)))
      hip.position.copy(a)
      knee.position.copy(k)
      hip.rotation.y = knee.rotation.y = heading
      foot.position.copy(p)
      foot.quaternion
        .setFromUnitVectors(up, normal(p.x, p.z))
        .multiply(new T.Quaternion().setFromAxisAngle(up, heading - s * 0.16))
      bar(thigh, k, a)
      bar(lower, b, k)
      const side = v(0, 0, 0.43 * s).applyAxisAngle(up, heading)
      bar(rod, b.clone().lerp(k, 0.24).add(side), a.clone().lerp(k, 0.32).add(side))
      bar(brace, k.clone().add(side), a.clone().add(v(-f * 0.91, 0.14, s * 0.4).applyAxisAngle(up, heading)))
    })
  }
}
