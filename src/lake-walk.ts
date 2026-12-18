import { bankAt } from './lake-path.ts'
import { clamp, cos, lerp, sin, tau } from './math.ts'

export type Companion = 'Howl' | 'Sophie' | 'Markl'
type Action = 'watch' | 'wave' | 'flowers' | 'wait'
type Visit = [arrival: number, metres: number, shoreward: number, stay: number, action: Action, gaze?: number]

// Each actor makes their own stops. The boy doubles back to the others at
// the flower bank. Signed offsets are relative to the shore, never the lens.
export const strollPeriod = 360
const visits: Record<Companion, Visit[]> = {
  Howl: [
    [0, 1, 0.22, 4, 'watch'], [32, 28, 0.93, 5, 'wait'], [60, 50, 1.28, 8, 'watch'],
    [95, 79, 1.28, 4, 'wave'], [123, 104, 1.28, 6, 'watch'], [151, 127, 0.09, 3, 'wait'],
    [174, 147, 1.15, 9, 'watch'], [209, 121, -1.28, 6, 'wave'], [236, 99, -1.13, 4, 'wait'],
    [263, 74, -1.28, 8, 'watch'], [298, 46, -1.28, 6, 'wait'], [329, 20, 1.25, 7, 'watch'],
  ],
  Sophie: [
    [0, 2.6, 0.36, 3, 'wait'], [23, 21, -1.28, 7, 'flowers'], [56, 47.8, -1.28, 5, 'watch'],
    [82, 67, -0.92, 5, 'flowers'], [109, 93, -1.22, 2, 'wait'], [134, 112, -1.28, 7, 'flowers'],
    [169, 141, -0.15, 3, 'wave'], [178, 145.8, 0.02, 4, 'watch'], [201, 126, -0.06, 5, 'flowers'],
    [231, 102, 1.27, 6, 'wait'], [255, 84, 0.46, 5, 'flowers'], [285, 60, 0.02, 4, 'watch'],
    [310, 40.1, 0.3, 6, 'flowers'], [340, 15, -1.23, 5, 'wait'],
  ],
  Markl: [
    [0, 3.8, -1.09, 5, 'wave'], [19, 23, -0.14, 4, 'wait'], [38, 34, -0.36, 3, 'watch'],
    [46, 30, 0.08, 2, 'wave'], [66, 53, 0.29, 3, 'wait'], [86, 75, -0.22, 6, 'watch'],
    [106, 94, -0.52, 3, 'wave'], [115, 97.7, 0.03, 4, 'wave', -2.15], [131, 113, -0.47, 3, 'watch'],
    [140, 108, 0.56, 3, 'wave'], [159, 128, -0.31, 2, 'wait'], [175, 144, -1.28, 4, 'wave'],
    [197, 125, 0.76, 3, 'watch'], [205, 129, 0.94, 3, 'wave'], [229, 104, -0.2, 5, 'wait'],
    [253, 80, 0.52, 4, 'wave'], [275, 64, 0.99, 4, 'watch'], [284, 68, -0.06, 2, 'wave'],
    [307, 44, 1.27, 3, 'wait'], [329, 21, 0.14, 5, 'wave'], [351, 1.8, -0.48, 3, 'watch'],
  ],
}

const smooth = (x: number) => x * x * (3 - 2 * x)
const wrap = (x: number, length: number) => x - Math.floor(x / length) * length
const origin = 114
function plan(who: Companion, stride: number) {
  const points = visits[who]
  const direction = (from: Visit, to: Visit) => to[1] < from[1] ? Math.PI : 0
  let total = 0
  // Keep an integer number of strides per span so the gait phase wraps continuously.
  const spans = points.flatMap((stop, i) => {
    const next = points[(i + 1) % points.length]
    const prev = points[(i + points.length - 1) % points.length]
    const [start, s, side, pause, action] = stop
    const move = start + pause, end = next[0] || strollPeriod
    const duration = end - move
    const incoming = direction(prev, stop), outgoing = direction(stop, next)
    const length = Math.abs(next[1] - s)
    const ramp = Math.min(.96, duration * .25)
    const speed = length / (duration - ramp)
    const cycle = total
    const resting = Math.ceil(pause * .86)
    const walking = Math.ceil(Math.max(speed * duration / stride, duration * (who === 'Markl' ? 1.02 : .78)))
    total += resting + walking
    const wave = who === 'Markl' ? .45 : .22
    return [
      { start, cycle, hz: resting / pause, at(t: number) {
        const ramp = Math.min(1.65, pause * .45)
        const inTurn = clamp(t / ramp, 0, 1), outTurn = clamp((pause - t) / ramp, 0, 1)
        const rest = smooth(inTurn) * smooth(outTurn)
        const gaze = stop[5] ?? {
          watch: Math.PI / 2, wait: Math.PI * .44,
          flowers: incoming ? Math.PI + .62 : -.62, wave: incoming ? .67 : 2.65,
        }[action]
        const turn = lerp(t < pause / 2 ? incoming : outgoing, gaze, rest)
        return { s, side, turn, speed: 0, action, rest, turning: sin(Math.PI * Math.min(inTurn, outTurn)) }
      } },
      { start: move, cycle: cycle + resting, hz: walking / duration, at(t: number) {
        const edge = Math.min(t, duration - t)
        const d = edge < ramp ? edge * edge / (2 * ramp) : edge - ramp / 2
        const u = (t < duration / 2 ? d : duration - ramp - d) / (duration - ramp)
        const rhythm = tau * u
        const fraction = u + .010 * sin(rhythm * 2) * (i % 2 ? 1 : -1)
        const lateral = lerp(side, next[2], smooth(u)) + wave * sin(rhythm) * sin(Math.PI * u)
        return { s: lerp(s, next[1], fraction), side: lateral, turn: outgoing,
          speed: speed * Math.min(1, edge / ramp) * (1 + .020 * tau * cos(2 * rhythm) * (i % 2 ? 1 : -1)),
          action, rest: 0, turning: 0 }
      } },
    ]
  })
  function at(time: number) {
    const t = wrap(time + origin, strollPeriod)
    const span = spans.find((_, i) => i + 1 === spans.length || spans[i + 1].start > t)!
    const state = span.at(t - span.start)
    const { x, z, yaw } = bankAt(state.s)
    return {
      ...state, x: x + cos(yaw) * state.side, z: z - sin(yaw) * state.side,
      yaw: yaw + state.turn, cycle: span.cycle + (t - span.start) * span.hz,
    }
  }
  function atCycle(index: number) {
    const cycle = wrap(index, total)
    const span = spans.find((_, i) => i + 1 === spans.length || spans[i + 1].cycle > cycle)!
    return at(span.start + (cycle - span.cycle) / span.hz - origin)
  }
  return { at, atCycle }
}
export const stroll = { Howl: plan('Howl', 1.06), Markl: plan('Markl', .72), Sophie: plan('Sophie', .86) }

// Project all three travellers into a lakeside lens. Widen smoothly as they
// spread out and keep looking over the water as the bank turns around the bay.
function framing(t: number, aspect: number, close: boolean, compact: boolean) {
  const party = [stroll.Howl.at(t), stroll.Markl.at(t), stroll.Sophie.at(t)]
  const { yaw: tangent } = bankAt((party[0].s + party[1].s + party[2].s) / 3)
  const yaw = tangent - Math.PI / 2 + .72 * cos(tau * (t + origin - 90) / strollPeriod)
  const dx = sin(yaw), dz = cos(yaw)
  const us = party.map(p => p.x * dz - p.z * dx)
  const vs = party.map(p => p.x * dx + p.z * dz)
  const u = (Math.min(...us) + Math.max(...us)) / 2
  const v = (Math.min(...vs) + Math.max(...vs)) / 2
  const x = u * dz + v * dx, z = v * dz - u * dx
  const depth = Math.max(...vs) - v
  const width = Math.max(...us) - u
  const radius = (width + .66) / (.304 * aspect)
  const back = depth + Math.max(compact ? 5.45 : 4, radius) * (close ? 1 : 1.42)
  return { x, z, yaw, back, depth }
}

// Average ahead and behind the current time to soften pans when people pass.
// This gives K photography the same framing without advancing simulation.
export function lakeFrame(t: number, aspect: number, close: boolean, compact: boolean) {
  let x = 0, z = 0, yaw = 0, back = 0, depth = 0
  for (let i = -3; i <= 3; i++) {
    const pose = framing(t + i * .6, aspect, close, compact)
    const w = (4 - Math.abs(i)) / 16
    x += pose.x * w
    z += pose.z * w
    yaw += pose.yaw * w
    back += pose.back * w
    depth += pose.depth * w
  }
  // On phones, widen the lens before moving the camera into the woods.
  const full = back + .28
  const distance = Math.min(full, 11 + depth)
  const zoom = (distance - depth) / (full - depth)
  return { x, z, yaw, dx: sin(yaw), dz: cos(yaw), back: distance, zoom }
}
