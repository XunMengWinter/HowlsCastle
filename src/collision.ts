import { clamp, cos, ground, sin } from './math.ts'
import { solidsAt } from './village.ts'
import type { Solid } from './landmarks.ts'
import { regionAt, safeGround, type Point } from './world.ts'

// Sweep the full turn, including the rear wing tips. The radius is independent
// of camera, LOD and gait phase, so turning in place cannot deepen contact.
export const walkingRadius = 11.4, flyingRadius = 15.6
const underside = 1.6

function surface(p: Point, s: Solid) {
  const dx = p.x - s.x, dz = p.z - s.z
  const c = cos(s.yaw), a = sin(s.yaw)
  const u = dx * c - dz * a, v = dz * c + dx * a
  const x = u - clamp(u, -s.halfX, s.halfX), z = v - clamp(v, -s.halfZ, s.halfZ)
  const d = Math.hypot(x, z)
  return { gap: d - s.radius, nx: (x * c + z * a) / (d || 1), nz: (z * c - x * a) / (d || 1) }
}

// Upper envelope measured with the chimney, body sway and wing stroke.
const height = 19.2
function belowLintel(p: Point, s: Solid) {
  return s.bottom !== undefined && ground(p.x, p.z) + height < s.bottom
}

export function room(p: Point, radius = walkingRadius) {
  return solidsAt(p).every((s) => (radius === walkingRadius && belowLintel(p, s)) || surface(p, s).gap >= radius)
}

export function relocate(p: Point) {
  if (safeGround(p) && room(p)) return p
  const region = regionAt(p)
  for (let r = 1; r <= 64; r++) {
    const samples = Math.ceil(2 * Math.PI * r)
    for (let i = 0; i < samples; i++) {
      const angle = i * 2 * Math.PI / samples
      const q = { x: p.x + cos(angle) * r, z: p.z + sin(angle) * r }
      if (regionAt(q) === region && safeGround(q) && room(q)) return q
    }
  }
  return { x: 0, z: 0 }
}

// Each supporting plane bounds the entire step, including a thin wall between
// frames. Limit only the inward velocity. Retain the tangent for wall sliding.
export function constrain(p: Point, dx: number, dz: number, dt: number, altitude?: number) {
  const flying = altitude !== undefined
  const radius = flying ? flyingRadius : walkingRadius
  const parts = solidsAt(p)
  const floor = flying ? ground(p.x, p.z) + altitude : -Infinity
  let blocked = false
  const contacts = []
  for (const s of parts) {
    if ((!flying && belowLintel(p, s)) || floor >= s.top + underside - 1e-6) continue
    const { gap, nx, nz } = surface(p, s)
    const free = gap - radius
    if (free > 12) continue
    const limit = free < 0.015 ? 0 : Math.min(1, dt * (flying ? 1.65 : 2)) * free
    contacts.push({ nx, nz, limit })
    if (free < 0.021 && dx * nx + dz * nz < -limit) blocked = true
  }
  for (let i = 0; i < 4; i++) {
    let changed = false
    for (const { nx, nz, limit } of contacts) {
      const inward = -dx * nx - dz * nz - limit
      if (inward <= 1e-9) continue
      dx += nx * inward
      dz += nz * inward
      changed = true
    }
    if (!changed) break
  }
  if (contacts.some(({ nx, nz, limit }) => -dx * nx - dz * nz > limit + 1e-6)) dx = dz = 0
  const next = { x: p.x + dx, z: p.z + dz }
  let roof = -Infinity
  if (flying) {
    for (const s of parts) {
      if (surface(next, s).gap < radius) roof = Math.max(roof, s.top + underside)
    }
  }
  return { ...next, dx, dz, blocked, roof }
}
