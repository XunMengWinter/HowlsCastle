import { destination, placeIds, places, backToLake, wayBack } from '../east/trails.ts'
import { distance, paths, type Point } from '../world.ts'
import { crest, isFarmTarget, waterMeadow } from './range.ts'
import { descentEnd, returning, stations, stationTarget } from '../snow/terrain.ts'

// Both entries, the crossing above the stream and the original loop share
// junctions. Precompute a shortest path tree for each destination. Guidance
// never writes position, heading, cruise state or simulated controls.
type Junction = Point & { links: Junction[] }
const vertices = new Map<string, Junction>()
const edges: { from: Junction; to: Junction; dx: number; dz: number; length: number }[] = []
function vertex(p: Point) {
  const key = Math.round(p.x) + ',' + Math.round(p.z)
  if (!vertices.has(key)) vertices.set(key, { x: p.x, z: p.z, links: [] })
  return vertices.get(key)!
}
for (const path of paths) {
  for (let i = 1; i < path.length; i++) {
    const from = vertex(path[i - 1]),
      to = vertex(path[i])
    from.links.push(to)
    to.links.push(from)
    edges.push({ from, to, dx: to.x - from.x, dz: to.z - from.z, length: distance(from, to) })
  }
}
function towards(goal: Point) {
  const pending = new Set(vertices.values())
  const cost = new Map<Junction, number>([[vertex(goal), 0]])
  const next = new Map<Junction, Junction>()
  while (pending.size) {
    let best: Junction | undefined
    for (const p of pending) {
      if (!best || (cost.get(p) ?? Infinity) < (cost.get(best) ?? Infinity)) best = p
    }
    if (!best || !cost.has(best)) break
    pending.delete(best)
    for (const p of best.links) {
      const alt = cost.get(best)! + distance(best, p)
      if (alt >= (cost.get(p) ?? Infinity)) continue
      cost.set(p, alt)
      next.set(p, best)
    }
  }
  return { cost, next }
}
const toMeadow = towards(waterMeadow),
  toCrest = towards(crest),
  back = towards(descentEnd)
const north = { lodge: towards(stations.lodge), tarn: towards(stations.tarn), summit: towards(stations.summit) }

const east = new Map(placeIds.map((id) => [id, towards(places[id])]))
const toCape = towards(wayBack)
export function pastureRoute(p: Point, target: Point): Point[] {
  if (distance(p, target) < 16) return [target]
  const visit = destination(target)
  const station = stationTarget(target)
  const { cost, next } = visit
    ? east.get(visit)!
    : backToLake(target)
      ? toCape
      : station
        ? north[station]
        : returning(target)
          ? back
          : isFarmTarget(target)
            ? toMeadow
            : toCrest
  let first: Junction | undefined
  let nearest = Infinity,
    x = 0,
    z = 0
  for (const { from, to, dx, dz, length } of edges) {
    const u = Math.max(0, Math.min(1, ((p.x - from.x) * dx + (p.z - from.z) * dz) / (length * length)))
    const px = from.x + dx * u,
      pz = from.z + dz * u
    const gap = (p.x - px) ** 2 + (p.z - pz) ** 2
    if (gap >= nearest) continue
    nearest = gap
    x = px
    z = pz
    first = cost.get(from)! + u * length < cost.get(to)! + (1 - u) * length ? from : to
  }
  const path: Point[] = nearest > 12 ** 2 ? [{ x, z }] : []
  while (first && next.has(first)) {
    if (distance(p, first) > 5) path.push({ x: first.x, z: first.z })
    first = next.get(first)
  }
  path.push(target)
  return path
}
