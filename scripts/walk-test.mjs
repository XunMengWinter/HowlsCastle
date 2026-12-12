import assert from 'node:assert/strict'
import { Walker, stride } from '../src/walk.ts'
import { ground } from '../src/math.ts'
for (const fps of [15, 30, 60, 120]) {
  const w = new Walker()
  let hits = 0,
    minClear = 1,
    travel = 0,
    maxStretch = 0
  for (let frame = 0; frame < fps * 360; frame++) {
    const t = frame / fps
    w.moving = !(t > 222 && t < 236)
    const old = w.feet.map((f) => (f.swing ? null : f.position.clone()))
    const yaw = w.feet.map((f) => f.yaw)
    const root = w.position.clone()
    w.step(1 / fps, t > 190 && t < 220 ? Math.sin(t * 0.7) : 0, t > 90 && t < 180, () => hits++)
    travel += Math.hypot(root.x - w.position.x, root.z - w.position.z)
    for (const [i, f] of w.feet.entries()) {
      const { x, y, z } = f.position
      const clear = y - ground(x, z)
      if (!f.swing) {
        assert(Math.abs(clear) < 1e-6)
        if (old[i]) {
          assert(old[i].equals(f.position))
          assert.equal(f.yaw, yaw[i])
        }
      }
      if (t > 227 && t < 235) assert(!f.swing)
      minClear = Math.min(minClear, clear)
      maxStretch = Math.max(maxStretch, Math.hypot(x - w.position.x, z - w.position.z))
    }
  }
  console.log({ fps, travel, hits, minClear, maxStretch })
  assert(travel > 710 && travel < 750)
  assert(Math.abs(hits - 4 * travel / stride) < 8)
  assert(maxStretch < 10)
  assert(minClear > -0.04)
}
