import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createCameraTrack } from '../shared/studio/camera.js'

test('episode pages and the project template use the same studio layout', () => {
  for (const episode of ['afterfall/episodes/ep01', 'afterfall/episodes/ep02', '_template/episodes/ep01']) {
    const base = new URL('../projects/' + episode + '/', import.meta.url)
    const html = readFileSync(new URL('index.html', base), 'utf8')
    assert.match(html, /href="\/shared\/studio\/studio.css"/)
    assert.doesNotMatch(html, /id="timelineDock"/)
    assert.match(readFileSync(new URL('main.js', base), 'utf8'), /from '\/shared\/studio\/main.js'/)
  }
})

test('camera edits and sample counts stay local to the selected episode', () => {
  const shot = {
    id: 'one', start: 0, end: 9, easing: 'linear',
    posA: [0, 0, 5], posB: [9, 0, 5], tgtA: [0, 0, 0], tgtB: [0, 0, 0]
  }
  const defaults = { DEFAULT_CAMERA_SHOTS: [shot] }
  const a = createCameraTrack({ fps: 24, durationFrames: 10 }, defaults)
  const b = createCameraTrack({ fps: 30, durationFrames: 20 }, defaults)
  const edit = a.getDefaultStudioData()
  edit.shots[0].posB[0] = 18
  a.setActiveShots(edit.shots)
  assert.equal(a.evaluateDirectorCamera(9).pos[0], 18)
  assert.equal(b.evaluateDirectorCamera(9).pos[0], 9)
  assert.equal(a.sampleCameraCurve().length, 5)
  assert.equal(b.sampleCameraCurve().length, 10)
  assert.equal(b.evaluateDirectorCamera(19).inGap, true)
  assert.deepEqual(createCameraTrack({ fps: 24, durationFrames: 1296 }).getDefaultStudioData().shots, [])
})
