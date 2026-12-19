// The two levels share x/z, never the ground height or the save's safe flag.
import { distance, type Point } from '../world.ts'

export const gate = { x: 18, z: 56 }
export const island = { x: -49, z: 56 }
export const tower = { x: island.x - 26, z: island.z - 3 }
export const towerGap = 18
export const deck = 51
export const deckFloor = () => deck
export const landingRadius = 15
export const rim = 46
export const islandTarget = (p: Point | null) => p && (distance(p, gate) === 0 || distance(p, island) === 0)
export const routePoint = (stage: number) => (stage === 1 ? gate : island)
