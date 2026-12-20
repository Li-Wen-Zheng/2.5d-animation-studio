import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildScene } from './scene.js'
import { createActors } from './actors2d.js'
import { timeline, sampleMotion, drawEffects } from './motion.js'
import { sampleRate, renderAudio } from './audio.js'
import { applyAtmosphere, drawAtmosphereOverlay } from './atmosphere.js'
import { encode } from '/demo/src/video.js'

const WIDTH = 1280
const HEIGHT = 720

const STAGE_META = {
  scene: {
    badge: 'Step 3a · 3D 场景审阅',
    hud: '拖动鼠标环绕，滚轮缩放（自由检查 3D 场景）',
    hint: '请检查 3D 场景构图、比例、材质与整体画风。满意后回复确认，再开始制作 2D 人物。'
  },
  characters: {
    badge: 'Step 3b · 2D 人物审阅',
    hud: '拖动鼠标环绕，滚轮缩放（检查 2D 人物与 3D 场景融合度）',
    hint: '请检查 2D 人物造型、配色、描边与站位比例。满意后进入 Step 4 运镜策略与动作制作。'
  },
  animation: {
    badge: 'Step 4b · 动作、运镜与特效预览',
    hud: '空格播放/暂停 · 方向键逐帧 · 可切换自由视角检查穿帮',
    hint: '请播放观看实际运镜、人物动作与特效效果。满意后进入 Step 5 添加音效、音乐与氛围。'
  },
  final: {
    badge: 'Step 5 · 音效、音乐与氛围终审',
    hud: '空格播放/暂停 · 含氛围灯光与音频预览',
    hint: '请完整审阅画面氛围、音乐与音效。只有你明确确认后，才执行「导出 WebM」。'
  }
}

const $ = (id) => document.getElementById(id)
const params = new URLSearchParams(location.search)
let stage = STAGE_META[params.get('stage')] ? params.get('stage') : 'scene'

const screen = $('screen')
const compositeCtx = screen.getContext('2d')

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true })
renderer.setSize(WIDTH, HEIGHT, false)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(40, WIDTH / HEIGHT, 0.1, 100)
const controls = new OrbitControls(camera, screen)
controls.enableDamping = true
controls.dampingFactor = 0.08

const sceneBundle = buildScene(scene)
const actorsBundle = createActors(scene)

const defPos = sceneBundle.defaultCamera?.position ?? [0, 1.8, 5.2]
const defTarget = sceneBundle.defaultCamera?.target ?? [0, 1.0, 0]
camera.position.set(...defPos)
controls.target.set(...defTarget)
controls.update()

let frame = 0
let playing = false
let freeCam = false
let soundOn = true
let lastTime = 0
let accTime = 0
let audioCtx = null
let audioSource = null
let pcmBuffer = null
let projectTitle = '2.5D 动画预览'
let episodeId = 'ep01'

async function loadMeta() {
  try {
    const [proj, state] = await Promise.all([
      fetch('../../project.json').then((r) => (r.ok ? r.json() : null)),
      fetch('./state.json').then((r) => (r.ok ? r.json() : null))
    ])
    if (proj?.title) projectTitle = proj.title
    if (state?.episode) episodeId = state.episode
    $('projectTitle').textContent = `《${projectTitle}》 · ${episodeId}`
    document.title = `${projectTitle} (${episodeId}) - 2.5D 预览`
  } catch {
    // 忽略元数据读取失败，保持默认标题
  }
}

function getPcm() {
  if (!pcmBuffer) {
    pcmBuffer = renderAudio(timeline.durationFrames / timeline.fps)
  }
  return pcmBuffer
}

function stopAudio() {
  if (audioSource) {
    try { audioSource.stop() } catch {}
    audioSource = null
  }
}

function startAudio() {
  stopAudio()
  if (stage !== 'final' || !soundOn || !playing || !window.AudioContext) return
  audioCtx ??= new AudioContext()
  audioCtx.resume()
  const pcm = getPcm()
  const buf = audioCtx.createBuffer(1, pcm.length, sampleRate)
  buf.copyToChannel(pcm, 0)
  audioSource = audioCtx.createBufferSource()
  audioSource.buffer = buf
  audioSource.loop = true
  audioSource.connect(audioCtx.destination)
  audioSource.start(0, frame / timeline.fps)
}

function toast(msg) {
  $('notice').textContent = msg
}

function resetOrbitCamera() {
  camera.position.set(...defPos)
  controls.target.set(...defTarget)
  controls.update()
}

function syncUI() {
  const meta = STAGE_META[stage]
  $('stageBadge').textContent = meta.badge
  $('hud').textContent = meta.hud
  $('stageHint').textContent = meta.hint
  document.querySelectorAll('#stageTabs button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.stage === stage)
  })

  const showAnim = stage === 'animation' || stage === 'final'
  $('transportRow').hidden = !showAnim
  $('toggleCam').hidden = !showAnim
  $('toggleCam').textContent = freeCam ? '切回导演镜头' : '自由视角'
  $('toggleSound').hidden = stage !== 'final'
  $('toggleSound').textContent = `声音：${soundOn ? '开' : '关'}`
  $('exportBtn').hidden = stage !== 'final'

  $('scrubber').max = String(timeline.durationFrames - 1)
  $('scrubber').value = String(frame)
  const seg = timeline.segments.find((s) => frame >= s.start && frame <= s.end)?.label ?? ''
  $('frameInfo').textContent = `F ${String(frame).padStart(3, '0')} / ${timeline.durationFrames - 1}${seg ? ' · ' + seg : ''}`

  actorsBundle.group.visible = stage !== 'scene'
  controls.enabled = !showAnim || freeCam
  applyAtmosphere(scene, renderer, sceneBundle, stage === 'final')
}

function drawFrame(targetFrame = frame) {
  const showAnim = stage === 'animation' || stage === 'final'
  if (showAnim) {
    sampleMotion(targetFrame, actorsBundle, camera, { useDirectorCamera: !freeCam })
  } else {
    controls.update()
    if (stage === 'characters') {
      actorsBundle.actors.forEach((a) => {
        a.setPosition(...a.spec.position)
        a.setPose({})
      })
    }
  }

  renderer.render(scene, camera)
  compositeCtx.drawImage(renderer.domElement, 0, 0, WIDTH, HEIGHT)

  if (showAnim) {
    drawEffects(compositeCtx, targetFrame, WIDTH, HEIGHT)
  }
  if (stage === 'final') {
    drawAtmosphereOverlay(compositeCtx, WIDTH, HEIGHT, targetFrame)
  }
}

function setStage(nextStage) {
  if (!STAGE_META[nextStage]) return
  playing = false
  stopAudio()
  $('playBtn').textContent = '▶ 播放'
  stage = nextStage
  freeCam = false
  const url = new URL(location.href)
  url.searchParams.set('stage', stage)
  history.replaceState(null, '', url)
  if (stage === 'scene' || stage === 'characters') resetOrbitCamera()
  syncUI()
  drawFrame(frame)
}

function setPlaying(next) {
  playing = next
  $('playBtn').textContent = playing ? 'Ⅱ 暂停' : '▶ 播放'
  if (playing) {
    lastTime = performance.now()
    accTime = 0
    startAudio()
  } else {
    stopAudio()
  }
}

document.querySelectorAll('#stageTabs button').forEach((btn) => {
  btn.onclick = () => setStage(btn.dataset.stage)
})

$('toggleCam').onclick = () => {
  freeCam = !freeCam
  if (freeCam) resetOrbitCamera()
  syncUI()
  drawFrame(frame)
}

$('toggleSound').onclick = () => {
  soundOn = !soundOn
  syncUI()
  if (playing) startAudio()
}

$('playBtn').onclick = () => setPlaying(!playing)
$('prevBtn').onclick = () => { setPlaying(false); frame = Math.max(0, frame - 1); syncUI(); drawFrame(frame) }
$('nextBtn').onclick = () => { setPlaying(false); frame = Math.min(timeline.durationFrames - 1, frame + 1); syncUI(); drawFrame(frame) }
$('scrubber').oninput = (e) => {
  setPlaying(false)
  frame = Number(e.target.value)
  syncUI()
  drawFrame(frame)
}

$('exportBtn').onclick = async () => {
  const ok = window.confirm('确认用户已经审阅并明确同意导出最终视频吗？\n点击「确定」将开始编码导出 1280×720 WebM。')
  if (!ok) {
    toast('已取消导出，等待用户最终确认。')
    return
  }
  setPlaying(false)
  $('exportBtn').disabled = true
  try {
    const pcm = soundOn ? getPcm() : null
    const blob = await encode(
      screen,
      timeline.fps,
      timeline.durationFrames,
      (i) => {
        drawFrame(i)
        $('exportBtn').textContent = `渲染 ${Math.round(((i + 1) / timeline.durationFrames) * 100)}%`
      },
      pcm
    )
    const link = document.createElement('a')
    link.download = `${projectTitle}-${episodeId}.webm`
    link.href = URL.createObjectURL(blob)
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    toast('导出完成！请将文件保存到本集 exports/ 目录并更新 state.json。')
  } catch (err) {
    toast(`导出失败：${err.message}`)
  } finally {
    $('exportBtn').disabled = false
    $('exportBtn').textContent = '导出 WebM'
    drawFrame(frame)
  }
}

document.addEventListener('keydown', (e) => {
  if (stage !== 'animation' && stage !== 'final') return
  if (e.code === 'Space') { e.preventDefault(); setPlaying(!playing) }
  if (e.code === 'ArrowLeft') { e.preventDefault(); $('prevBtn').click() }
  if (e.code === 'ArrowRight') { e.preventDefault(); $('nextBtn').click() }
})

function loop(now) {
  if (playing && (stage === 'animation' || stage === 'final')) {
    const dt = (now - lastTime) / 1000
    lastTime = now
    accTime += dt
    const step = 1 / timeline.fps
    if (accTime >= step) {
      const advance = Math.floor(accTime / step)
      accTime -= advance * step
      frame = (frame + advance) % timeline.durationFrames
      syncUI()
    }
  }
  drawFrame(frame)
  requestAnimationFrame(loop)
}

loadMeta().then(() => {
  syncUI()
  drawFrame(0)
  requestAnimationFrame(loop)
})
