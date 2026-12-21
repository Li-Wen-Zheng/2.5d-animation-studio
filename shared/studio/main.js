import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { createCameraTrack } from './camera.js'
import { createLightManager } from './lights.js'
import { createViewportCamera } from './viewport-cam.js'
import { createStudioController } from './studio.js'
import { encode } from '/demo/src/video.js'

// 共享布局与交互。项目数据、素材和模块仍相对于当前剧集加载。
async function load(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('读取失败 ' + url + ' (' + response.status + ')')
  return response
}

export async function startStudio(config = {}) {
  const stages = config.stages ?? ['scene','characters','animation','final']
  const hasAnimation = stages.includes('animation') || stages.includes('final')
  const episode = name => import(new URL(name, document.baseURI))
  const [layout, project, state, { buildScene }, { createActors }, episodeMotion, audio, atmosphere] = await Promise.all([
    load(new URL('./layout.html', import.meta.url)).then(r => r.text()),
    load('../../project.json').then(r => r.json()),
    load('./state.json').then(r => r.json()),
    episode('./scene.js'),
    stages.includes('characters') || hasAnimation ? episode('./actors2d.js') : {},
    hasAnimation ? episode('./motion.js') : {},
    stages.includes('final') ? episode('./audio.js') : {},
    stages.includes('final') ? episode('./atmosphere.js') : {}
  ])
  const { renderAudio, sampleRate, getMasterAudioPcm, loadMasterAudio } = audio
  const { applyAtmosphere, drawAtmosphereOverlay } = atmosphere
  const timeline = config.timeline ?? episodeMotion.timeline
  document.body.insertAdjacentHTML('afterbegin', layout)
  const WIDTH = 1280
  const HEIGHT = 720

  const STAGE_META = {
    scene: {
      badge: 'Step 3a · 3D 场景',
      hint: '拖动鼠标环绕，滚轮缩放（自由检查 3D 场景构图、灯光与材质）。'
    },
    characters: {
      badge: 'Step 3b · 2D 人物',
      hint: '自由视角检查 2D 人物造型、分类图层与站位融合度。'
    },
    animation: {
      badge: 'Step 4b · 动作与运镜',
      hint: '开启「自由视角 + 运镜线」可立体观察整条轨迹；右侧可拖拽调整速度曲线与参数。'
    },
    final: {
      badge: 'Step 5 · 音效与氛围',
      hint: '完整审阅画面氛围、音乐与音效；仅在你明确确认后才执行「导出 WebM」。'
    }
  }

  const $ = (id) => document.getElementById(id)
  const params = new URLSearchParams(location.search)
  let stage = stages.includes(params.get('stage')) ? params.get('stage') : 'scene'
  for (const button of document.querySelectorAll('#stageTabs button')) {
    button.disabled = !stages.includes(button.dataset.stage)
  }

  const screen = $('screen')
  const compositeCtx = screen.getContext('2d')

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true })
  renderer.setSize(WIDTH, HEIGHT, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.96

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, WIDTH / HEIGHT, 0.1, 100)

  const sceneBundle = buildScene(scene)
  // 生成程序化 PMREM 室内环境贴图（初始 environmentIntensity = 0，仅在 SkyLight 开启时生效）
  sceneBundle.buildEnvironment?.(renderer)
  // 初始化 UE5 分类灯光系统（场景与人物零自发光，所有光线来自此处的发光点！）
  const lightManager = createLightManager(scene)
  sceneBundle.lightManager = lightManager
  const actorsBundle = createActors?.(scene) ?? { group: new THREE.Group(), actors: [], byId: {} }
  const motion = { ...createCameraTrack(timeline, episodeMotion), ...episodeMotion }
  const { sampleMotion, drawEffects, evaluateDirectorCamera } = motion

  // 物理级高光光晕 + GPU 零开销色彩分级 ShaderPass（取代慢速 CPU ctx.filter）
  const composer = new EffectComposer(renderer)
  composer.setSize(WIDTH, HEIGHT)
  const renderPass = new RenderPass(scene, camera)
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(WIDTH, HEIGHT), 0.14, 0.34, 1.25)
  const outputPass = new OutputPass()
  const colorGradePass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uContrast: { value: 1.0 },
      uSaturation: { value: 1.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uContrast;
      uniform float uSaturation;
      varying vec2 vUv;
      void main() {
        vec4 tex = texture2D(tDiffuse, vUv);
        vec3 c = max(vec3(0.0), tex.rgb);
        // 保留暗部细节的电影感幂次对比曲线（避免旧式 (c-0.5)*k+0.5 把暗部和 GI 漫反射压成死黑！）
        float pivot = 0.18;
        vec3 sc = pow(c / max(pivot, 0.001), vec3(uContrast)) * pivot;
        c = mix(c, sc, 0.65);
        float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(luma), c, uSaturation);
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), tex.a);
      }
    `
  })
  composer.addPass(renderPass)
  const lens = episodeMotion.installLens?.(composer, camera)
  composer.addPass(bloomPass)
  composer.addPass(outputPass)
  composer.addPass(colorGradePass)

  const defPos = sceneBundle.defaultCamera?.position ?? [0, 1.8, 5.2]
  const defTarget = sceneBundle.defaultCamera?.target ?? [0, 1.0, 0]

  let frame = 0
  let playing = false
  let freeCam = false
  let soundOn = true
  let loopOn = true
  let playbackRate = 1
  let lastTime = 0
  let accTime = 0
  let audioCtx = null
  let audioSource = null
  let pcmBuffer = null
  let toastTimer = null
  const projectTitle = project.title
  const episodeId = state.episode
  const filePrefix = project.name + '-' + episodeId
  const title = '《' + projectTitle + '》 · ' + episodeId + (config.title ? ' ' + config.title : '')
  $('projectTitle').textContent = title
  document.title = title + ' - 2.5D 导演工作台'
  let studio = null
  let userDrivingCam = false
  let needsRender = true
  const markDirty = () => { needsRender = true }

  const vpCam = createViewportCamera(camera, screen, {
    onStart: (mode) => {
      const showAnim = stage === 'animation' || stage === 'final'
      if (showAnim && !freeCam) {
        if (playing) setPlaying(false)
        userDrivingCam = true
      }
      if (mode === 'look') screen.style.cursor = 'grabbing'
      else if (mode === 'pan') screen.style.cursor = 'move'
    },
    onChange: () => {
      const showAnim = stage === 'animation' || stage === 'final'
      if (showAnim && !freeCam && userDrivingCam) {
        const { pos, tgt } = vpCam.getPose()
        studio?.onDirectorCameraEdited?.(pos, tgt)
      }
      markDirty()
    },
    onEnd: () => {
      screen.style.cursor = ''
      if (userDrivingCam) {
        userDrivingCam = false
        studio?.finishDirectorCameraDrag?.()
      }
    },
    onSpeedChange: (spd) => {
      const el = $('vpFlySpd')
      if (el) el.textContent = `${spd.toFixed(1)} m/s`
      toast(`飞行速度：${spd.toFixed(1)} m/s`)
    }
  })
  vpCam.setPose(defPos, defTarget)

  function toast(msg) {
    const el = $('notice')
    if (!el) return
    el.textContent = msg
    el.classList.add('show')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800)
  }

  function getPcm() {
    if (!renderAudio) return null
    const master = getMasterAudioPcm?.()
    if (master) {
      pcmBuffer = master
      return pcmBuffer
    }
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
    audioSource.loop = loopOn
    audioSource.playbackRate.value = playbackRate
    audioSource.connect(audioCtx.destination)
    audioSource.start(0, frame / timeline.fps)
  }

  function resetOrbitCamera() {
    camera.fov = 40
    camera.updateProjectionMatrix()
    const review = stage === 'characters' && actorsBundle.reviewCamera
    vpCam.setPose(review?.position ?? defPos, review?.target ?? defTarget)
  }

  function setOrbitPose(pos, tgt) {
    camera.fov = 40
    camera.updateProjectionMatrix()
    vpCam.setPose(pos, tgt)
  }

  function getOrbitPose() {
    return vpCam.getPose()
  }

  function syncUI() {
    const meta = STAGE_META[stage]
    $('stageBadge').textContent = meta.badge
    $('stageHint').textContent = meta.hint
    document.querySelectorAll('#stageTabs button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.stage === stage)
    })

    const showAnim = stage === 'animation' || stage === 'final'
    if (reviewHost) reviewHost.hidden = stage !== 'characters'
    $('toggleCam').hidden = !showAnim
    $('toggleCam').classList.toggle('active', freeCam)
    $('toggleCam').textContent = freeCam ? '切回导演镜头' : '自由视角'
    $('toggleSound').hidden = stage !== 'final'
    $('toggleSound').textContent = `声音：${soundOn ? '开' : '关'}`
    $('exportBtn').hidden = stage !== 'final'
    $('hudHint').textContent = freeCam
      ? 'UE5 操作：右键环视 · 右键+WASD/QE 飞行（滚轮调速）· 中键平移 · 左键环绕'
      : 'UE5 操作：右键环视 · 右键+WASD/QE 飞行移镜 · 中键平移 · 滚轮推拉'

    vpCam.setEnabled(true)
    applyAtmosphere?.(scene, renderer, sceneBundle, stage === 'final')
    // 保持自定义光照/后期设置（由右侧 UE5 灯光面板接管）
    studio?.applyLighting?.()
    studio?.onStageChanged?.(stage)
    markDirty()
  }

  function drawFrame(targetFrame = frame, { isExporting = false } = {}) {
    const showAnim = stage === 'animation' || stage === 'final'
    const shots = studio?.getShots?.() ?? null
    const overrideDirector = !isExporting && !freeCam && (userDrivingCam || Boolean(studio?.isDirectorDirty?.()))
    if (showAnim) {
      const pose = sampleMotion(targetFrame, actorsBundle, camera, {
        useDirectorCamera: (!freeCam && !overrideDirector) || isExporting,
        sceneBundle,
        stage,
        lens,
        options: studio?.getDrawOptions?.(),
        studioShots: shots
      })
      if (!freeCam && !overrideDirector && !isExporting) {
        if (pose?.target) {
          // 保留本集的弧形运镜、横滚与冲击位移，只同步自由视角控制器。
          vpCam.target.fromArray(pose.target)
          vpCam.syncAnglesFromCamera()
        } else if (shots?.length) {
          const ev = evaluateDirectorCamera(targetFrame, shots)
          vpCam.setPose(ev.pos, ev.target)
        }
      }
    } else {
      episodeMotion.resetStage?.(actorsBundle, sceneBundle, lens)
      if (stage === 'characters') {
        actorsBundle.actors.forEach((a) => {
          a.setPosition(...a.spec.position)
          a.setPose(a.reviewPose ?? {})
        })
      }
    }
    if (stage !== 'scene') {
      actorsBundle.updateTurnaround?.(camera)
      if (showAnim) episodeMotion.poseHands?.(targetFrame, actorsBundle, camera, sceneBundle)
    }

    studio?.onFrameUpdate(targetFrame, { isExporting })

    // 尘埃粒子随场景总光能显隐（全灭黑灯时归零，保留图层开关控制）
    if (sceneBundle.refs?.dustPoints?.material) {
      const e = lightManager.getTotalEnergy()
      const op = Math.min(0.22, e * 0.015)
      sceneBundle.refs.dustPoints.material.opacity = op < 0.004 ? 0 : op
    }

    // GPU 色彩分级 & 按需启用 Bloom（彻底告别慢速 CPU ctx.filter！）
    const grade = studio?.getPostGrade?.()
    colorGradePass.uniforms.uContrast.value = grade?.contrast ?? 1.0
    colorGradePass.uniforms.uSaturation.value = grade?.saturation ?? 1.0
    bloomPass.enabled = (bloomPass.strength ?? 0) > 0.005

    if (stage === 'final') atmosphere.lightFrame?.(targetFrame, sceneBundle)
    renderer.shadowMap.needsUpdate = true
    composer.render()
    compositeCtx.drawImage(renderer.domElement, 0, 0, WIDTH, HEIGHT)

    if (showAnim) {
      drawEffects(compositeCtx, targetFrame, WIDTH, HEIGHT, {
        ...studio?.getDrawOptions?.(), freeCam: freeCam && !isExporting
      })
    }
    if (stage === 'final') {
      drawAtmosphereOverlay(compositeCtx, WIDTH, HEIGHT, targetFrame)
    }
    needsRender = false
  }

  function setStage(nextStage) {
    if (!stages.includes(nextStage)) return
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
      studio?.clearDirectorDirty?.()
      lastTime = performance.now()
      accTime = 0
      startAudio()
    } else {
      stopAudio()
    }
  }

  function setFrame(f) {
    frame = Math.max(0, Math.min(timeline.durationFrames - 1, Math.round(f)))
    studio?.clearDirectorDirty?.()
    drawFrame(frame)
  }

  function setFreeCam(next) {
    freeCam = Boolean(next)
    studio?.clearDirectorDirty?.()
    if (freeCam) {
      // Smoothly keep current director pose when entering free cam instead of snapping far away!
      const { pos, tgt } = getOrbitPose()
      setOrbitPose(pos, tgt)
    }
    syncUI()
    drawFrame(frame)
  }

  // Wire top / transport buttons
  document.querySelectorAll('#stageTabs button').forEach((btn) => {
    btn.onclick = () => setStage(btn.dataset.stage)
  })
  $('toggleCam').onclick = () => setFreeCam(!freeCam)
  $('toggleSound').onclick = () => {
    soundOn = !soundOn
    syncUI()
    if (playing) startAudio()
  }
  $('loopBtn').onclick = (e) => {
    loopOn = !loopOn
    e.currentTarget.classList.toggle('active', loopOn)
    if (playing) startAudio()
  }
  $('speedSelect').onchange = (e) => {
    playbackRate = Number(e.target.value) || 1
    if (playing) startAudio()
  }
  $('playBtn').onclick = () => setPlaying(!playing)
  $('prevBtn').onclick = () => { setPlaying(false); setFrame(frame - 1) }
  $('nextBtn').onclick = () => { setPlaying(false); setFrame(frame + 1) }

  $('exportBtn').onclick = async () => {
    const ok = window.confirm('确认用户已经审阅并明确同意导出最终视频吗？\n点击「确定」将开始编码导出 1280×720 WebM（自动隐藏运镜线/网格/参考框）。')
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
          drawFrame(i, { isExporting: true })
          $('exportBtn').textContent = `渲染 ${Math.round(((i + 1) / timeline.durationFrames) * 100)}%`
        },
        pcm
      )
      const link = document.createElement('a')
      link.download = `${projectTitle}-${episodeId}.webm`
      link.href = URL.createObjectURL(blob)
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      toast('导出完成！请保存到本集 exports/ 目录并更新 state.json。')
    } catch (err) {
      toast(`导出失败：${err.message}`)
    } finally {
      $('exportBtn').disabled = false
      $('exportBtn').textContent = '导出 WebM'
      drawFrame(frame)
    }
  }

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    if (stage !== 'animation' && stage !== 'final') return
    if (e.code === 'Space') { e.preventDefault(); setPlaying(!playing) }
    if (e.code === 'ArrowLeft') { e.preventDefault(); $('prevBtn').click() }
    if (e.code === 'ArrowRight') { e.preventDefault(); $('nextBtn').click() }
  })

  let prevLoopNow = performance.now()
  function loop(now) {
    const loopDt = Math.min(0.05, (now - prevLoopNow) / 1000)
    prevLoopNow = now

    // UE5 丝滑惯性飞行更新（仅在有移动、播放中或状态变脏时才触发 WebGL 渲染，静止时零 GPU 占用！）
    const camMoved = vpCam.update(loopDt)
    if (camMoved) needsRender = true

    if (playing && (stage === 'animation' || stage === 'final')) {
      const dt = (now - lastTime) / 1000
      lastTime = now
      accTime += dt * playbackRate
      const step = 1 / timeline.fps
      if (accTime >= step) {
        const advance = Math.floor(accTime / step)
        accTime -= advance * step
        if (loopOn) {
          frame = (frame + advance) % timeline.durationFrames
        } else {
          const next = frame + advance
          if (next >= timeline.durationFrames - 1) {
            frame = timeline.durationFrames - 1
            setPlaying(false)
          } else {
            frame = next
          }
        }
        needsRender = true
      }
    }
    if (needsRender) {
      drawFrame(frame)
    }
    requestAnimationFrame(loop)
  }

  studio = createStudioController({
    config, motion, timeline, filePrefix, hasAnimation,
    storageKey: config.storageKey ?? 'studio:v4:' + JSON.stringify([project.name, episodeId]),
    scene,
    renderer,
    bloomPass,
    sceneBundle,
    lightManager,
    actorsBundle,
    getState: () => ({ stage, frame, freeCam, playing }),
    setFrame,
    setPlaying,
    setFreeCam,
    setOrbitPose,
    getOrbitPose,
    requestRedraw: () => { markDirty() },
    toast,
    getPcm
  })

  let reviewHost = null
  if (actorsBundle.mountReview) {
    reviewHost = document.createElement('section')
    reviewHost.className = 'sec'
    $('sidebarPanel').querySelector('.panel-body').prepend(reviewHost)
    actorsBundle.mountReview({ host: reviewHost, setOrbitPose, requestRedraw: markDirty })
    if (stage === 'characters') resetOrbitCamera()
  }
  syncUI()
  drawFrame(0)
  requestAnimationFrame(loop)
  loadMasterAudio?.().then(loaded => {
    if (loaded) {
      pcmBuffer = loaded
      if (playing) startAudio()
      studio?.refreshAudioWave?.()
      toast('已加载本集混音主轨')
    }
  })

  // 供自动化/命令行高质量逐帧导出脚本调用（自动隐藏辅助线框与灯光图标）
  if (stages.includes('final')) window.__exportFrame = (f) => {
    drawFrame(f, { isExporting: true })
  }

}
