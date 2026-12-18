import * as T from 'three'
import { clamp, cos, ground, normal, sin, tau, v } from './math.ts'
import { stroll, strollPeriod, type Companion } from './lake-walk.ts'

// Measure in the normalised mesh, before applying the real-world height.
// Joint locations are [lateral distance from centre, height, forward offset].
type Joint = [number, number, number]
type Fit = {
  name: Companion, height: number, phase: number
  shoulder: Joint, elbow: Joint, neck: number, hip: Joint, knee: Joint, ankle: Joint
  armAngle: number, stance: number
}
export const walkers: Fit[] = [
  {
    name: 'Howl', height: 1.84, phase: .15,
    shoulder: [.078, .779, -.007], elbow: [.139, .617, .006], neck: .83,
    hip: [.043, .525, .002], knee: [.054, .275, -.012], ankle: [.066, .055, -.027],
    armAngle: .24, stance: .04,
  },
  {
    name: 'Markl', height: 1.14, phase: .43,
    shoulder: [.082, .684, 0], elbow: [.15, .56, .012], neck: .745,
    hip: [.055, .421, .018], knee: [.066, .227, .007], ankle: [.079, .074, .001],
    armAngle: .19, stance: .063,
  },
  {
    name: 'Sophie', height: 1.64, phase: .77,
    shoulder: [.074, .779, .006], elbow: [.127, .612, .004], neck: .827,
    hip: [.039, .503, 0], knee: [.044, .267, -.004], ankle: [.055, .047, -.012],
    armAngle: .125, stance: .036,
  },
]
const smooth = T.MathUtils.smoothstep
// Weld only for weight classification. UV seams split the cuffs and sleeves
// into islands, and the edge of the blue skirt sits close to the wrist.
function sleeves(geometry: T.BufferGeometry, child: boolean) {
  const p = geometry.attributes.position
  const indices = geometry.index!
  const seam = new Map<string, number>()
  const limit = child ? .6 : .705
  const parent = Uint16Array.from({ length: p.count }, (_, i) => i)
  function root(i: number): number {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) >= limit) continue
    const key = [p.getX(i), p.getY(i), p.getZ(i)].join(',')
    const twin = seam.get(key)
    if (twin !== undefined) parent[i] = twin
    else seam.set(key, i)
  }
  for (let i = 0; i < indices.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = indices.getX(i + j), b = indices.getX(i + (j + 1) % 3)
      if (p.getY(a) < limit && p.getY(b) < limit) parent[root(a)] = root(b)
    }
  }
  const arms = new Set<number>()
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > .405 && p.getY(i) < limit && Math.abs(p.getX(i)) > .145) arms.add(root(i))
  }
  return (i: number) => p.getY(i) < limit ? +arms.has(root(i)) : smooth(Math.abs(p.getX(i)), .053, .092)
}

function skin(geometry: T.BufferGeometry, fit: Fit) {
  const p = geometry.attributes.position
  const ids = new T.Uint8BufferAttribute(new Uint8Array(p.count * 4), 4)
  const weights = new T.Float32BufferAttribute(new Float32Array(p.count * 4), 4)
  const child = fit.name === 'Markl', dress = fit.name === 'Sophie'
  const sleeve = sleeves(geometry, child)
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i)
    const side = p.getX(i) < 0 ? 4 : 9
    const body = smooth(y, fit.hip[1] + .02, fit.shoulder[1] - .025)
    const head = smooth(y, fit.neck - .02, fit.neck + .022)
    const arm = sleeve(i) * (1 - smooth(y, fit.shoulder[1] - .038, fit.shoulder[1] + .035))
    if (arm > 0) {
      const lower = 1 - smooth(y, fit.elbow[1] - .045, fit.elbow[1] + .045)
      ids.setXYZW(i, 0, 1, side, side + 1)
      weights.setXYZW(i, (1 - body) * (1 - arm), body * (1 - arm), arm * (1 - lower), arm * lower)
    } else if (y >= fit.hip[1] + .02) {
      ids.setXYZW(i, 0, 1, 2, 0)
      weights.setXYZW(i, 1 - body, body - head, head, 0)
    } else if (dress && y > .108 && Math.hypot(x, z) > .09 - .052 * y) {
      // A continuous bell-shaped hem must never split at the midline.
      const cloth = 1 - smooth(y, .14, .51)
      ids.setXYZW(i, 0, 3, 0, 0)
      weights.setXYZW(i, 1 - cloth, cloth, 0, 0)
    } else {
      const split = smooth(x, .001, .026)
      const thigh = 1 - T.MathUtils.lerp(smooth(y, fit.hip[1] - .15, fit.hip[1] - .075),
        smooth(y, fit.hip[1] - .077, fit.hip[1] + .02), split)
      const shin = 1 - smooth(y, fit.knee[1] - .052, fit.knee[1] + .047)
      const foot = 1 - smooth(y, fit.ankle[1] - .011, fit.ankle[1] + .026)
      ids.setXYZW(i, 0, side + 2, side + 3, side + 4)
      // The supplied skirt encloses a second, hidden leg surface. Blend that
      // surface back inside the bell above the boot as the knee rises.
      const leg = dress ? 1 - smooth(y, .079, .207) : 1
      weights.setXYZW(i, 1 - thigh * leg, (thigh - shin) * leg, (shin - foot) * leg, foot * leg)
    }
  }
  geometry.setAttribute('skinIndex', ids)
  geometry.setAttribute('skinWeight', weights)
}

const up = v(0, 1, 0)
function plant(fit: Fit, side: number, cycle: number, sole: T.Vector3[]) {
  const { x, z, yaw } = stroll[fit.name].atCycle(cycle)
  const width = fit.height * fit.stance * side
  const px = x + width * cos(yaw), pz = z - width * sin(yaw)
  const slope = normal(px, pz)
  const rotation = new T.Quaternion().setFromUnitVectors(up, slope)
    .multiply(new T.Quaternion().setFromAxisAngle(up, yaw))
  const ankle = v(px, ground(px, pz), pz).addScaledVector(slope, fit.height * fit.ankle[1])
  // Fit the lowest actual shoe vertex to the bank, including convex slopes.
  const point = v()
  let gap = Infinity
  for (const vertex of sole) {
    point.copy(vertex).applyQuaternion(rotation).add(ankle)
    gap = Math.min(gap, point.y - ground(point.x, point.z))
  }
  ankle.y -= gap
  return { ankle, rotation }
}

export function stepPhase(fit: Fit, side: number, cycle: number) {
  const f = cycle + fit.phase + (side < 0 ? .5 : 0)
  return f - Math.floor(f)
}

function footTrack(fit: Fit, side: number, geo: T.BufferGeometry) {
  const p = geo.attributes.position, sole: T.Vector3[] = []
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < .009 && p.getX(i) * side > 0) {
      sole.push(v(p.getX(i) - side * fit.ankle[0], p.getY(i) - fit.ankle[1], p.getZ(i) - fit.ankle[2])
        .multiplyScalar(fit.height))
    }
  }
  // Cache only the two adjacent contacts. A seek can always reconstruct them.
  let previous = -Infinity
  let a: ReturnType<typeof plant>, b: ReturnType<typeof plant>
  return (cycle: number) => {
    const phase = stepPhase(fit, side, cycle)
    const mid = cycle - phase
    // Latch each sole at mid-stance. The next contact is looked up on this
    // person's own clock, even if it crosses a pause or the end of the loop.
    if (Math.abs(previous - mid) > 1e-6) {
      a = Math.abs(previous + 1 - mid) < 1e-6 ? b : plant(fit, side, mid, sole)
      b = plant(fit, side, mid + 1, sole)
      previous = mid
    }
    const u = clamp((phase - .27) / .46, 0, 1)
    const lift = sin(Math.PI * u)
    const moving = smooth(a.ankle.distanceTo(b.ankle) + .09 * a.rotation.angleTo(b.rotation), .001, .23)
    const child = fit.name === 'Markl'
    const rise = child ? .083 : fit.name === 'Sophie' ? .048 : .063
    const pitch = moving * (.132 * sin(tau * u) + .056 * lift)
    const ankle = a.ankle.clone().lerp(b.ankle, smooth(u, 0, 1))
    ankle.y += moving * lift * (.034 + (rise - .01) * lift)
    const rotation = a.rotation.clone().slerp(b.rotation, smooth(u, 0, 1)).multiply(new T.Quaternion().setFromAxisAngle(v(1, 0, 0), pitch))
    return { ankle, rotation }
  }
}

export function bindWalker(source: T.Mesh, fit: Fit) {
  const mesh = new T.SkinnedMesh(source.geometry, source.material)
  mesh.name = fit.name
  mesh.castShadow = mesh.receiveShadow = true
  mesh.boundingSphere = new T.Sphere(v(0, .5, 0), .77)
  const bones: T.Bone[] = []
  function joint(name: string, position: T.Vector3, parent: T.Object3D = mesh) {
    const bone = new T.Bone()
    bone.name = name
    bone.position.copy(position)
    parent.add(bone)
    bones.push(bone)
    return bone
  }
  const hips = joint('Pelvis', v(0, fit.hip[1]))
  const chest = joint('Spine', v(0, .08), hips)
  const neck = joint('Head', v(0, fit.neck - fit.hip[1] - .08), chest)
  const cloth = joint('Skirt', v(), hips)
  const sides = [-1, 1].map(side => {
    const point = ([x, y, z]: Joint) => v(x * side, y, z)
    const tag = side < 0 ? 'R' : 'L'
    const arm = joint('Arm' + tag, point(fit.shoulder).sub(hips.position).sub(chest.position), chest)
    const elbow = joint('Elbow' + tag, point(fit.elbow).sub(point(fit.shoulder)), arm)
    const hip = point(fit.hip), knee = point(fit.knee), ankle = point(fit.ankle)
    // Independent absolute transforms allow both feet to stay fixed during a turn.
    const thigh = joint('Thigh' + tag, hip), shin = joint('Shin' + tag, knee), shoe = joint('Shoe' + tag, ankle)
    const upper = knee.clone().sub(hip), lower = ankle.clone().sub(knee)
    const a = upper.length(), b = lower.length()
    upper.normalize()
    lower.normalize()
    return { side, arm, elbow, thigh, shin, shoe, hip, upper, lower, a, b, step: footTrack(fit, side, mesh.geometry) }
  })
  skin(mesh.geometry, fit)
  mesh.updateMatrixWorld(true)
  mesh.bind(new T.Skeleton(bones))
  mesh.scale.setScalar(fit.height)

  function animate(t: number) {
    const { x, z, yaw, cycle, speed, turning, action, rest } = stroll[fit.name].at(t)
    const stride = tau * (cycle + fit.phase)
    const energy = Math.min(1.23, speed) + .38 * turning
    const beat = tau * t / strollPeriod
    const wave = action === 'wave' ? rest : 0
    const lean = action === 'flowers' ? rest : 0
    const swing = sin(stride) * energy
    const child = fit.name === 'Markl'
    mesh.position.set(x, ground(x, z), z)
    mesh.rotation.y = yaw
    const inverse = mesh.quaternion.clone().invert()
    const sway = (child ? .019 : .014) * cos(stride) * energy + .006 * rest * sin(beat * 121)
    const feet = sides.map(({ step }) => {
      const { ankle, rotation } = step(cycle)
      ankle.sub(mesh.position).applyQuaternion(inverse).divideScalar(fit.height)
      return { ankle, rotation: rotation.premultiply(inverse) }
    })
    // Lower the pelvis as the stride opens. The ankle targets never move to compensate.
    let drop = -.005 - (child ? .029 : .015) * swing ** 2 - lean * .018
    sides.forEach(({ hip, a, b }, i) => {
      const foot = feet[i].ankle
      const reach = (a + b - .0004) ** 2 - (hip.x + sway - foot.x) ** 2 - (hip.z - foot.z) ** 2
      const limit = foot.y + Math.sqrt(Math.max(0, reach)) - hip.y
      // Smooth the limit to avoid snapping a straight knee at heel strike.
      drop = .5 * (drop + limit - Math.hypot(drop - limit, child ? .013 : .008))
    })
    hips.position.set(sway, fit.hip[1] + drop, 0)
    hips.rotation.set(0, .064 * swing, -.008 * energy * cos(stride))
    const breath = sin(beat * 86 + fit.phase * tau)
    chest.rotation.set(.02 + (child ? .074 : .018) * energy + .35 * lean + .009 * breath,
      -.146 * swing + wave * .18, -.018 * cos(stride) * energy + .012 * breath)
    const glance = sin(beat * (child ? 67 : 39) + fit.phase * 8)
    // On a pass, glance towards the other person's face. Fade out behind
    // the shoulder so an angle wrap cannot jerk the head round.
    const other = (child ? stroll.Sophie : stroll.Markl).at(t)
    const dx = other.x - x, dz = other.z - z
    const eye = Math.atan2(dx, dz) - yaw
    const interest = (1 - smooth(Math.hypot(dx, dz), 1.6, 4.8)) *
      smooth(cos(eye), -.57, .22) * (1 - lean)
    const nod = wave * .065 * sin(beat * 360)
    const greeting = !child && other.action === 'wave' ? other.rest * interest : 0
    neck.rotation.set(.023 * sin(stride * 2 - .4) * energy + (child ? -.08 : .015) +
      .19 * lean - .095 * wave + .016 * breath + nod + (child ? -.23 : .19) * interest,
      .09 * swing + .62 * sin(eye) * interest + glance * (child ? .29 : .16) + .19 * rest * breath, .04 * glance)
    // Widen the bell at full stride and let the silk trail the leading shin.
    const reach = Math.abs(feet[0].ankle.z - feet[1].ankle.z)
    cloth.scale.z = 1.06 + reach * 1.27
    cloth.rotation.set(-.044 + .017 * energy * cos(2 * stride - .6), -.12 * swing, -.021 * energy * cos(stride) + .01 * breath)
    sides.forEach(({ side, arm, elbow, thigh, shin, shoe, hip, upper, lower, a, b }, i) => {
      const greet = side < 0 ? Math.max(wave, greeting * .94) : 0
      const reach = side > 0 ? lean : 0
      const pendulum = -side * sin(stride - .21) * energy
      arm.rotation.set(pendulum * (child ? .36 : .245) + .08 - .46 * reach - 1.02 * greet,
        -.08 * side * swing, -side * (fit.armAngle - .018 * breath - greet * (.51 + .09 * sin(beat * 640))), 'ZXY')
      elbow.rotation.set(-.235 + .12 * pendulum - (child ? .32 : .04) * energy - 1.22 * greet, 0,
        -greet * (.41 + .23 * sin(beat * 640 - .8)))
      const { ankle, rotation } = feet[i]
      thigh.position.copy(hip).add(v(sway, drop, 0))
      const axis = ankle.clone().sub(thigh.position)
      const d = axis.length()
      axis.normalize()
      const along = (a * a - b * b + d * d) / (2 * d)
      const pole = v(side * .06, 0, 1)
      pole.addScaledVector(axis, -axis.dot(pole)).normalize()
      shin.position.copy(thigh.position).addScaledVector(axis, along)
        .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)))
      thigh.quaternion.setFromUnitVectors(upper, shin.position.clone().sub(thigh.position).normalize())
      shin.quaternion.setFromUnitVectors(lower, ankle.clone().sub(shin.position).normalize())
      shoe.position.copy(ankle)
      shoe.quaternion.copy(rotation)
    })
  }
  return { mesh, animate, shoes: sides.map(side => side.shoe) }
}
