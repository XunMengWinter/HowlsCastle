import * as T from 'three'
import { gladePath } from './grove'
import type { SceneProgress } from './journey'
import { cos, ground, random, sin, tau, v } from './math'
import { cards } from './revisit'
import { gate } from './landmarks'
import { rotorAngle } from './village'

// Cut stone, a brass wind rose and the shadow of the four sails. Keep the
// shadow's phase locked to the actual rotor even outside the shadow frustum.
function milestone(root: T.Group) {
  const { x, z } = cards.prairie
  const stone = new T.Group()
  stone.position.set(x, ground(x, z), z)
  stone.rotation.y = -.73
  root.add(stone)
  const base = new T.MeshLambertMaterial({ color: 0x9f8969 })
  const face = new T.MeshLambertMaterial({ color: 0xcdb790 })
  const sun = new T.MeshBasicMaterial({ color: 0xffd171 })
  function place(g: T.BufferGeometry, mat: T.Material, y: number, z = 0) {
    const mesh = new T.Mesh(g, mat)
    mesh.position.set(0, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    stone.add(mesh)
    return mesh
  }
  place(new T.BoxGeometry(4.5, 1, 2.1), base, .27)
  place(new T.BoxGeometry(3.4, 4, 1.46), face, 2.5)
  place(new T.CylinderGeometry(1.7, 1.7, 1.46, 32).rotateX(Math.PI / 2), face, 4.47)
  place(new T.TorusGeometry(1.13, .075, 7, 40), sun, 4.41, .765)
  const stars = new T.Shape()
  for (let i = 0; i <= 16; i++) {
    const a = i * tau / 16, r = i % 2 ? .24 : i % 4 ? .64 : 1.03
    if (i) stars.lineTo(r * cos(a), r * sin(a))
    else stars.moveTo(r, 0)
  }
  place(new T.ShapeGeometry(stars), sun, 4.41, .79)
  for (let i = 0; i < 3; i++) place(new T.BoxGeometry(1.5 - i * .19, .08, .08), base, 2.23 - i * .38, .74)
  const shadow = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { angle: { value: 0 } },
    vertexShader: `
      varying vec2 local;
      void main(){local=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      uniform float angle;
      varying vec2 local;
      void main(){
        vec2 p=local+vec2(2.3,1.55);
        float turn=atan(p.y,p.x)-angle;
        float blade=abs(sin(2.*turn))*.5*length(p);
        float shadow=1.-smoothstep(.34,.63,blade);
        gl_FragColor=vec4(.08,.12,.18,shadow*.49);
      }`,
  })
  const sweep = place(new T.PlaneGeometry(3.39, 3.72), shadow, 2.63, .9)
  sweep.castShadow = false
  return (t: number, morning: boolean) => {
    sweep.visible = morning
    shadow.uniforms.angle.value = rotorAngle(t)
    sun.color.setHex(morning ? 0xffdf7f : 0x976331)
  }
}

// A stationary population at the entrance, plus wandering blue lights that
// trace the path and converge in a second arch over the night chest.
export function signals(root: T.Group, journey: SceneProgress) {
  const dawn = milestone(root), rand = random(919), night = cards.forest
  const y = ground(night.x, night.z)
  const entrance = Array.from({ length: 155 }, () =>
    v(gate.x + rand() * 29 - 14, gate.lintel - 1 - rand() * 19, gate.z + rand() * 31 - 15))
  const markers = Array.from({ length: 112 }, (_, i) => {
    const point = gladePath.getPointAt(i / 112)
    point.z += (i % 2 ? -1 : 1) * (3.6 + rand() * 3)
    point.y = ground(point.x, point.z) + .8 + rand() * 1.65
    return point
  })
  const glints = Array.from({ length: 250 }, (_, i) => {
    const step = i / 250 * 3
    const a = (step - 1) * Math.PI
    const side = step < 1 ? 5.4 : step > 2 ? -5.4 : 5.4 * cos(a)
    const h = step < 1 ? 4.8 * step : step > 2 ? 4.8 * (3 - step) : 4.8 + 5.4 * sin(a)
    return v(night.x + .52 * side, y + h, night.z + .855 * side)
  })
  const count = entrance.length + markers.length + glints.length
  const geo = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const colors = new T.BufferAttribute(new Float32Array(count * 3), 3)
  geo.setAttribute('position', positions)
  geo.setAttribute('color', colors)
  geo.boundingSphere = new T.Sphere(v(166, 7, 192), 67)
  const material = new T.PointsMaterial({
    size: 1.26, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexColors: true, fog: false,
  })
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float d=distance(gl_PointCoord,vec2(.5));
      diffuseColor.a*=(1.-smoothstep(.03,.16,d))+.44*(1.-smoothstep(.04,.5,d));
    `)
  }
  const particles = new T.Points(geo, material)
  particles.name = 'FireflyGate'
  root.add(particles)
  let start = -1
  return (t: number) => {
    dawn(t, journey.data.opened.includes('prairie') && journey.revisit.hour === 0)
    const active = journey.nightBox
    if (!active) start = -1
    else if (start < 0 || start > t) start = t
    const gather = T.MathUtils.smoothstep(t - start, 0, 2.6)
    let i = 0
    function spark(p: T.Vector3, drift: number, blue: boolean) {
      const a = i * 9.46, u = t * 1.12 + a
      const glow = .75 + .25 * cos(t * 3.4 + i * 2.31)
      positions.setXYZ(i, p.x + drift * sin(u), p.y + drift * cos(u * .7), p.z + drift * sin(a * .62 - t))
      if (blue) colors.setXYZ(i, .21 * glow, .87 * glow, glow)
      else colors.setXYZ(i, glow, glow * .77, glow * .24)
      i++
    }
    for (const p of entrance) spark(p, 1, false)
    if (active) {
      for (const p of markers) spark(p, .54, true)
      for (const p of glints) spark(p, .25 + (1 - gather) * 4.5, i % 5 === 0)
    }
    geo.setDrawRange(0, i)
    positions.needsUpdate = colors.needsUpdate = true
  }
}
