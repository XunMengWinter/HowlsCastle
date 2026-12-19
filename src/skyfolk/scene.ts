import {cloudScene} from '../clouds/scene'
import { sanctuary } from './garden'
import { wildlife } from './wildlife'
import * as T from 'three'
import { mount } from '../chassis'
import { clamp, cos, damp, ground, lerp, sin, tau, v } from '../math'
import { distance } from '../world'
import type { SkyView } from './view'
import type { Walker } from '../walk'
import type { Director } from '../camera'
import { species, crossing, type Kind } from './encounters'
import { butterfly, cloudSheep, glassFish, leviathan } from './models'

const smooth = T.MathUtils.smoothstep
const up = v(0, 1, 0)
const dummy = new T.Object3D()
function shoal(root: T.Group, model: T.BufferGeometry, count: number, glow: boolean) {
  const material = glow
    ? new T.MeshBasicMaterial({ vertexColors: !!model.attributes.color, side: T.DoubleSide })
    : new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x362825, side: T.DoubleSide })
  const batch = new T.InstancedMesh(model, material, count)
  batch.frustumCulled = false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(batch)
  return batch
}

// Hinge fins and propagate tail strokes along the spine. Vertex motion shares
// the simulation clock, including when a photo is composed or a trip pauses.
function flex(mesh: T.Mesh, whale: boolean) {
  const material = mesh.material as T.MeshLambertMaterial
  const time = { value: 0 }
  material.customProgramCacheKey = () => (whale ? 'whale' : 'fish')
  material.onBeforeCompile = (shader) => {
    shader.uniforms.breath = time
    if (whale) {
      shader.vertexShader =
        'varying vec3 skin;\n' +
        shader.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nskin=position;')
      shader.fragmentShader =
        'varying vec3 skin;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        float wave = sin(skin.x*.32 + skin.z*.53 + sin(.53*skin.y));
        float rays = pow(.5+.5*sin(wave*1.4+skin.y*1.2+skin.x*.08),4.);
        if(diffuseColor.b > diffuseColor.r * 1.6) {
          diffuseColor.rgb *= .91 + .12*wave + .27*rays;
          diffuseColor.rgb += vec3(.0,.043,.062)*rays;
        }
      `,
        )
    }
    shader.vertexShader =
      'uniform float breath;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n' +
          (whale
            ? `
      float tail = smoothstep(7.,65.,-position.x);
      float blade = smoothstep(12.,32.,abs(position.z)) * step(-24.,position.x);
      transformed.y += tail * (12.*sin(breath*1.12 + position.x*.048) + 3.5)
        + blade * 7.*sin(breath*.8+.5);
      transformed.z += tail * 2.5*cos(breath*.75+position.x*.041);
      `
            : `
      float swim = breath*6. + instanceMatrix[3].x*.12;
      transformed.z += smoothstep(0.,1.25,-position.x)*.28*sin(swim+position.x*2.);
      transformed.y += smoothstep(.23,1.27,abs(position.z))*.37*sin(swim);
      `),
      )
  }
  return time
}

function family(root: T.Group, hull: T.Group, id: Exclude<Kind, 'whale'>) {
  const pack = new T.Group()
  pack.visible = false
  pack.name = 'Sky-' + id
  root.add(pack)
  const wool = id === 'wool',
    fin = id === 'fin',
    moth = !wool && !fin
  const count = wool ? 3 : fin ? 14 : 22
  const butterflyParts = moth ? butterfly() : undefined
  const body = shoal(pack, wool ? cloudSheep() : fin ? glassFish() : butterflyParts!.body, count, moth)
  const wing = butterflyParts && shoal(pack, butterflyParts.wing, 2 * count, true)
  const clock = fin && flex(body, false)
  const sparks = shoal(pack, new T.OctahedronGeometry(0.1), count * 3, true)
  const positions = Array.from({ length: count }, () => v())
  const desired = v(),
    wild = v(),
    relative = v(),
    idle = v(),
    matrix = new T.Matrix4()
  const color = new T.Color()
  for (let i = 0; i < count * 3; i++)
    sparks.setColorAt(i, color.set(i % 3 ? (moth ? '#8cfff4' : '#f9ffdd') : '#ffcb51'))
  const home = species[id]
  // The negative-X gallery and the two side windows on the high deck.
  const sills = [mount(-3.38, 3.9, -0.16), mount(-3.1, 3.88, 1.65), mount(0.1, 5.4, -2.25), mount(-0.4, 5.28, 3.05)]
  let following = 0,
    settled = 0
  function update(j: SkyView, w: Walker, dt: number, t: number, night: number) {
    const { sky, data } = j
    const active = data.sky.flying.includes(id)
    const p = w.position,
      gap = distance(home, p)
    const awake = !moth || j.revisit.hour === 3
    const appear = !pack.visible
    if (appear) following = settled = 0
    pack.visible = active || (!j.cruising && gap < 104 && awake)
    if (!pack.visible) {
      following = settled = 0
      return
    }
    if (clock) clock.value = t
    const flying = w.flight.tuck
    const resting = 1 - smooth(w.horizontalSpeed, 0.1, 3)
    settled = damp(settled, active && w.flight.stage === 'ground' ? resting : 0, resting && !flying ? 1.25 : 5, dt)
    const interest = sky.near === id ? clamp(sky.elapsed * 0.5, 0, 1) : 0
    following = damp(following, active ? 1 : interest * 0.74, active ? 1.55 : 2.7, dt)
    if (active && (gap > 80 || appear)) following = 1
    if (!moth) (body.material as T.MeshLambertMaterial).emissive.setScalar(0.027 + 0.085 * night)
    const h = w.heading
    for (let i = 0; i < count; i++) {
      const k = i % 2 ? -1 : 1,
        a = i * 2.399,
        q = i / count,
        u = t + a
      const beat = t * (0.85 + q * 0.4) + a
      const angle = a + t * (wool ? 0.24 : fin ? 0.42 : 0.54)
      const radius = wool ? 8 : fin ? 13 + q * 13 : 6 + q * 10
      const x = home.x + cos(angle) * radius,
        z = wool ? home.z + 10 + sin(angle) * 7 : home.z + sin(angle) * radius * 0.76
      wild.set(x, ground(x, z) + (wool ? 7 + 2.1 * sin(beat) : fin ? 5 + 3.6 * sin(beat * 1.7) : 9 + 4 * sin(beat)), z)
      if (wool) {
        relative.set(
          i === 2 ? -9 : 2 + 3 * sin(beat),
          (i === 2 ? 4.5 : 9.7) + 4 * flying + 1.6 * sin(u * 1.6),
          k * (i === 2 ? 9 : 13 + 4 * flying + 1.2 * cos(u)),
        )
      } else if (fin) {
        relative.set(
          9 - 23 * q + 2 * sin(beat),
          5 + 6 * flying + 2.4 * sin(beat * 2),
          k * (12 + 6 * flying + 3 * q + 1.5 * cos(u)),
        )
      } else {
        const orbit = angle * 0.93 + q * tau
        relative.set(11 * cos(orbit), 12 + 5 * sin(beat) + 3 * flying, (12 + 5 * flying) * sin(orbit))
      }
      const perch = moth && i < sills.length ? smooth(settled, 0.37, 0.99) : 0
      if (fin) {
        const circle = a + t * 0.54
        relative.lerp(idle.set(16 * cos(circle), 7 + 2.7 * sin(beat), 16 * sin(circle)), settled)
      }
      const chorus = active && (data.sky.trust[id] ?? 0) >= 60 && sky.bell > 0
      if (chorus) relative.set(19 * cos(angle), 13 + 3 * sin(beat), 19 * sin(angle))
      desired.copy(relative).applyAxisAngle(up, h).add(p)
      if (wool && !chorus) desired.y = lerp(desired.y, w.terrain(desired.x, desired.z) + 2.1 + 0.5 * sin(beat), settled)
      if (perch && !chorus) desired.lerp(relative.copy(sills[i]).applyMatrix4(hull.matrixWorld), perch)
      desired.lerp(wild, 1 - following)
      const pos = positions[i]
      if (appear || pos.distanceToSquared(desired) > 120 * 120) pos.copy(desired)
      // Damped pursuit lets each animal trail the turn. Add enough clearance
      // for the wing tips and the body when the flock crosses the flight path.
      pos.lerp(desired, 1 - Math.exp(-dt * (moth ? 4 : wool ? 2.75 : 3.5 - q * 0.93)))
      const dx = pos.x - p.x,
        dz = pos.z - p.z,
        len = Math.hypot(dx, dz)
      const avoid = ((moth ? 8.7 : 10.6) + flying * 4) * (1 - perch)
      if (len < avoid && Math.abs(pos.y - p.y - 10) < 12) {
        pos.x = p.x + avoid * (len ? dx / len : 1)
        pos.z = p.z + avoid * (len ? dz / len : 0)
      }
      pos.y = Math.max(pos.y, w.terrain(pos.x, pos.z) + 1.8)
      const wildYaw = wool ? Math.atan2(dz, -dx) : -angle - Math.PI / 2
      let yaw = moth
        ? -angle * 0.93 - q * tau - Math.PI / 2 + h
        : h + (wool ? k * (0.31 + 1.86 * resting) + 0.26 * sin(beat * 2) : 0.12 * sin(beat * 2))
      if (fin) {
        const turn = -a - t * 0.54 - Math.PI / 2 - h
        yaw += Math.atan2(sin(turn), cos(turn)) * settled
      }
      if (perch) yaw = h + i * 0.85
      const angleDiff = yaw - wildYaw
      dummy.position.copy(pos)
      dummy.rotation.set(
        0.1 * sin(u),
        wildYaw + Math.atan2(sin(angleDiff), cos(angleDiff)) * following,
        (fin ? 0.26 : 0.12) * cos(beat * 1.8),
        'YXZ',
      )
      const size = (j.presence?.[id] ?? 1) * (wool ? 1.42 - 0.42 * q : fin ? 1.42 - 0.44 * q : 0.69 + 0.31 * sin(a) ** 2)
      dummy.scale.setScalar(size * (1 - 0.53 * perch) * (active ? 1 : 1 - smooth(gap, 75, 104)))
      dummy.updateMatrix()
      body.setMatrixAt(i, dummy.matrix)
      if (wing) {
        for (const side of [0, 1]) {
          matrix.makeRotationX((side ? 1 : -1) * (0.45 + 0.89 * sin(t * 8.4 + a) * (1 - 0.89 * perch)))
          matrix.scale(relative.set(1, 1, side ? -1 : 1))
          wing.setMatrixAt(i * 2 + side, matrix.premultiply(dummy.matrix))
        }
      }
      for (let l = 0; l < 3; l++) {
        const f = (t * 0.65 + l / 3 + q) % 1
        relative
          .set(-size * (1 + f * 3.7), sin(a + l * 3) * 0.62 + f * 0.85, cos(a + l * 2) * 0.73)
          .applyQuaternion(dummy.quaternion)
          .add(pos)
        const s = size * (0.34 + 1.02 * sin(Math.PI * f))
        sparks.setMatrixAt(i * 3 + l, matrix.makeScale(s, s * 1.5, s).setPosition(relative))
      }
    }
    body.instanceMatrix.needsUpdate = sparks.instanceMatrix.needsUpdate = true
    if (wing) wing.instanceMatrix.needsUpdate = true
  }
  return update
}

function migration(root: T.Group) {
  const pod = new T.Group()
  pod.name = 'Sky-whale'
  root.add(pod)
  const whale = new T.Mesh(
    leviathan(),
    new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      emissive: 0x16202d,
    }),
  )
  const breath = flex(whale, true)
  pod.add(whale)
  const pilots = shoal(pod, glassFish(), 32, false),
    swim = flex(pilots, false)
  const mist = shoal(pod, new T.OctahedronGeometry(0.22), 180, true)
  const color = new T.Color()
  for (let i = 0; i < 180; i++) mist.setColorAt(i, color.set(i % 3 ? '#dcffff' : '#ffdd81'))
  const eye = v(),
    aim = v()
  let framing = false
  return (j: SkyView, d?: Director) => {
    const shot = j.sky.passage
    pod.visible = !!shot
    if (!shot) return 0
    const { age, heading, x, z, y } = shot
    const progress = age / crossing,
      a = Math.PI * progress
    breath.value = swim.value = age
    const forward = 87 - 28 * sin(a) + 47 * progress
    const height = 13 + 47 * sin(a)
    pod.position
      .set(forward, height, (progress - 0.5) * 395)
      .applyAxisAngle(up, heading)
      .add(aim.set(x, y, z))
    pod.rotation.set(0.31 + 0.13 * sin(a * 2), heading - Math.PI * 0.5 - 0.36 + 0.36 * progress, 0.31 * cos(a), 'YXZ')
    whale.rotation.z = 0.038 * sin(age * 1.12)
    for (let i = 0; i < 32; i++) {
      const q = i / 32,
        u = i * 2.4 + age
      dummy.position.set(33 - 109 * q, -14 + sin(u * 0.89) * 4, 17 + 8 * cos(u * 0.65))
      dummy.rotation.set(0.26 * sin(u), 0.18 * cos(u * 0.65), 0.22 * cos(u * 0.89), 'YXZ')
      dummy.scale.setScalar(1.23 + 0.3 * sin(i))
      dummy.updateMatrix()
      pilots.setMatrixAt(i, dummy.matrix)
    }
    for (let i = 0; i < 180; i++) {
      const jet = i < 94,
        f = (i * 0.618 + age * (jet ? 0.42 : 0.19)) % 1,
        u = i * 5.1
      if (jet) dummy.position.set(30 - 13 * f * f + cos(u) * f * 9, 12 + 74 * f * (1 - f), sin(u) * 12 * f)
      else dummy.position.set(43 - 148 * f, 17 * sin(u + age * 0.28), 18 + 7 * cos(u))
      dummy.rotation.set(0, 0, cos(u) * f)
      dummy.scale.setScalar(0.32 + 1.32 * sin(Math.PI * f))
      if (jet) dummy.scale.y *= 2.9
      dummy.updateMatrix()
      mist.setMatrixAt(i, dummy.matrix)
    }
    pilots.instanceMatrix.needsUpdate = mist.instanceMatrix.needsUpdate = true
    if (!d) return 0
    // Optional wide shot. Steering, changing view or dragging returns control.
    if (age <= 0.07) framing = true
    if (
      d.mode !== 4 ||
      d.ridge ||
      d.pointers.size ||
      Math.abs(d.walker.turn) > 0.15 ||
      d.walker.horizontalSpeed > 0.8 ||
      Math.abs(d.walker.flight.climb) > 0.5 ||
      d.walker.flight.stage !== 'fly'
    )
      framing = false
    if (!framing) return 0
    const weight = smooth(age, 0, 2.8) * (1 - smooth(age, crossing - 3, crossing))
    const r = 82 + 16 * cos(a) + 62 * Math.max(0, 1 / d.cam.aspect - 0.82)
    eye
      .set(-r, 12 + 6 * cos(a), -15 + 29 * progress)
      .applyAxisAngle(up, heading)
      .add(aim.set(x, y, z))
    d.cam.position.lerp(eye, weight)
    d.target.lerp(aim.set(x, y + 17 + 7 * sin(a), z), weight)
    d.cam.lookAt(d.target)
    return weight
  }
}

export function skyfolk(scene: T.Scene, hull: T.Group, j: SkyView, d?: Director) {
  const root = new T.Group()
  scene.add(root)
  root.name = j.cruising ? 'CruiseSky' : 'ExplorationSky'
  const animals = wildlife(root)
  const isle = sanctuary(root)
  const clouds = cloudScene(root)
  const groups = new Map<Kind, ReturnType<typeof family>>()
  let whale: ReturnType<typeof migration> | undefined
  let t = 0
  let trip = j.sky
  return (exploring: boolean, dt: number, night: number, actor: Walker, clock?: number) => {
    root.visible = exploring
    if (!exploring) return 0
    if (trip !== j.sky) {
      trip = j.sky
      for (const pack of root.children) pack.visible = false
    }
    t = clock ?? t + dt
    animals(j, actor, t, dt)
    isle(j, actor.position, t)
    clouds(j, actor, t)
    for (const id of ['wool', 'fin', 'luna'] as const) {
      if (!groups.has(id) && (j.data.sky.flying.includes(id) || (!j.cruising && distance(actor.position, species[id]) < 104)))
        groups.set(id, family(root, hull, id))
      groups.get(id)?.(j, actor, dt, t, night)
    }
    if (j.sky.passage) whale ??= migration(root)
    return whale?.(j, d) ?? 0
  }
}
