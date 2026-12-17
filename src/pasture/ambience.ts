import { random, sin, tau } from '../math.ts'
import { Walker } from '../walk.ts'
import { cadence, crossing, duration, rate, resetPass } from './layout.ts'
import type { Soundscape } from '../sound.ts'

// The distant impacts follow the actual hoof contacts, delayed by the trip
// from the far crest. Nothing in this score depends on a system clock.
export function footbeats() {
  const actor = new Walker()
  resetPass(actor)
  const beats: number[] = []
  for (let i = 1; i <= duration * rate; i++) {
    actor.step(cadence / rate, 0, false, () => beats.push((i / rate + crossing) % duration))
  }
  return beats.sort((a, b) => a - b)
}

// Original stereo foley, synthesised once on the first sound gesture.
// Wrap the tails of calls across the end of the loop.
export function pastureAudio(rate: number) {
  const samples = rate * duration
  const left = new Float32Array(samples), right = new Float32Array(samples)
  const randomValue = random(5280)
  const noise = () => 2 * randomValue() - 1
  function event(start: number, seconds: number, pan: number, sample: (t: number) => number) {
    const first = Math.round((start + duration) * rate)
    for (let i = 0; i < seconds * rate; i++) {
      const t = i / rate, at = (first + i) % samples
      const value = sample(t) * Math.min(1, t * 250, (seconds - t) * 30)
      left[at] += value * Math.sqrt(.5 - .45 * pan)
      right[at] += value * Math.sqrt(.5 + .45 * pan)
    }
  }
  for (const side of [-1, 1]) {
    let lo = 0, low = 0, hi = 0
    const filter = (hz: number) => 1 - Math.exp(-tau * hz / rate)
    const a = filter(420), b = filter(100), c = filter(2400)
    event(0, duration, side, (t) => {
      const w = t / duration * tau
      const r = noise()
      lo += a * (r - lo)
      low += b * (lo - low)
      hi += c * (r - hi)
      const gust = .86 + .31 * sin(3*w+side*.32) + .17 * sin(7*w) + .38 * sin(w+2.8)
      const rustle = .12 + .036 * sin(13*w+side)
      return (.24 * (lo - low) + .031 * (hi - lo) + .012 * rustle * r) * gust
    })
  }
  for (const t of footbeats()) {
    let low = 0, mid = 0
    event(t + .76, 2.24, -.33, (u) => {
      const r = noise()
      low += (r - low) * (1 - Math.exp(-1240/rate))
      mid += (r - mid) * (1 - Math.exp(-6900/rate))
      const ring = sin(tau * (49*u + 2.2*(1-Math.exp(-17*u)))) + .37*sin(tau*92.3*u)
      return .21 * ring * Math.exp(-4.7*u) + low * .79 * Math.exp(-2.45*u)
        + .12 * mid * Math.exp(-9*u) + .035 * sin(tau*365*u) * Math.exp(-8*u)
    })
    event(t + .43, .49, -.27, (u) => .022 * sin(tau*(179*u-64*u*u)) * sin(tau*u/.98) ** 2)
  }
  for (const [at, pitch, pan] of [
    [.82, 956, .31], [1.13, 976, .3], [3.91, 1370, .52], [6.27, 812, .18],
    [8.45, 1064, .36], [8.92, 1049, .34], [12.31, 953, .29], [14.66, 812, .19],
    [15.03, 801, .2], [17.55, 1375, .53], [21.7, 947, .33], [22.17, 962, .33],
  ]) {
    const amplitude = .018 + randomValue() * .028
    for (const [ratio, gain, decay] of [[1,1,3.9], [1.019,.67,5.9], [2.64,.52,7.1], [4.08,.25,8.5]]) {
      event(at, 1.84, pan, (u) => amplitude * gain * sin(tau * pitch * ratio * u) * Math.exp(-decay * u))
    }
  }
  for (const [time, pan, key] of [[2.16,-.72,2300], [10.09,.69,2880], [16.18,-.4,2050]]) {
    for (let j = 0; j < 4; j++) {
      const hz = key * (1 + .14 * sin(j * 2.45))
      event(time + j * .18, .146, pan, (t) =>
        .028 * sin(tau * hz * (t + .63*t*t) + 5 * sin(t*64)) * sin(Math.PI * t / .146) ** 2)
    }
  }
  return { left, right }
}

export function pastureSound(sound: Soundscape) {
  let buffer: AudioBuffer | undefined
  let source: AudioBufferSourceNode | undefined
  let volume: GainNode | undefined
  function sync(active: boolean, playing: boolean, offset: number) {
    const ctx = sound.ctx
    if (!ctx) return
    const now = ctx.currentTime
    sound.master!.gain.setTargetAtTime(!active && sound.enabled ? .35 : 0, now, .08)
    if (source) {
      volume!.gain.setTargetAtTime(0, now, .022)
      source.stop(now + .14)
      source = undefined
    }
    if (!active || !playing || !sound.enabled) return
    if (!buffer) {
      const rate = 24000
      const { left, right } = pastureAudio(rate)
      buffer = ctx.createBuffer(2, left.length, rate)
      buffer.copyToChannel(left, 0)
      buffer.copyToChannel(right, 1)
    }
    volume = ctx.createGain()
    volume.gain.value = 0
    volume.gain.setTargetAtTime(.67, ctx.currentTime, .08)
    source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(volume).connect(ctx.destination)
    source.start(0, offset)
  }
  return sync
}
