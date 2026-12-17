// Capture the real WebGL frame buffer at twice the reference dimensions.
// A fixed clock keeps the frame count independent of the encoder speed.
import { lab } from './browser-lab.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { pastureAudio } from '../src/pasture/ambience.ts'
import { duration, frame } from '../src/pasture/layout.ts'

const dir = 'test-results/pasture'
mkdirSync(dir, { recursive: true })
const audio = dir + '/pasture.f32'
const output = dir + '/山脊牧场.mp4'
const fps = 24, scale = 2, rate = 48000
const { left, right } = pastureAudio(rate)
const stereo = new Float32Array(left.length * 2)
for (let i = 0; i < left.length; i++) {
  stereo[2*i] = left[i]
  stereo[2*i+1] = right[i]
}
writeFileSync(audio, stereo)
const { p, browser, errors } = await lab(true, { viewport: { width: frame.width, height: frame.height } })
let encoder
try {
  await p.evaluate(() => window.lab.renderer.setAnimationLoop(null))
  await p.keyboard.press('g')
  await p.waitForSelector('#pasture[data-ready]')
  const size = await p.evaluate((scale) => {
    const { renderer, pasture } = window.lab
    renderer.setPixelRatio(scale)
    renderer.setSize(innerWidth, innerHeight, false)
    pasture.shot.reset()
    return [renderer.domElement.width, renderer.domElement.height]
  }, scale)
  assert.deepEqual(size, [frame.width * scale, frame.height * scale])
  encoder = spawn('ffmpeg', [
    '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', 'pipe:0',
    '-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', audio,
    '-filter:v', 'scale=in_range=full:out_range=limited:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-threads', '5', '-crf', '16', '-preset', 'medium', '-g', '48',
    '-c:a', 'aac', '-b:a', '192k', '-af', 'volume=3dB', '-movflags', '+faststart', output,
  ], { stdio: ['pipe', 'ignore', 'inherit'] })
  const done = once(encoder, 'close')
  encoder.stdin.on('error', (e) => errors.push(e.message))
  for (let i = 0; i < duration * fps; i++) {
    const bytes = await p.evaluate(([i, fps]) => {
      const { renderer, pasture } = window.lab
      const shot = pasture.shot
      shot.step(i / fps - shot.time)
      pasture.draw(0)
      return renderer.domElement.toDataURL('image/jpeg', .98).split(',')[1]
    }, [i, fps])
    assert(!errors.length, errors.join('\n'))
    const jpg = Buffer.from(bytes, 'base64')
    assert(jpg.length > 40000)
    if (!i) writeFileSync(dir + '/山脊牧场-开场.jpg', jpg)
    if (!encoder.stdin.write(jpg)) await once(encoder.stdin, 'drain')
    if (i % 96 === 0) console.log(i, '/', duration * fps)
  }
  encoder.stdin.end()
  const [code] = await done
  assert.equal(code, 0)
  assert.deepEqual(errors, [])
} finally {
  if (encoder && !encoder.stdin.writableEnded) encoder.stdin.end()
  await browser.close()
}
const { streams } = JSON.parse(execFileSync('ffprobe', [
  '-v', 'error', '-show_entries', 'stream=codec_name,width,height,nb_frames,duration,channels,r_frame_rate',
  '-of', 'json', output,
], { encoding: 'utf8' }))
assert.equal(+streams[0].nb_frames, duration * fps)
assert.equal(+streams[1].channels, 2)
assert(streams.every((s) => Math.abs(+s.duration - duration) < .04))
execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', output, '-f', 'null', '-'])
const share = dir + '/山脊牧场-分享版.mp4'
execFileSync('ffmpeg', [
  '-v', 'error', '-y', '-i', output, '-vf', 'scale=1340:724:flags=lanczos,format=yuv420p',
  '-c:v', 'libx264', '-threads', '4', '-crf', '20', '-preset', 'slow', '-c:a', 'copy', '-movflags', '+faststart', share,
])
execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', share, '-f', 'null', '-'])
console.log(output, streams, share)
