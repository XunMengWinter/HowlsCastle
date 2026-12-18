import * as T from 'three'
import { cos, ground, random, sin, tau, v } from '../math'
import { sightline } from '../planting'
import type { Walker } from '../walk'
import type { Atmos } from '../sky'
import { bloom, Craft } from './craft'
import { lanternTrees, oldCherry } from './trails'
import { creek, creekX } from './terrain'
import { level } from './water'

// A cluster of painted, five-petalled flowers. The close sprays sit on
// irregular ellipsoids at the ends of the actual branching limbs.
function clusterMap() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!,
    rand = random(821)
  for (let i = 0; i < 38; i++) {
    const a = i * 2.39996,
      r = Math.sqrt(i / 38) * 84
    ctx.save()
    ctx.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r)
    ctx.rotate(rand() * tau)
    const size = 11 + rand() * 17
    for (let k = 0; k < 5; k++) {
      ctx.rotate(tau / 5)
      ctx.fillStyle = ['#ffdee3', '#fff2ee', '#fffdf6', '#ffbaca', '#ffeced'][Math.floor(rand() * 5)]
      ctx.beginPath()
      ctx.moveTo(0, 1)
      ctx.bezierCurveTo(-0.58 * size, -0.43 * size, -0.46 * size, -1.18 * size, -0.09 * size, -0.99 * size)
      ctx.lineTo(0, -0.88 * size)
      ctx.quadraticCurveTo(0.72 * size, -size, 0, 1)
      ctx.fill()
    }
    ctx.fillStyle = '#ed8791'
    ctx.beginPath()
    ctx.arc(0, 0, 3.7, 0, tau)
    ctx.fill()
    ctx.restore()
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function orchard(root: T.Group) {
  const rand = random(924771)
  const timber = new Craft()
  const focus = { value: v() },
    time = { value: 0 },
    pulse = { value: 0 },
    strike = { value: v() },
    wings = { value: 0 }
  const shade = [0x5b363b, 0x674144, 0x462e33, 0x774346]
  const glows: T.Sprite[] = []
  const centers: { p: T.Vector3; r: number; h: number; c: T.Color }[] = []
  const treeEnds: number[] = []
  const trunkCenters = [...lanternTrees, [oldCherry.x, oldCherry.z, 36] as const]
  function blossom(at: T.Vector3, r: number, brightness: number) {
    const c = new T.Color(0xe77296).lerp(new T.Color(0xffe4ec), brightness)
    centers.push({ p: at, r, h: r * (0.52 + rand() * 0.26), c })
  }
  function lantern(x: number, y: number, z: number, drop: number) {
    timber.rod(0x533036, v(x, y, z), v(x, y - drop, z), 0.074)
    const top = y - drop
    timber.piece('light', 0xff6638, x, top - 0.72, z, 1.36, 1.55, 1.36)
    for (const dy of [-1.39, 0]) timber.piece('pole', 0x512639, x, top + dy, z, 0.78, 0.18, 0.78)
    for (const dy of [-0.99, -0.43]) timber.piece('pole', 0xe44b32, x, top + dy, z, 1.33, 0.063, 1.33)
    timber.piece('beam', 0xcc3923, x, top - 1.87, z, 0.15, 0.8, 0.15)
    const light = bloom(0xff7d38, 6.8, x, top - 0.7, z)
    root.add(light)
    glows.push(light)
  }
  for (const [x, z, h] of trunkCenters) {
    const hero = h > 30
    const y = ground(x, z)
    const foot = v(x, y - 0.52, z),
      elbow = v(x + h * (rand() - 0.5) * 0.1, y + h * 0.26, z + h * (rand() - 0.5) * 0.11)
    const pivot = elbow.clone().add(v(h * (rand() - 0.5) * 0.13, h * 0.158, h * (rand() - 0.5) * 0.079))
    const breadth = h * (hero ? 0.17 : 0.117)
    timber.rod(shade[0], foot, elbow, breadth)
    timber.rod(shade[1], elbow, pivot, breadth * 0.78)
    for (let k = 0; k < 9; k++) {
      const angle = (tau * k) / 9 + rand() * 0.45,
        reach = breadth * (0.8 + rand() * 1.06)
      const end = v(x + reach * cos(angle), 0, z + reach * sin(angle))
      end.y = ground(end.x, end.z) - 0.17
      timber.rod(shade[k % 4], elbow.clone().lerp(foot, 0.52 + rand() * 0.31), end, breadth * (hero ? 0.25 : 0.2))
    }
    const fans = hero ? 15 : 9
    for (let i = 0; i < fans; i++) {
      const a = i * 2.39996 + x * 0.128,
        r = h * (hero ? 0.43 + rand() * 0.285 : 0.38 + rand() * 0.24)
      const base = i % 3 === 0 ? elbow : pivot
      const mid = base
        .clone()
        .add(v(r * 0.59 * cos(a - 0.26), h * (0.09 + 0.13 * rand()), r * 0.59 * sin(a - 0.26)))
      const tip = v(x + r * cos(a), y + h * (0.59 + 0.231 * rand()), z + r * sin(a))
      timber.rod(shade[i % 4], base, mid, breadth * 0.415)
      timber.rod(shade[(i + 1) % 4], mid, tip, breadth * 0.204)
      if ((hero && i % 2 === 1) || (!hero && i % 4 === 0 && Math.abs(tip.z + 110) < 26))
        lantern(tip.x, tip.y, tip.z, h * (0.21 + 0.19 * rand()))
      for (const s of [-1, 1]) {
        const b = a + s * (0.45 + rand() * 0.72),
          arm = r * (0.28 + rand() * 0.29)
        const twig = tip
          .clone()
          .lerp(mid, 0.51)
          .add(v(arm * cos(b), h * 0.113, arm * sin(b)))
        timber.rod(shade[(i + 2) % 4], mid, twig, breadth * 0.105)
        blossom(twig, h * (0.17 + rand() * 0.083), 0.18 + rand() * 0.5)
      }
      blossom(tip, h * (0.173 + rand() * 0.08), 0.51 + rand() * 0.465)
      const crown = pivot.clone().lerp(tip, 0.55)
      crown.y += h * (0.184 + 0.115 * rand())
      blossom(crown, h * (0.21 + rand() * 0.105), 0.56 + rand() * 0.43)
    }
    blossom(v(x, y + h * 0.87, z), h * 0.315, 0.9)
    treeEnds.push(centers.length)
    if (hero) {
      for (let i = 0; i < 28; i++) {
        const p = (k: number) =>
          foot
            .clone()
            .lerp(elbow, 0.34)
            .add(
              v(breadth * 0.55 * cos((k * tau) / 28), 0.27 * sin(k * 0.46), breadth * 0.55 * sin((k * tau) / 28)),
            )
        const point = p(i)
        timber.rod(0xeac080, point, p(i + 1), 0.23)
        if (i % 4 === 0)
          timber.box(0xfff5df, point.x, point.y - 0.53, point.z, 0.34, 0.99, 0.2, 0.15, 2 - (i * tau) / 28)
      }
    }
  }
  const glow = timber.bake(root, 'CherryLimbs', focus)
  const colour = new T.MeshLambertMaterial()
  const wind = `
      uniform float springTime, impact, gust;
      uniform vec3 originHit;
      float sway(vec3 p){
        float drift=sin(springTime*1.64+p.z*.23+p.x*.091)*.11;
        float hit=impact*(1.-smoothstep(6.,34.,distance(p.xz,originHit.xz)));
        return drift + hit*sin(springTime*13.+p.y)*.27 + gust*.16*sin(springTime*7.+p.z);
      }
  `
  function rustle(s: T.WebGLProgramParametersWithUniforms) {
    Object.assign(s.uniforms, { springTime: time, impact: pulse, originHit: strike, gust: wings })
    s.vertexShader = wind + s.vertexShader
    sightline(s, focus)
    s.vertexShader = s.vertexShader.replace(
      '#include <project_vertex>',
      `
       transformed*=smoothstep(.055,.56,coverage);
       coverage=1.;
       #include <project_vertex>
    `,
    )
  }
  colour.onBeforeCompile = (s) => {
    rustle(s)
    s.vertexShader = s.vertexShader.replace(
      '#include <begin_vertex>',
      `
      vec3 transformed=position;
      transformed.x+=sway(instanceMatrix[3].xyz)*.05;
      transformed*=.733+.105*sin(9.*position.x+2.*position.y)*sin(11.*position.z-3.*position.y);
      bough=(instanceMatrix*vec4(transformed,1.)).xyz;
      elevation=position.y;`,
    )
    s.vertexShader = 'varying vec3 bough;varying float elevation;\n' + s.vertexShader
    s.fragmentShader =
      `
      varying vec3 bough;
      varying float elevation;
      float spot(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float stipple(vec2 q){
        vec2 g=floor(q),f=fract(q); f=f*f*(3.-2.*f);
        return mix(mix(spot(g),spot(g+vec2(1,0)),f.x),mix(spot(g+vec2(0,1)),spot(g+1.),f.x),f.y);
      }
    ` +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 p=bough;
      float f=stipple(p.xy*1.88+p.z*.76)*.33+stipple(p.yz*4.15-p.x*1.67)*.34+stipple(p.xz*8.27+p.y*3.2)*.33;
      float spray=smoothstep(.37,.62,f+elevation*.086);
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.78,.4,.57),vec3(1.,.74,.75),spray*.91);
      diffuseColor.rgb+=vec3(.27,.13,.14)*smoothstep(.58,.69,f);
    `,
      )
  }
  const leaves = new T.MeshBasicMaterial({ map: clusterMap(), alphaTest: 0.48, side: T.DoubleSide })
  leaves.onBeforeCompile = (s) => {
    rustle(s)
    s.vertexShader = s.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec3 world=instanceMatrix[3].xyz;
      world.x+=sway(world);
      float range=distance(world,cameraPosition);
      float detail=fract(dot(world,vec3(.847,.514,.226)));
      float fade=1.-smoothstep(76.+85.*detail,115.+122.*detail,range);
      transformed.xy*=fade;
      vec4 mvPosition=viewMatrix*vec4(world,1.);
      mvPosition.xy+=mat2(instanceMatrix[0].xy,instanceMatrix[1].xy)*transformed.xy;
      gl_Position=projectionMatrix*mvPosition;
    `,
    )
  }
  // One bound per tree keeps the camera, lake reflection and shadow map
  // from drawing the entire avenue when just one crown is in view.
  const crownShape = new T.IcosahedronGeometry(1, 2)
  const petalShape = new T.PlaneGeometry(1, 1)
  const o = new T.Object3D()
  let start = 0
  for (const end of treeEnds) {
    const crowns = new T.InstancedMesh(crownShape, colour, end - start)
    const sprays = new T.InstancedMesh(petalShape, leaves, (end - start) * 17)
    crowns.name = 'CherryCrowns'
    crowns.castShadow = crowns.receiveShadow = true
    sprays.name = 'CherryBlossoms'
    let cursor = 0
    for (let i = start; i < end; i++) {
      const { p, r, h, c } = centers[i]
      o.position.copy(p)
      o.scale.set(r, h, r * 0.93)
      o.rotation.set(rand() * 0.21, rand() * tau, rand() * 0.29)
      o.updateMatrix()
      crowns.setMatrixAt(i - start, o.matrix)
      crowns.setColorAt(i - start, c)
      for (let n = 0; n < 17; n++) {
        const b = n * 2.39996 + i * 0.84,
          k = (n + 0.5) / 8.5 - 1,
          span = Math.sqrt(Math.max(0, 1 - k * k))
        o.position.set(p.x + cos(b) * r * span * 0.87, p.y + k * h, p.z + sin(b) * span * r * 0.87)
        o.scale.setScalar(r * (0.54 + 0.73 * rand()))
        o.rotation.set(0, 0, rand() * tau)
        o.updateMatrix()
        sprays.setMatrixAt(cursor, o.matrix)
        sprays.setColorAt(cursor++, c.clone().multiplyScalar((0.87 + 0.29 * rand()) * (0.95 + k * 0.19)))
      }
    }
    // Billboards sway by at most 0.54 m beyond their static bounds.
    sprays.computeBoundingSphere()
    sprays.boundingSphere!.radius += 0.6
    root.add(crowns, sprays)
    start = end
  }
  const drift = petals(root)
  let wave = 0
  return {
    land(p: T.Vector3) {
      if (p.x < 136 || p.x > 385 || p.z < -175 || p.z > -48) return
      strike.value.copy(p)
      wave = Math.min(1, wave + 0.66)
      drift.rain(p)
    },
    update(t: number, dt: number, w: Walker, env: Atmos, eye: T.Vector3) {
      time.value = t
      wave *= Math.exp(-2.26 * dt)
      pulse.value = wave
      focus.value.copy(w.position).y += 8.5
      wings.value = w.flight.spread * (1 - T.MathUtils.smoothstep(w.flight.height, 3, 19))
      glow(env.night, env.sunset)
      for (const g of glows) {
        g.material.opacity =
          (0.95 * env.night + 0.46 * env.sunset) * T.MathUtils.smoothstep(eye.distanceTo(g.position), 8, 18)
        g.visible = g.material.opacity > 0.005
      }
      leaves.color
        .setRGB(
          1 - 0.8 * env.night,
          1 - 0.84 * env.night - 0.32 * env.sunset,
          1 - 0.65 * env.night - 0.43 * env.sunset,
        )
        .multiplyScalar(1 - 0.39 * env.rain - 0.32 * env.snow)
      drift.update(t, dt, w, wings.value, env)
    },
  }
}

function petals(root: T.Group) {
  const rand = random(7301)
  const geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [-0.62, 0, 0, -0.2, 0.35, 0.09, 0.48, 0.38, 0.16, 0.75, 0, 0.05, 0.48, -0.38, 0.16, -0.2, -0.35, 0.09],
      3,
    ),
  )
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5])
  const mat = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const loose = 850,
    rain = 430,
    spiral = 360,
    afloat = 375
  const batch = new T.InstancedMesh(geo, mat, loose + rain + spiral + afloat)
  batch.name = 'WindbornePetals'
  batch.frustumCulled = false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(batch)
  const o = new T.Object3D()
  const floors = new Float32Array(loose + rain)
  const seeds = Array.from({ length: batch.count }, (_, i) => {
    batch.setColorAt(i, new T.Color([0xffb3c4, 0xffdae3, 0xff729e, 0xffebdb, 0xffa9ab][i % 5]))
    return {
      x: 150 + rand() * 220,
      z: -161 + rand() * 95,
      h: 7 + rand() * 16,
      age: 200,
      u: rand(),
      v: rand(),
      phase: rand() * tau,
      r: 0.09 + rand() * 0.19,
    }
  })
  for (let i = 0; i < loose; i++) if (i % 2) seeds[i].z = -121 + rand() * 21
  for (let i = 0; i < loose; i++) floors[i] = ground(seeds[i].x, seeds[i].z)
  let cursor = 0
  return {
    rain(p: T.Vector3) {
      for (let i = 0; i < 29; i++) {
        const idx = loose + (cursor++ % rain),
          s = seeds[idx]
        s.x = p.x + rand() * 20 - 10
        s.z = p.z + rand() * 24 - 12
        s.h = 8 + rand() * 11
        s.age = 0
        floors[idx] = ground(s.x, s.z)
      }
    },
    update(t: number, dt: number, w: Walker, gust: number, env: Atmos) {
      mat.color
        .setRGB(1 - env.night * 0.51, 1 - env.night * 0.71, 1 - env.night * 0.55)
        .multiplyScalar(1 - env.rain * 0.26)
      const p = w.position
      for (let i = 0; i < batch.count; i++) {
        const s = seeds[i],
          a = t + s.phase
        let { x, z } = s,
          y = 0,
          size = s.r
        if (i < loose + rain) {
          const phase = i < loose ? (s.u + t * (0.046 + s.v * 0.058)) % 1 : (s.age += dt) / (2.6 + s.v * 1.2)
          const surge = gust * (1 - T.MathUtils.smoothstep(Math.hypot(x - p.x, z - p.z), 5, 23))
          x += sin(a * 1.59) * 1.87 + phase * 4 + surge * 6 * cos(a * 2)
          z += cos(a * 0.9) * 1.26 + surge * 6 * sin(a * 2)
          y = s.h * (1 - phase) + floors[i] + surge * 8
          size *= phase > 1 ? 0 : Math.min(1, phase * 9, (1 - phase) * 11)
          o.rotation.set(sin(2 * a) * 1.43, a * 1.41, cos(3 * a))
        } else if (i < loose + rain + spiral) {
          const u = (s.v + t * 0.59) % 1
          const dist = 3 + u * 15,
            a2 = a * 2.4 + s.u * 8
          x = p.x + dist * cos(a2)
          z = p.z + dist * sin(a2)
          y = p.y - w.flight.height + u * (4 + s.u * 12)
          size *=
            gust *
            Math.sin(u * Math.PI) *
            1.63 *
            (1 - T.MathUtils.smoothstep(Math.hypot((p.x - 262) * 0.37, p.z + 111), 39, 55))
          o.rotation.set(a * 6, a2, tau * s.u)
        } else {
          z = -174 + ((s.u * 119 + t * (0.85 + s.v * 0.28)) % 119)
          x = creekX(z) + (s.v - 0.5) * 16 + 0.4 * sin(a)
          y = level + 0.047
          size *= 1.17 * Math.min(1, Math.max(0, -creek(x, z) / 1.2))
          o.rotation.set(-Math.PI / 2, 0, 0.2 * t + s.phase)
        }
        o.position.set(x, y, z)
        o.scale.setScalar(Math.max(0, size))
        o.updateMatrix()
        batch.setMatrixAt(i, o.matrix)
      }
      batch.instanceMatrix.needsUpdate = true
    },
  }
}
