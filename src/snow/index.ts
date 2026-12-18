import * as T from 'three'
import { highCountry } from './rocks'
import { shelters } from './landmarks'
import { v } from '../math'
import { stationAt, type Station } from './terrain'
import type { Walker } from '../walk'
import type { Atmos } from '../sky'
import type { Soundscape } from '../sound'

export function snowCountry(scene: T.Scene, sound: Soundscape) {
  const group = new T.Group()
  group.name = 'NorthernRange'
  group.visible = false
  scene.add(group)
  const anchor = { value: v() }
  let update: ReturnType<typeof shelters> | undefined
  let details: ReturnType<typeof highCountry> | undefined
  let previous: Station | undefined,
    ringing = 0
  return (active: boolean, walker: Walker, cam: T.Camera, env: Atmos, t: number, dt: number, print = false) => {
    const p = walker.position
    const near = Math.min(p.z, cam.position.z)
    group.visible =
      active &&
      near < 47 &&
      Math.max(p.z, cam.position.z) > -781 &&
      Math.min(Math.abs(cam.position.x - 18), Math.abs(p.x - 18)) < 423
    if (!group.visible) {
      previous = undefined
      return
    }
    if (!update) {
      details = highCountry(group, anchor)
      update = shelters(group)
    }
    // The lake panorama supplies its own peaks. A parked castle to the north
    // must not draw distant crags above the unloaded terrain behind the lake.
    group.visible = Math.hypot(cam.position.x - 184, cam.position.z - 63) > 64
    details!(cam.position, print)
    anchor.value.copy(p).y += 9
    const spot = walker.flight.stage === 'ground' ? stationAt(p) : undefined
    ringing = Math.max(0, ringing - dt * 0.24)
    if (spot && spot !== previous) {
      const hz = spot === 'lodge' ? 523.25 : spot === 'tarn' ? 659.25 : 783.99
      if (spot === 'summit') ringing = 1
      sound.tone(hz, hz * 0.998, 0.16, 2.35)
      sound.tone(hz * 1.5, hz * 1.49, 0.115, 2.6, 'sine', 0.19)
      if (ringing === 1) sound.tone(hz * 0.5, hz * 0.498, 0.23, 3.7, 'sine', 0.53)
    }
    previous = spot
    update(t, env.night, env.sunset, ringing)
  }
}
