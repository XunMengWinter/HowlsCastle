import { v } from './math.ts'

// Tripo Y-up, +X forward. Measurements in the 16-unit source frame.
export const unit = 18 / 16
export const mount = (x: number, y: number, z: number) => v(x * unit, y * unit - 1, z * unit)

// Each ankle and sole is different. Order is rear -Z, rear +Z, front -Z, front +Z.
export const joints = [
  [mount(-2.48, -5.16, -3.02), mount(-3.12, -6.16, -4.19), mount(-3.24, -7.32, -4.2), -7.93],
  [mount(-2.56, -5.16, 3.14), mount(-3.29, -6.16, 4.3), mount(-3.24, -7.32, 4.25), -7.93],
  [mount(2.74, -5.16, -2.46), mount(3.61, -6.16, -3.64), mount(3.59, -7.32, -3.62), -7.99],
  [mount(3.01, -5.16, 2.85), mount(4.29, -6.16, 3.47), mount(4.32, -7.32, 3.45), -7.89],
] as const
