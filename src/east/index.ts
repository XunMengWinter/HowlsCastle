import * as T from 'three'
import type { SceneProgress } from '../journey'
import type { Walker } from '../walk'
import type { Atmos } from '../sky'
import type { Buildings } from '../buildings'
import type { Soundscape } from '../sound'
import { trailBoards } from './details'
import { shoreline } from './water'
import { valley } from './valley'
import { town } from './town'
import { visitAt, type Place } from './trails'

export function eastCountry(scene: T.Scene, buildings: Buildings, sound: Soundscape, journey: SceneProgress) {
  const root = new T.Group(),
    blossoms = new T.Group(),
    seaport = new T.Group()
  root.name = 'EasternTrails'
  blossoms.name = 'CherryValley'
  seaport.name = 'CoastalTown'
  root.add(blossoms, seaport)
  trailBoards(root)
  root.visible = false
  scene.add(root)
  function reflect(group: T.Group) {
    // Only opaque silhouettes and lights are visible in the small planar pass.
    group.traverse((part) => {
      if (
        part instanceof T.Sprite ||
        part instanceof T.Points ||
        part.name === 'CherryBlossoms' ||
        part.name === 'WindbornePetals' ||
        part.name === 'WhiteGulls' ||
        part.name === 'SignalAnswer'
      ) {
        // The main camera sees layer 1. Keep small particles and glows
        // out of the reflection pass for the original lake as well.
        part.layers.set(1)
        return
      }
      part.layers.enable(2)
    })
  }
  let wet: ReturnType<typeof shoreline> | undefined
  let grove: ReturnType<typeof valley> | undefined
  let harbour: ReturnType<typeof town> | undefined
  let previous: Place | undefined
  return {
    land(p: T.Vector3) {
      if (root.visible && blossoms.visible) grove?.land(p)
    },
    update(active: boolean, walker: Walker, camera: T.Camera, env: Atmos, t: number, dt: number) {
      const eye = camera.position,
        p = walker.position
      root.visible = active && Math.max(p.x, eye.x) > 63
      if (!root.visible) {
        previous = undefined
        return
      }
      const dist = (x: number, z: number) =>
        Math.min(Math.hypot(x - eye.x, z - eye.z), Math.hypot(x - p.x, z - p.z))
      wet ??= shoreline(root)
      wet(t, env)
      blossoms.visible = dist(265, -110) < 233
      if (blossoms.visible) {
        if (!grove) {
          grove = valley(blossoms)
          reflect(blossoms)
        }
        grove.update(t, dt, walker, env, eye)
      }
      seaport.visible = dist(457, 14) < 244
      if (seaport.visible) {
        if (!harbour) {
          harbour = town(seaport, buildings)
          reflect(seaport)
        }
        harbour(t, env, camera, journey.signal)
      }
      if (!dt) return
      const place = walker.flight.stage === 'ground' ? visitAt(p) : undefined
      if (place && previous !== place) {
        const hz = place === 'beacon' ? 392 : place === 'ancient' ? 880 : place === 'piazza' ? 523.25 : 659.25
        sound.tone(hz, hz * 0.997, 0.12, 2.6)
        sound.tone(hz * 1.5, hz * 1.493, 0.064, 2.1, 'sine', 0.16)
      }
      previous = place
    },
  }
}
