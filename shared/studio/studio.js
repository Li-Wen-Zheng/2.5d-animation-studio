import * as THREE from 'three'
import { EASING_PRESETS, evaluateEasing } from './camera.js'

import {
  UE5_LIGHT_TYPES,
  getDefaultLightActors as defaultRig,
  LIGHT_RIG_PRESETS
} from './lights.js'

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const r2 = (n) => Math.round(Number(n) * 100) / 100
const OVERLAY_DEFS = [
  { key: 'lightGizmos', label: 'UE5 发光点图标', color: '#d4d4d8' },
  { key: 'cameraPath', label: '运镜轨迹线 (3D)', color: '#a1a1aa' },
  { key: 'frustum', label: '机位视锥与视线', color: '#8f8f99' },
  { key: 'grid', label: '空间网格与坐标轴', color: '#63636c' },
  { key: 'safeGuides', label: '三分法构图安全框', color: '#787882' }
]

const SCENE_LAYER_DEFS = [
  { key: 'dust', label: '辐射浮尘粒子', color: '#a8d6b0' },
  { key: 'outside', label: '门外废土远景', color: '#b9e08a' },
  { key: 'vfx', label: '2D 特效 (红闪/火花/卡)', color: '#ff7d66' },
  { key: 'subtitles', label: '内心独白字幕', color: '#9d8cff' },
  { key: 'letterbox', label: '影院上下黑边', color: '#475569' },
  { key: 'vignette', label: '影院暗角 Vignette', color: '#334155' }
]

const EYE_ON_SVG = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8Z"/><circle cx="8" cy="8" r="2.1" fill="currentColor" stroke="none"/></svg>`
const EYE_OFF_SVG = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 2l12 12"/><path d="M1.5 8s2.4-4.5 6.5-4.5c1.3 0 2.5.4 3.5 1.1M14.5 8s-2.4 4.5-6.5 4.5c-1.3 0-2.5-.4-3.5-1.1"/></svg>`

const DEFAULT_POST = {
  exposure: 1.02,
  gi: 1.0,
  contrast: 1.06,
  saturation: 1.04,
  bloom: 0.14,
  bloomTh: 1.25,
  fog: 0.028,
  fogCol: '#07090b'
}

const clone = (v) => JSON.parse(JSON.stringify(v))

export function createStudioController(ctx) {
  const {
    scene,
    renderer,
    bloomPass,
    sceneBundle,
    lightManager,
    actorsBundle,
    getState,
    setFrame,
    setPlaying,
    setFreeCam,
    setOrbitPose,
    getOrbitPose,
    requestRedraw,
    toast,
    getPcm
  } = ctx

  const fmtTc = (frame) => {
    const sec = frame / timeline.fps
    const m = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    const cs = Math.floor((sec % 1) * 100)
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
  }


  const { config, timeline, motion, storageKey: STORAGE_KEY, filePrefix } = ctx
  const { evaluateDirectorCamera, sampleCameraCurve, getDefaultStudioData, setActiveShots } = motion
  const getDefaultLightActors = () => clone(sceneBundle.lightSpecs ?? defaultRig())
  const ACTOR_CATEGORY_MAP = config.cast?.categories ?? {}
  const ACTOR_GROUPS = config.cast?.groups ?? actorsBundle.actors.map(a => ({
    key: a.id, label: a.name ?? a.id, color: '#9ab0c4'
  }))
  const tracks = config.tracks ?? [{ key: 'segments', label: '剧情分段', color: '#9ab0c4' }]
  const DEFAULT_ACTION_BEATS = motion.DEFAULT_ACTION_BEATS ??
    (timeline.segments ?? []).map(s => ({ ...s, track: 'segments', color: '#9ab0c4' }))
  const $ = (id) => document.getElementById(id)

  // --- Load or init editable data ---
  let data = getDefaultStudioData()
  data.lights = getDefaultLightActors()
  data.post = clone(DEFAULT_POST)
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed.shots) && parsed.shots.length) data.shots = parsed.shots
      if (Array.isArray(parsed.subtitles) && (parsed.shots?.length || parsed.subtitles.length)) data.subtitles = parsed.subtitles
      if (Array.isArray(parsed.fxEvents) && parsed.fxEvents.length) data.fxEvents = parsed.fxEvents
      if (Array.isArray(parsed.lights)) data.lights = parsed.lights
      if (parsed.post && typeof parsed.post === 'object') data.post = { ...clone(DEFAULT_POST), ...parsed.post }
    }
  } catch {}
  setActiveShots(data.shots)

  const layers = {
    lightGizmos: config.lightGizmos ?? true,
    cameraPath: config.cameraPath ?? true,
    frustum: true,
    grid: false,
    safeGuides: false,
    dust: true,
    outside: true,
    vfx: true,
    subtitles: true,
    letterbox: true,
    vignette: true,
    actors: Object.fromEntries(ACTOR_GROUPS.map((g) => [g.key, true]))
  }

  let selectedLightId = data.lights[0]?.id ?? null

  const trackVisible = {
    shots: true,
    keyframes: true,
    ...Object.fromEntries(tracks.map(t => [t.key, true])),
    fx: true,
    subtitles: true,
    audio: true
  }

  let selectedShotId = data.shots[0]?.id ?? null
  let selectedSubId = data.subtitles[0]?.id ?? null
  let timelineZoom = 1
  let undoStack = []
  let curveSamples = []
  let maxSpeedVal = 1
  let cachedWave = null
  let uiDirty = true
  let lastUiFrame = -1
  let lastUiFreeCam = null
  let autoSyncCam = false
  let camDirty = false
  const markUiDirty = () => { uiDirty = true }

  function pushUndo() {
    undoStack.push(clone(data))
    if (undoStack.length > 30) undoStack.shift()
    updateUndoBtn()
  }

  function updateUndoBtn() {
    const btn = $('undoBtn')
    if (btn) btn.disabled = undoStack.length === 0
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {}
    setActiveShots(data.shots)
    rebuildCurveCache()
    rebuild3DOverlayPath()
    markUiDirty()
  }

  function sortShots() {
    data.shots.sort((a, b) => a.start - b.start)
  }

  // ==================== 3D Overlays (Camera Path, Frustum, LookAt, Grid) ====================
  const overlayGroup = new THREE.Group()
  overlayGroup.name = 'studioOverlayGroup'
  scene.add(overlayGroup)

  const pathGroup = new THREE.Group()
  const frustumGroup = new THREE.Group()
  const gridHelper = new THREE.GridHelper(28, 28, '#3b82f6', '#263042')
  gridHelper.position.y = 0.015
  gridHelper.material.transparent = true
  gridHelper.material.opacity = 0.45
  const axesHelper = new THREE.AxesHelper(1.8)
  axesHelper.position.set(0, 0.03, 0)
  const gridGroup = new THREE.Group()
  gridGroup.add(gridHelper, axesHelper)

  overlayGroup.add(pathGroup, frustumGroup, gridGroup)

  // Live camera frustum gizmo + lookAt ray
  const frustumMat = new THREE.LineBasicMaterial({ color: '#f5a65b', depthTest: true })
  const frustumGeo = new THREE.BufferGeometry()
  const frustumLines = new THREE.LineSegments(frustumGeo, frustumMat)

  const lookLineGeo = new THREE.BufferGeometry()
  const lookLineMat = new THREE.LineDashedMaterial({ color: '#5ee0d4', dashSize: 0.25, gapSize: 0.14 })
  const lookLine = new THREE.Line(lookLineGeo, lookLineMat)

  const camBodyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 8),
    new THREE.MeshBasicMaterial({ color: '#ff9a52' })
  )
  const tgtMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    new THREE.MeshBasicMaterial({ color: '#5ee0d4', wireframe: true })
  )
  frustumGroup.add(frustumLines, lookLine, camBodyMesh, tgtMarker)

  function clearGroup(grp) {
    while (grp.children.length) {
      const ch = grp.children.pop()
      if (ch.geometry) ch.geometry.dispose()
      if (ch.material) {
        if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose())
        else ch.material.dispose()
      }
    }
  }

  function rebuild3DOverlayPath() {
    clearGroup(pathGroup)
    const shots = [...data.shots].sort((a, b) => a.start - b.start)
    let prevEnd = null
    const markerGeo = new THREE.OctahedronGeometry(0.095, 0)
    const selMarkerGeo = new THREE.OctahedronGeometry(0.145, 0)

    shots.forEach((shot) => {
      const isSel = shot.id === selectedShotId
      const col = new THREE.Color(isSel ? '#ffffff' : shot.color || '#5ee0d4')
      const pts = []
      const steps = 20
      for (let i = 0; i <= steps; i++) {
        const u = i / steps
        const s = evaluateEasing(u, shot.easing, shot.bezier)
        pts.push(new THREE.Vector3(
          shot.posA[0] + (shot.posB[0] - shot.posA[0]) * s,
          shot.posA[1] + (shot.posB[1] - shot.posA[1]) * s,
          shot.posA[2] + (shot.posB[2] - shot.posA[2]) * s
        ))
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts)
      const lineMat = new THREE.LineBasicMaterial({
        color: isSel ? '#ffe680' : col,
        transparent: true,
        opacity: isSel ? 1.0 : 0.78
      })
      pathGroup.add(new THREE.Line(lineGeo, lineMat))

      // Subtle dashed target trajectory for selected shot
      if (isSel) {
        const tPts = [
          new THREE.Vector3(...shot.tgtA),
          new THREE.Vector3(...shot.tgtB)
        ]
        const tg = new THREE.BufferGeometry().setFromPoints(tPts)
        const tm = new THREE.LineDashedMaterial({ color: '#5ee0d4', dashSize: 0.2, gapSize: 0.14, transparent: true, opacity: 0.8 })
        const tl = new THREE.Line(tg, tm)
        tl.computeLineDistances()
        pathGroup.add(tl)
      }

      // Cut jump connector between previous shot end and this shot start
      if (prevEnd && prevEnd.distanceTo(pts[0]) > 0.08) {
        const jg = new THREE.BufferGeometry().setFromPoints([prevEnd, pts[0]])
        const jm = new THREE.LineDashedMaterial({ color: '#64748b', dashSize: 0.18, gapSize: 0.22, transparent: true, opacity: 0.45 })
        const jl = new THREE.Line(jg, jm)
        jl.computeLineDistances()
        pathGroup.add(jl)
      }

      // Start & end diamond keyframe markers
      const mkA = new THREE.Mesh(
        isSel ? selMarkerGeo.clone() : markerGeo.clone(),
        new THREE.MeshBasicMaterial({ color: isSel ? '#ffe680' : shot.color || '#5ee0d4' })
      )
      mkA.position.copy(pts[0])
      const mkB = new THREE.Mesh(
        isSel ? selMarkerGeo.clone() : markerGeo.clone(),
        new THREE.MeshBasicMaterial({ color: isSel ? '#ff9a52' : shot.color || '#5ee0d4', wireframe: true })
      )
      mkB.position.copy(pts[pts.length - 1])
      pathGroup.add(mkA, mkB)

      prevEnd = pts[pts.length - 1]
    })
    markerGeo.dispose()
    selMarkerGeo.dispose()
  }

  function updateFrustumGizmo(frame) {
    const ev = evaluateDirectorCamera(frame, data.shots)
    const p = new THREE.Vector3(...ev.pos)
    const t = new THREE.Vector3(...ev.target)
    camBodyMesh.position.copy(p)
    tgtMarker.position.copy(t)

    const fwd = new THREE.Vector3().subVectors(t, p).normalize()
    if (fwd.lengthSq() < 0.0001) fwd.set(0, 0, -1)
    const worldUp = new THREE.Vector3(0, 1, 0)
    const right = new THREE.Vector3().crossVectors(fwd, worldUp).normalize()
    if (right.lengthSq() < 0.0001) right.set(1, 0, 0)
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize()

    const d = 0.72
    const halfH = Math.tan(THREE.MathUtils.degToRad((ev.fov || 40) * 0.5)) * d
    const halfW = halfH * (16 / 9)
    const c = p.clone().addScaledVector(fwd, d)
    const tl = c.clone().addScaledVector(up, halfH).addScaledVector(right, -halfW)
    const tr = c.clone().addScaledVector(up, halfH).addScaledVector(right, halfW)
    const br = c.clone().addScaledVector(up, -halfH).addScaledVector(right, halfW)
    const bl = c.clone().addScaledVector(up, -halfH).addScaledVector(right, -halfW)
    const apex = c.clone().addScaledVector(up, halfH * 1.28)

    const verts = [
      p, tl, p, tr, p, br, p, bl,
      tl, tr, tr, br, br, bl, bl, tl,
      tl, apex, tr, apex
    ].flatMap((v) => [v.x, v.y, v.z])
    frustumGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))

    lookLineGeo.setFromPoints([p, t])
    lookLine.computeLineDistances()
  }

  function applyVisibilityLayers(isExporting = false) {
    const { stage, freeCam } = getState()
    const showAnim = stage === 'animation' || stage === 'final'

    if (isExporting) {
      overlayGroup.visible = false
      lightManager?.setGizmosVisible(false)
    } else {
      overlayGroup.visible = true
      pathGroup.visible = layers.cameraPath && (showAnim || freeCam)
      frustumGroup.visible = layers.frustum && showAnim && freeCam
      gridGroup.visible = layers.grid
      lightManager?.setGizmosVisible(layers.lightGizmos)
    }

    // Scene sub-layers
    if (sceneBundle?.refs?.dustPoints) sceneBundle.refs.dustPoints.visible = layers.dust
    if (sceneBundle?.refs?.outsideGroup) sceneBundle.refs.outsideGroup.visible = layers.outside

    // Actor category layers
    if (stage === 'scene') {
      actorsBundle.group.visible = false
    } else {
      actorsBundle.group.visible = true
      actorsBundle.actors.forEach((a) => {
        const cat = ACTOR_CATEGORY_MAP[a.id] ?? a.id
        const vis = layers.actors[cat] !== false
        a.mesh.visible = vis
        if (a.shadow) a.shadow.visible = vis
      })
    }
  }

  // ==================== Safe Frame / Rule-of-Thirds Guides ====================
  function drawGuidesOverlay(isExporting = false) {
    const c = $('guidesCanvas')
    if (!c) return
    const g = c.getContext('2d')
    g.clearRect(0, 0, c.width, c.height)
    if (isExporting || !layers.safeGuides) return
    const w = c.width
    const h = c.height
    g.save()
    // Rule of thirds
    g.strokeStyle = 'rgba(94, 224, 212, 0.28)'
    g.lineWidth = 1.5
    g.setLineDash([6, 6])
    for (const r of [1 / 3, 2 / 3]) {
      g.beginPath(); g.moveTo(w * r, 0); g.lineTo(w * r, h); g.stroke()
      g.beginPath(); g.moveTo(0, h * r); g.lineTo(w, h * r); g.stroke()
    }
    // Action safe (90%)
    g.setLineDash([])
    g.strokeStyle = 'rgba(245, 166, 91, 0.28)'
    g.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9)
    // Title safe (80%)
    g.strokeStyle = 'rgba(255, 255, 255, 0.18)'
    g.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8)
    // Center crosshair
    g.strokeStyle = 'rgba(94, 224, 212, 0.6)'
    g.beginPath()
    g.moveTo(w / 2 - 14, h / 2); g.lineTo(w / 2 + 14, h / 2)
    g.moveTo(w / 2, h / 2 - 14); g.lineTo(w / 2, h / 2 + 14)
    g.stroke()
    g.restore()
  }

  // ==================== Curve Cache & Speed Graph ====================
  function rebuildCurveCache() {
    curveSamples = sampleCameraCurve(data.shots, 2)
    let m = 0.5
    for (const s of curveSamples) {
      if (s.posSpeed > m) m = s.posSpeed
      if (s.tgtSpeed > m) m = s.tgtSpeed
    }
    maxSpeedVal = Math.ceil(m * 1.15 * 2) / 2
    const el = $('maxSpeedLabel')
    if (el) el.textContent = `MAX ${maxSpeedVal.toFixed(1)} m/s`
  }

  let speedHoverFrame = null
  function drawSpeedGraph(currentFrame) {
    const c = $('speedGraph')
    if (!c) return
    const g = c.getContext('2d')
    const w = c.width
    const h = c.height
    const padL = 26, padR = 6, padT = 8, padB = 18
    const pw = w - padL - padR
    const ph = h - padT - padB

    g.clearRect(0, 0, w, h)
    g.fillStyle = '#0b0b0c'
    g.fillRect(0, 0, w, h)

    // Grid lines
    g.strokeStyle = '#1f1f24'
    g.lineWidth = 1
    g.font = '9px monospace'
    g.fillStyle = '#686870'
    g.textAlign = 'right'
    g.textBaseline = 'middle'
    for (let i = 0; i <= 3; i++) {
      const y = padT + (ph * i) / 3
      g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke()
      const val = maxSpeedVal * (1 - i / 3)
      g.fillText(val.toFixed(1), padL - 3, y)
    }

    // Highlight selected shot range
    const total = timeline.durationFrames - 1
    const selShot = data.shots.find((s) => s.id === selectedShotId)
    if (selShot) {
      const sx1 = padL + (selShot.start / total) * pw
      const sx2 = padL + (selShot.end / total) * pw
      g.fillStyle = 'rgba(228, 228, 231, 0.08)'
      g.fillRect(sx1, padT, Math.max(2, sx2 - sx1), ph)
    }

    // Shot boundary lines
    g.strokeStyle = 'rgba(130, 130, 140, 0.25)'
    g.setLineDash([2, 3])
    data.shots.forEach((s) => {
      const x = padL + (s.start / total) * pw
      g.beginPath(); g.moveTo(x, padT); g.lineTo(x, padT + ph); g.stroke()
    })
    g.setLineDash([])

    // Plot target speed (muted grey)
    const plotSeries = (key, color, fillAlpha = 0) => {
      g.beginPath()
      let started = false
      let lastX = padL
      for (const s of curveSamples) {
        const x = padL + (s.frame / total) * pw
        const y = padT + ph - clamp(s[key] / maxSpeedVal, 0, 1) * ph
        if (!started || s.cut) {
          g.moveTo(x, y)
          started = true
        } else {
          g.lineTo(x, y)
        }
        lastX = x
      }
      g.strokeStyle = color
      g.lineWidth = 1.6
      g.stroke()
      if (fillAlpha > 0) {
        g.beginPath()
        started = false
        for (const s of curveSamples) {
          const x = padL + (s.frame / total) * pw
          const y = padT + ph - clamp(s[key] / maxSpeedVal, 0, 1) * ph
          if (!started) { g.moveTo(x, padT + ph); g.lineTo(x, y); started = true }
          else if (s.cut) { g.lineTo(lastX, padT + ph); g.moveTo(x, padT + ph); g.lineTo(x, y) }
          else g.lineTo(x, y)
          lastX = x
        }
        g.lineTo(lastX, padT + ph)
        g.closePath()
        g.fillStyle = `rgba(212, 212, 216, ${fillAlpha})`
        g.fill()
      }
    }
    plotSeries('tgtSpeed', '#71717a', 0)
    plotSeries('posSpeed', '#d4d4d8', 0.1)

    // X-axis frame ticks
    g.fillStyle = '#585860'
    g.textAlign = 'center'
    g.textBaseline = 'top'
    for (let f = 0; f <= total; f += 288) {
      const x = padL + (f / total) * pw
      g.fillText(`F${f}`, x, padT + ph + 3)
    }

    // Hover crosshair
    if (speedHoverFrame !== null) {
      const hx = padL + (speedHoverFrame / total) * pw
      g.strokeStyle = 'rgba(255,255,255,0.28)'
      g.beginPath(); g.moveTo(hx, padT); g.lineTo(hx, padT + ph); g.stroke()
    }

    // Current frame playhead
    const px = padL + (currentFrame / total) * pw
    g.strokeStyle = '#d94e4a'
    g.lineWidth = 1.5
    g.beginPath(); g.moveTo(px, padT); g.lineTo(px, padT + ph); g.stroke()
  }

  // ==================== Interactive Bezier Easing Editor ====================
  function getShotBezier(shot) {
    if (!shot) return [0.42, 0, 0.58, 1]
    if (shot.easing === 'custom' && Array.isArray(shot.bezier) && shot.bezier.length === 4) {
      return shot.bezier
    }
    return [...(EASING_PRESETS[shot.easing]?.bezier ?? [0.42, 0, 0.58, 1])]
  }

  function drawBezierGraph(currentFrame) {
    const c = $('bezierGraph')
    if (!c) return
    const g = c.getContext('2d')
    const w = c.width
    const h = c.height
    const pad = 20
    const pw = w - pad * 2
    const ph = h - pad * 2

    const toX = (u) => pad + u * pw
    const toY = (v) => pad + (1 - v) * ph

    g.clearRect(0, 0, w, h)
    g.fillStyle = '#0b0b0c'
    g.fillRect(0, 0, w, h)

    // Grid
    g.strokeStyle = '#1f1f24'
    g.lineWidth = 1
    for (let i = 0; i <= 4; i++) {
      const u = i / 4
      g.beginPath(); g.moveTo(toX(u), pad); g.lineTo(toX(u), pad + ph); g.stroke()
      g.beginPath(); g.moveTo(pad, toY(u)); g.lineTo(pad + pw, toY(u)); g.stroke()
    }

    // Linear guide diagonal
    g.strokeStyle = 'rgba(130, 130, 140, 0.25)'
    g.setLineDash([4, 4])
    g.beginPath(); g.moveTo(toX(0), toY(0)); g.lineTo(toX(1), toY(1)); g.stroke()
    g.setLineDash([])

    const shot = data.shots.find((s) => s.id === selectedShotId)
    if (!shot) return
    const [bx1, by1, bx2, by2] = getShotBezier(shot)

    // Derivative velocity silhouette
    const derivs = []
    const N = 60
    let maxD = 0.001
    for (let i = 0; i < N; i++) {
      const u0 = i / N
      const u1 = (i + 1) / N
      const v0 = evaluateEasing(u0, shot.easing, [bx1, by1, bx2, by2])
      const v1 = evaluateEasing(u1, shot.easing, [bx1, by1, bx2, by2])
      const d = Math.max(0, (v1 - v0) / (u1 - u0))
      derivs.push(d)
      if (d > maxD) maxD = d
    }
    g.beginPath()
    g.moveTo(toX(0), toY(0))
    derivs.forEach((d, i) => {
      g.lineTo(toX((i + 0.5) / N), toY(clamp(d / Math.max(2.2, maxD), 0, 0.96)))
    })
    g.lineTo(toX(1), toY(0))
    g.closePath()
    g.fillStyle = 'rgba(212, 212, 216, 0.09)'
    g.fill()

    // Progress curve s(u)
    g.beginPath()
    for (let i = 0; i <= N; i++) {
      const u = i / N
      const v = evaluateEasing(u, shot.easing, [bx1, by1, bx2, by2])
      if (i === 0) g.moveTo(toX(u), toY(v))
      else g.lineTo(toX(u), toY(v))
    }
    g.strokeStyle = '#e4e4e7'
    g.lineWidth = 2.0
    g.stroke()

    // Bezier handle tangent lines
    g.strokeStyle = 'rgba(180, 180, 190, 0.5)'
    g.lineWidth = 1.2
    g.beginPath(); g.moveTo(toX(0), toY(0)); g.lineTo(toX(bx1), toY(by1)); g.stroke()
    g.strokeStyle = 'rgba(140, 140, 150, 0.5)'
    g.beginPath(); g.moveTo(toX(1), toY(1)); g.lineTo(toX(bx2), toY(by2)); g.stroke()

    // Draggable control points
    const drawHandle = (x, y, col) => {
      g.beginPath()
      g.arc(x, y, 5.5, 0, Math.PI * 2)
      g.fillStyle = col
      g.fill()
      g.lineWidth = 1.5
      g.strokeStyle = '#0b0b0c'
      g.stroke()
    }
    drawHandle(toX(bx1), toY(by1), '#e4e4e7')
    drawHandle(toX(bx2), toY(by2), '#a1a1aa')

    // Current frame progress dot if inside this shot
    if (currentFrame >= shot.start && currentFrame <= shot.end) {
      const u = (currentFrame - shot.start) / Math.max(1, shot.end - shot.start)
      const v = evaluateEasing(u, shot.easing, [bx1, by1, bx2, by2])
      g.strokeStyle = 'rgba(217, 78, 74, 0.5)'
      g.beginPath(); g.moveTo(toX(u), pad); g.lineTo(toX(u), pad + ph); g.stroke()
      g.beginPath()
      g.arc(toX(u), toY(v), 4, 0, Math.PI * 2)
      g.fillStyle = '#d94e4a'
      g.fill()
      g.strokeStyle = '#fff'
      g.lineWidth = 1.2
      g.stroke()
    }

    // Labels
    g.fillStyle = '#686870'
    g.font = '9px monospace'
    g.textAlign = 'left'
    g.fillText('s(u) 进度 · 底影=瞬时速度', pad, 10)
    $('bezierReadout').textContent = `[${r2(bx1)}, ${r2(by1)}, ${r2(bx2)}, ${r2(by2)}]`
  }

  // ==================== Build Static UI Panels ====================
  function renderLayerList(containerId, items, stateObj, onToggle) {
    const host = $(containerId)
    if (!host) return
    host.innerHTML = ''
    items.forEach((it) => {
      const on = stateObj[it.key] !== false
      const row = document.createElement('div')
      row.className = `layer-row${on ? '' : ' off'}`
      const countHtml = it.count != null ? `<span class="layer-count">${it.count}</span>` : ''
      row.innerHTML = `<span class="layer-dot" style="background:${it.color}"></span><span class="layer-name">${it.label}</span>${countHtml}<button class="eye-btn" title="显示/隐藏">${on ? EYE_ON_SVG : EYE_OFF_SVG}</button>`
      row.onclick = () => {
        onToggle(it.key, !stateObj[it.key])
        renderAllLayerPanels()
        syncOverlayToggles()
        applyVisibilityLayers(false)
        drawGuidesOverlay(false)
        requestRedraw()
      }
      host.appendChild(row)
    })
  }

  function renderAllLayerPanels() {
    renderLayerList('overlayLayers', OVERLAY_DEFS, layers, (k, v) => { layers[k] = v })
    const counts = {}
    actorsBundle.actors.forEach((a) => {
      const cat = ACTOR_CATEGORY_MAP[a.id] ?? a.id
      counts[cat] = (counts[cat] ?? 0) + 1
    })
    renderLayerList(
      'actorLayers',
      ACTOR_GROUPS.map((g) => ({ ...g, count: counts[g.key] ?? 0 })),
      layers.actors,
      (k, v) => { layers.actors[k] = v }
    )
    if (!actorsBundle.actors.length) $('actorLayers').textContent = '待制作'
    const visibleLayers = SCENE_LAYER_DEFS.filter(({key}) => {
      if (key === 'outside') return sceneBundle.refs?.outsideGroup
      if (key === 'dust') return sceneBundle.refs?.dustPoints
      return ctx.hasAnimation
    })
    renderLayerList('sceneLayers', visibleLayers, layers, (k, v) => { layers[k] = v })
  }

  function renderFxToggleList() {
    const host = $('fxToggleList')
    if (!host) return
    host.innerHTML = ''
    data.fxEvents.forEach((fx) => {
      const on = fx.enabled !== false
      const row = document.createElement('div')
      row.className = `layer-row${on ? '' : ' off'}`
      row.innerHTML = `<span class="layer-dot" style="background:${fx.color}"></span><span class="layer-name">${fx.label}</span><span class="layer-count">F${fx.start}-${fx.end}</span><button class="eye-btn">${on ? EYE_ON_SVG : EYE_OFF_SVG}</button>`
      row.onclick = () => {
        pushUndo()
        fx.enabled = !on
        persist()
        renderFxToggleList()
        renderTimeline()
        requestRedraw()
      }
      host.appendChild(row)
    })
  }

  function syncOverlayToggles() {
    $('toggleLightGizmoBtn')?.classList.toggle('active', layers.lightGizmos)
    $('togglePathBtn')?.classList.toggle('active', layers.cameraPath)
    $('toggleGridBtn')?.classList.toggle('active', layers.grid)
    $('toggleSafeBtn')?.classList.toggle('active', layers.safeGuides)
  }

  // ==================== Inspector Sync ====================
  function populateEasingOptions() {
    const sel = $('easingSelect')
    if (!sel) return
    sel.innerHTML = ''
    Object.entries(EASING_PRESETS).forEach(([key, meta]) => {
      const opt = document.createElement('option')
      opt.value = key
      opt.textContent = meta.label
      sel.appendChild(opt)
    })
  }

  function syncShotInspector() {
    const shot = data.shots.find((s) => s.id === selectedShotId)
    if (!shot) return
    $('easingShotName').textContent = shot.label
    $('shotRangeReadout').textContent = `F ${shot.start}-${shot.end} (${((shot.end - shot.start + 1) / timeline.fps).toFixed(1)}s)`
    $('easingSelect').value = shot.easing || 'smooth'
    $('shotStartIn').value = shot.start
    $('shotEndIn').value = shot.end
    $('posAX').value = r2(shot.posA[0]); $('posAY').value = r2(shot.posA[1]); $('posAZ').value = r2(shot.posA[2])
    $('posBX').value = r2(shot.posB[0]); $('posBY').value = r2(shot.posB[1]); $('posBZ').value = r2(shot.posB[2])
    $('tgtAX').value = r2(shot.tgtA[0]); $('tgtAY').value = r2(shot.tgtA[1]); $('tgtAZ').value = r2(shot.tgtA[2])
    $('tgtBX').value = r2(shot.tgtB[0]); $('tgtBY').value = r2(shot.tgtB[1]); $('tgtBZ').value = r2(shot.tgtB[2])
    $('shotFovIn').value = shot.fov ?? 40
    $('shotShakeIn').value = r2(shot.shake ?? 0)
  }

  function syncSubtitleInspector() {
    const sub = data.subtitles.find((s) => s.id === selectedSubId) ?? data.subtitles[0]
    if (!sub) {
      $('subStartIn').value = ''
      $('subEndIn').value = ''
      $('subHighlightIn').value = ''
      $('subTextIn').value = ''
      return
    }
    selectedSubId = sub.id
    $('subStartIn').value = sub.start
    $('subEndIn').value = sub.end
    $('subHighlightIn').value = sub.highlightWord ?? ''
    $('subAccentIn').value = sub.accent ?? '#f59c4d'
    $('subTextIn').value = sub.text ?? ''
  }

  function updateActorTelemetry() {
    const host = $('actorTelemetry')
    if (!host || host.closest('.panel-body')?.hidden) return
    const keyIds = actorsBundle.actors.slice(0, 6).map(a => a.id)
    host.innerHTML = keyIds.map((id) => {
      const a = actorsBundle.byId[id]
      if (!a) return ''
      const p = a.mesh.position
      return `<div class="kv"><span>${id}</span><b>${p.x.toFixed(1)}, ${p.z.toFixed(1)}</b></div>`
    }).join('')
  }

  // ==================== Multi-Track Editable Timeline ====================
  const TRACK_DEFS = [
    { key: 'shots', label: '导演镜头', color: '#5ee0d4' },
    { key: 'keyframes', label: '关键帧', color: '#ffe680' },
    ...tracks,
    { key: 'fx', label: '特效触发', color: '#ff7d66' },
    { key: 'subtitles', label: '内心独白', color: '#9d8cff' },
    { key: 'audio', label: '音频包络', color: '#60a5fa' }
  ]

  function getTimelinePxPerFrame() {
    const scrollEl = $('tlScroll')
    const baseW = Math.max(560, (scrollEl?.clientWidth || 900) - 2)
    return (baseW * timelineZoom) / timeline.durationFrames
  }

  function renderTrackHeaders() {
    const host = $('tlTrackHeaders')
    if (!host) return
    host.innerHTML = ''
    TRACK_DEFS.forEach((tr) => {
      const on = trackVisible[tr.key] !== false
      const div = document.createElement('div')
      div.className = 'tl-track-head'
      div.innerHTML = `<span class="dot" style="background:${tr.color}"></span><span class="nm">${tr.label}</span><button class="${on ? '' : 'off'}" title="开关轨道">${on ? EYE_ON_SVG : EYE_OFF_SVG}</button>`
      div.querySelector('button').onclick = () => {
        trackVisible[tr.key] = !on
        if (tr.key === 'subtitles') layers.subtitles = trackVisible.subtitles
        if (tr.key === 'fx') layers.vfx = trackVisible.fx
        renderTrackHeaders()
        renderAllLayerPanels()
        renderTimeline()
        requestRedraw()
      }
      host.appendChild(div)
    })
  }

  function drawRuler(totalW, ppf) {
    const c = $('rulerCanvas')
    if (!c) return
    const w = Math.max(100, Math.round(totalW))
    if (c.width !== w) c.width = w
    c.style.width = `${w}px`
    const g = c.getContext('2d')
    g.clearRect(0, 0, w, 24)
    g.fillStyle = '#101012'
    g.fillRect(0, 0, w, 24)

    const secStep = timelineZoom >= 2.8 ? 1 : timelineZoom >= 1.5 ? 2 : 5
    const totalSec = timeline.durationFrames / timeline.fps

    g.font = '9px monospace'
    g.textAlign = 'left'
    g.textBaseline = 'top'

    for (let s = 0; s <= totalSec; s += secStep / 2) {
      const f = Math.round(s * timeline.fps)
      const x = f * ppf
      const major = Math.abs(s % secStep) < 0.01
      g.strokeStyle = major ? '#52525b' : '#27272c'
      g.beginPath()
      g.moveTo(x, major ? 10 : 17)
      g.lineTo(x, 24)
      g.stroke()
      if (major) {
        g.fillStyle = '#8e8e98'
        const m = Math.floor(s / 60)
        const ss = Math.floor(s % 60)
        g.fillText(`${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}  F${f}`, x + 3, 2)
      }
    }
  }

  function drawAudioWave(canvas, width) {
    canvas.width = Math.max(100, Math.round(width))
    canvas.height = 27
    canvas.style.width = `${canvas.width}px`
    const g = canvas.getContext('2d')
    g.clearRect(0, 0, canvas.width, 27)
    try {
      if (!cachedWave) {
        const pcm = getPcm()
        if (!pcm) return
        const bins = 360
        cachedWave = new Float32Array(bins)
        const step = Math.floor(pcm.length / bins)
        for (let i = 0; i < bins; i++) {
          let peak = 0
          for (let j = 0; j < step; j += 16) {
            const v = Math.abs(pcm[i * step + j] || 0)
            if (v > peak) peak = v
          }
          cachedWave[i] = peak
        }
      }
      g.fillStyle = 'rgba(180, 180, 190, 0.45)'
      const mid = 12.5
      const bw = canvas.width / cachedWave.length
      for (let i = 0; i < cachedWave.length; i++) {
        const amp = Math.max(1.2, clamp(cachedWave[i] * 4.5, 0, 1) * 11)
        g.fillRect(i * bw, mid - amp, Math.max(1, bw - 0.5), amp * 2)
      }
    } catch {
      g.fillStyle = 'rgba(160, 160, 170, 0.25)'
      g.fillRect(0, 11, canvas.width, 3)
    }
  }

  function renderTimeline() {
    const inner = $('tlInner')
    const lanesHost = $('tlLanes')
    if (!inner || !lanesHost) return
    const ppf = getTimelinePxPerFrame()
    const totalW = timeline.durationFrames * ppf
    inner.style.width = `${totalW}px`
    drawRuler(totalW, ppf)

    lanesHost.innerHTML = ''
    sortShots()

    // Helper for drag-resize / drag-move (preserves clean click events!)
    const attachDrag = (el, onMove, onDone) => {
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return
        e.stopPropagation()
        const startX = e.clientX
        let moved = false
        let undoPushed = false
        const move = (ev) => {
          const dx = ev.clientX - startX
          if (!moved) {
            if (Math.abs(dx) < 4) return
            moved = true
            if (!undoPushed) { pushUndo(); undoPushed = true }
            el.setPointerCapture?.(e.pointerId)
          }
          const df = Math.round(dx / ppf)
          onMove(df)
        }
        const up = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          if (!moved) return // pure click: let onclick fire normally!
          persist()
          renderTimeline()
          syncShotInspector()
          syncSubtitleInspector()
          drawSpeedGraph(getState().frame)
          drawBezierGraph(getState().frame)
          requestRedraw()
          onDone?.()
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
      })
    }

    // Track 1: Director Shots
    const shotLane = document.createElement('div')
    shotLane.className = 'tl-lane'
    data.shots.forEach((shot, idx) => {
      const clip = document.createElement('div')
      clip.className = `tl-clip${shot.id === selectedShotId ? ' selected' : ''}${trackVisible.shots ? '' : ' disabled'}`
      clip.style.left = `${shot.start * ppf}px`
      clip.style.width = `${Math.max(10, (shot.end - shot.start + 1) * ppf)}px`
      clip.style.setProperty('--clip-bar', shot.color || '#a1a1aa')
      clip.title = `${shot.label} (F${shot.start}-${shot.end}, ${shot.easing})`
      clip.textContent = shot.label
      clip.onclick = (e) => {
        e.stopPropagation()
        selectedShotId = shot.id
        syncShotInspector()
        rebuild3DOverlayPath()
        renderTimeline()
        drawSpeedGraph(getState().frame)
        drawBezierGraph(getState().frame)
        requestRedraw()
      }
      clip.ondblclick = (e) => {
        e.stopPropagation()
        setPlaying(false)
        setFrame(shot.start)
      }
      // Drag shot clip body freely within empty gaps!
      const origS = shot.start
      const origE = shot.end
      const len = origE - origS
      const prevBound = idx > 0 ? data.shots[idx - 1].end + 1 : 0
      const nextBound = idx < data.shots.length - 1 ? data.shots[idx + 1].start - 1 : timeline.durationFrames - 1
      attachDrag(clip, (df) => {
        const ns = clamp(origS + df, prevBound, Math.max(prevBound, nextBound - len))
        shot.start = ns
        shot.end = ns + len
        clip.style.left = `${shot.start * ppf}px`
        setActiveShots(data.shots)
      })
      // Independent left edge resize (leaves gap behind, never forces previous shot to stretch)
      const lh = document.createElement('div')
      lh.className = 'tl-handle left'
      attachDrag(lh, (df) => {
        shot.start = clamp(origS + df, prevBound, shot.end - 8)
        clip.style.left = `${shot.start * ppf}px`
        clip.style.width = `${(shot.end - shot.start + 1) * ppf}px`
        setActiveShots(data.shots)
      })
      // Independent right edge resize (leaves gap ahead, never forces next shot to move)
      const rh = document.createElement('div')
      rh.className = 'tl-handle right'
      attachDrag(rh, (df) => {
        shot.end = clamp(origE + df, shot.start + 8, nextBound)
        clip.style.width = `${(shot.end - shot.start + 1) * ppf}px`
        setActiveShots(data.shots)
      })
      clip.appendChild(lh)
      clip.appendChild(rh)
      shotLane.appendChild(clip)
    })
    lanesHost.appendChild(shotLane)

    // Track 2: Keyframe Diamonds (draggable shot boundaries!)
    const kfLane = document.createElement('div')
    kfLane.className = 'tl-lane even'
    data.shots.forEach((shot, idx) => {
      const mk = document.createElement('div')
      mk.className = `tl-kf${shot.id === selectedShotId ? ' selected' : ''}`
      mk.style.left = `${shot.start * ppf}px`
      mk.title = `关键帧 F${shot.start} · ${shot.label}（左键选中 / 拖动移动 / 右键删除）`
      mk.onclick = (e) => {
        e.stopPropagation()
        selectedShotId = shot.id
        setPlaying(false)
        setFrame(shot.start)
        syncShotInspector()
        rebuild3DOverlayPath()
        renderTimeline()
        toast(`已选中关键帧「${shot.label}」，按 Delete 或右键可删除`)
      }
      mk.oncontextmenu = (e) => {
        e.preventDefault()
        e.stopPropagation()
        deleteKeyframe(shot.id)
      }
      const prevBound = idx > 0 ? data.shots[idx - 1].end + 1 : 0
      const origStart = shot.start
      attachDrag(mk, (df) => {
        const ns = clamp(origStart + df, prevBound, shot.end - 8)
        shot.start = ns
        mk.style.left = `${ns * ppf}px`
        setActiveShots(data.shots)
      })
      kfLane.appendChild(mk)
    })
    lanesHost.appendChild(kfLane)

    // 每集可以传入独立的动作轨道，缺省显示剧情段落。
    for (const [index, { key: trKey }] of tracks.entries()) {
      const lane = document.createElement('div')
      lane.className = `tl-lane${index % 2 ? ' even' : ''}`
      DEFAULT_ACTION_BEATS.filter((b) => b.track === trKey).forEach((b) => {
        const clip = document.createElement('div')
        clip.className = `tl-clip${trackVisible[trKey] ? '' : ' disabled'}`
        clip.style.left = `${b.start * ppf}px`
        clip.style.width = `${Math.max(10, (b.end - b.start + 1) * ppf)}px`
        clip.style.setProperty('--clip-bar', b.color || '#8e8e98')
        clip.textContent = b.label
        clip.title = `${b.label} (F${b.start}-${b.end})`
        clip.onclick = (e) => {
          e.stopPropagation()
          setPlaying(false)
          setFrame(b.start)
        }
        lane.appendChild(clip)
      })
      lanesHost.appendChild(lane)
    }

    // Track 5: FX Triggers (toggleable + draggable!)
    const fxLane = document.createElement('div')
    fxLane.className = 'tl-lane'
    data.fxEvents.forEach((fx) => {
      const clip = document.createElement('div')
      clip.className = `tl-clip${fx.enabled === false || !trackVisible.fx ? ' disabled' : ''}`
      clip.style.left = `${fx.start * ppf}px`
      clip.style.width = `${Math.max(8, (fx.end - fx.start + 1) * ppf)}px`
      clip.style.setProperty('--clip-bar', fx.color || '#a1a1aa')
      clip.textContent = fx.label
      clip.title = `${fx.label} (F${fx.start}-${fx.end}) · 拖动移动 / 点击跳转`
      const origS = fx.start
      const len = fx.end - fx.start
      attachDrag(clip, (df) => {
        fx.start = clamp(origS + df, 0, timeline.durationFrames - 1 - len)
        fx.end = fx.start + len
        clip.style.left = `${fx.start * ppf}px`
      })
      clip.onclick = (e) => {
        e.stopPropagation()
        setPlaying(false)
        setFrame(fx.start)
      }
      fxLane.appendChild(clip)
    })
    lanesHost.appendChild(fxLane)

    // Track 6: Editable Subtitles (move + resize + edit text in Inspector!)
    const subLane = document.createElement('div')
    subLane.className = 'tl-lane even'
    data.subtitles.forEach((sub) => {
      const clip = document.createElement('div')
      clip.className = `tl-clip${sub.id === selectedSubId ? ' selected' : ''}${trackVisible.subtitles ? '' : ' disabled'}`
      clip.style.left = `${sub.start * ppf}px`
      clip.style.width = `${Math.max(12, (sub.end - sub.start + 1) * ppf)}px`
      clip.style.setProperty('--clip-bar', '#8e8e98')
      clip.textContent = sub.text
      clip.title = `${sub.text} (F${sub.start}-${sub.end})`
      const origS = sub.start
      const origE = sub.end
      const len = origE - origS
      attachDrag(clip, (df) => {
        sub.start = clamp(origS + df, 0, timeline.durationFrames - 1 - len)
        sub.end = sub.start + len
        clip.style.left = `${sub.start * ppf}px`
      })
      const lh = document.createElement('div'); lh.className = 'tl-handle left'
      const rh = document.createElement('div'); rh.className = 'tl-handle right'
      attachDrag(lh, (df) => {
        sub.start = clamp(origS + df, 0, sub.end - 12)
        clip.style.left = `${sub.start * ppf}px`
        clip.style.width = `${(sub.end - sub.start + 1) * ppf}px`
      })
      attachDrag(rh, (df) => {
        sub.end = clamp(origE + df, sub.start + 12, timeline.durationFrames - 1)
        clip.style.width = `${(sub.end - sub.start + 1) * ppf}px`
      })
      clip.appendChild(lh); clip.appendChild(rh)
      clip.onclick = (e) => {
        e.stopPropagation()
        selectedSubId = sub.id
        switchInspectorTab('props')
        syncSubtitleInspector()
        setPlaying(false)
        setFrame(sub.start)
        renderTimeline()
      }
      subLane.appendChild(clip)
    })
    lanesHost.appendChild(subLane)

    // Track 7: Audio Envelope Waveform
    const audioLane = document.createElement('div')
    audioLane.className = 'tl-lane'
    const wc = document.createElement('canvas')
    wc.className = 'tl-wave-canvas'
    audioLane.appendChild(wc)
    if (trackVisible.audio) drawAudioWave(wc, totalW)
    lanesHost.appendChild(audioLane)

    updatePlayhead(getState().frame)
  }

  function updatePlayhead(frame) {
    const ph = $('tlPlayhead')
    if (!ph) return
    const ppf = getTimelinePxPerFrame()
    ph.style.left = `${frame * ppf}px`
  }

  function applyLighting() {
    const P = data.post ?? DEFAULT_POST
    lightManager?.setGIIntensity?.(P.gi ?? 0.9)
    lightManager?.syncLights(data.lights, selectedLightId)
    lightManager?.setGizmosVisible(layers.lightGizmos)
    renderer.toneMappingExposure = P.exposure ?? 0.96
    if (bloomPass) {
      bloomPass.strength = P.bloom ?? 0.14
      bloomPass.threshold = P.bloomTh ?? 1.25
    }
    if (scene.fog) {
      scene.fog.density = P.fog ?? 0.036
      scene.fog.color.set(P.fogCol ?? '#07080a')
    }
    if (scene.background?.isColor) {
      scene.background.set(P.fogCol ?? '#07080a')
    }
  }

  function syncPostUI() {
    const P = data.post ?? DEFAULT_POST
    const set = (id, v, fmt = (x) => String(x)) => {
      const el = $(id); if (el) el.value = v
      const lv = $(id + 'V'); if (lv) lv.textContent = fmt(v)
    }
    set('ppExp', P.exposure, (x) => Number(x).toFixed(2))
    set('ppGI', P.gi ?? 0.9, (x) => Number(x).toFixed(2))
    set('ppCon', P.contrast, (x) => Number(x).toFixed(2))
    set('ppSat', P.saturation, (x) => Number(x).toFixed(2))
    set('ppBloom', P.bloom, (x) => Number(x).toFixed(2))
    set('ppBloomTh', P.bloomTh, (x) => Number(x).toFixed(2))
    set('ppFog', P.fog, (x) => Number(x).toFixed(3))
    if ($('ppFogCol')) $('ppFogCol').value = P.fogCol ?? '#07080a'
  }

  function renderLightActorList() {
    const host = $('lightActorList')
    const cnt = $('lightCountLabel')
    if (cnt) cnt.textContent = `${data.lights.filter((l) => l.enabled).length}/${data.lights.length}`
    if (!host) return
    host.innerHTML = ''
    if (!data.lights.length) {
      host.innerHTML = '<div class="light-empty">场景中无发光点（纯黑状态）<br>点击上方 UE5 分类按钮添加</div>'
      return
    }
    data.lights.forEach((l) => {
      const meta = UE5_LIGHT_TYPES[l.type] ?? UE5_LIGHT_TYPES.point
      const row = document.createElement('div')
      row.className = `light-item${l.id === selectedLightId ? ' selected' : ''}${l.enabled ? '' : ' off'}`
      row.innerHTML = `
        <span class="l-badge" style="border-color:${meta.color}55;color:${meta.color}">${meta.badge}</span>
        <span class="l-swatch" style="background:${l.color}"></span>
        <span class="l-name" title="${meta.ueName} · ${l.name}">${l.name}</span>
        <span class="l-int">${Number(l.intensity ?? 0).toFixed(1)}</span>
        <button class="eye-btn" title="开关此发光点">${l.enabled ? EYE_ON_SVG : EYE_OFF_SVG}</button>
      `
      row.onclick = (e) => {
        if (e.target.closest('.eye-btn')) return
        selectedLightId = l.id
        lightManager?.setSelected(l.id)
        renderLightActorList()
        renderLightDetails()
        requestRedraw()
      }
      row.querySelector('.eye-btn').onclick = (e) => {
        e.stopPropagation()
        pushUndo()
        l.enabled = !l.enabled
        lightManager?.updateOneLight(l)
        persist()
        renderLightActorList()
        renderLightDetails()
        requestRedraw()
      }
      host.appendChild(row)
    })
  }

  function renderLightDetails() {
    const host = $('lightDetailBody')
    const title = $('lightDetailTitle')
    const sec = $('lightDetailSec')
    if (!host || !sec) return
    const l = data.lights.find((item) => item.id === selectedLightId)
    if (!l) {
      if (title) title.textContent = '发光点属性'
      host.innerHTML = '<div class="light-empty">选中上方任意发光点以编辑参数</div>'
      return
    }
    const meta = UE5_LIGHT_TYPES[l.type] ?? UE5_LIGHT_TYPES.point
    if (title) title.textContent = `${meta.label} (${meta.ueName})`

    const makeVec3 = (label, key, arr) => `
      <label>${label}</label>
      <div class="vec3-row">
        <input class="num-in vec-tag-x" data-lvec="${key}" data-idx="0" type="number" step="0.2" value="${r2(arr[0])}">
        <input class="num-in vec-tag-y" data-lvec="${key}" data-idx="1" type="number" step="0.2" value="${r2(arr[1])}">
        <input class="num-in vec-tag-z" data-lvec="${key}" data-idx="2" type="number" step="0.2" value="${r2(arr[2])}">
      </div>
    `

    const maxInt = l.type === 'spot' ? 140 : l.type === 'point' ? 60 : l.type === 'rect' ? 20 : 8
    const stepInt = l.type === 'sky' || l.type === 'directional' ? 0.05 : 0.2
    let extraHtml = ''
    if (l.type === 'directional') {
      extraHtml += makeVec3('位置', 'pos', l.pos ?? [0, 6, 4])
      extraHtml += makeVec3('目标点', 'target', l.target ?? [0, 0, 0])
      extraHtml += `<label>阴影</label><label class="chk-row"><input type="checkbox" id="ldCastShadow" ${l.castShadow ? 'checked' : ''}>投射阴影</label>`
    } else if (l.type === 'point') {
      extraHtml += makeVec3('位置', 'pos', l.pos ?? [0, 2.5, 0])
      extraHtml += `<label>作用半径</label><div class="light-row"><input id="ldDist" type="range" min="1" max="32" step="0.5" value="${l.distance ?? 10}"><span class="lv" id="ldDistV">${Number(l.distance ?? 10).toFixed(1)}</span></div>`
      extraHtml += `<label>衰减</label><div class="light-row"><input id="ldDecay" type="range" min="0" max="3" step="0.1" value="${l.decay ?? 2}"><span class="lv" id="ldDecayV">${Number(l.decay ?? 2).toFixed(1)}</span></div>`
      extraHtml += `<label>脉冲标签</label><select class="sel-in" id="ldPulseTag"><option value="" ${!l.pulseTag ? 'selected' : ''}>常亮</option><option value="beacon" ${l.pulseTag === 'beacon' ? 'selected' : ''}>警报闪烁 (beacon)</option></select>`
      extraHtml += `<label>阴影</label><label class="chk-row"><input type="checkbox" id="ldCastShadow" ${l.castShadow ? 'checked' : ''}>投射阴影</label>`
    } else if (l.type === 'spot') {
      extraHtml += makeVec3('位置', 'pos', l.pos ?? [0, 4, 2])
      extraHtml += makeVec3('目标点', 'target', l.target ?? [0, 0, 0])
      extraHtml += `<label>作用半径</label><div class="light-row"><input id="ldDist" type="range" min="1" max="32" step="0.5" value="${l.distance ?? 14}"><span class="lv" id="ldDistV">${Number(l.distance ?? 14).toFixed(1)}</span></div>`
      extraHtml += `<label>锥角</label><div class="light-row"><input id="ldAngle" type="range" min="8" max="82" step="1" value="${l.angle ?? 38}"><span class="lv" id="ldAngleV">${Math.round(l.angle ?? 38)}°</span></div>`
      extraHtml += `<label>羽化</label><div class="light-row"><input id="ldPenumbra" type="range" min="0" max="1" step="0.02" value="${l.penumbra ?? 0.78}"><span class="lv" id="ldPenumbraV">${Number(l.penumbra ?? 0.78).toFixed(2)}</span></div>`
      extraHtml += `<label>衰减</label><div class="light-row"><input id="ldDecay" type="range" min="0" max="3" step="0.1" value="${l.decay ?? 1.8}"><span class="lv" id="ldDecayV">${Number(l.decay ?? 1.8).toFixed(1)}</span></div>`
      extraHtml += `<label>阴影</label><label class="chk-row"><input type="checkbox" id="ldCastShadow" ${l.castShadow ? 'checked' : ''}>投射阴影</label>`
    } else if (l.type === 'rect') {
      extraHtml += makeVec3('位置', 'pos', l.pos ?? [0, 4.5, 0])
      extraHtml += makeVec3('朝向目标', 'target', l.target ?? [0, 0, 0])
      extraHtml += `<label>宽度</label><div class="light-row"><input id="ldWidth" type="range" min="0.2" max="8" step="0.1" value="${l.width ?? 2.0}"><span class="lv" id="ldWidthV">${Number(l.width ?? 2.0).toFixed(1)}</span></div>`
      extraHtml += `<label>高度</label><div class="light-row"><input id="ldHeight" type="range" min="0.1" max="5" step="0.05" value="${l.height ?? 0.36}"><span class="lv" id="ldHeightV">${Number(l.height ?? 0.36).toFixed(2)}</span></div>`
    } else if (l.type === 'sky') {
      extraHtml += `<label>地面反弹</label><input class="col-in" id="ldGroundCol" type="color" value="${l.groundColor ?? '#121315'}" style="width:100%">`
      extraHtml += `<label>环境反射</label><div class="light-row"><input id="ldEnvInt" type="range" min="0" max="1.5" step="0.02" value="${l.envIntensity ?? 0.2}"><span class="lv" id="ldEnvIntV">${Number(l.envIntensity ?? 0.2).toFixed(2)}</span></div>`
    }

    host.innerHTML = `
      <div class="form-grid">
        <label>名称</label>
        <input class="txt-in" id="ldName" value="${(l.name ?? '').replace(/"/g, '&quot;')}">
        <label>颜色/强</label>
        <div class="light-row">
          <input id="ldInt" type="range" min="0" max="${maxInt}" step="${stepInt}" value="${l.intensity ?? 1}">
          <span class="lv" id="ldIntV">${Number(l.intensity ?? 1).toFixed(stepInt < 0.1 ? 2 : 1)}</span>
          <input class="col-in" id="ldCol" type="color" value="${l.color ?? '#ffffff'}">
        </div>
        ${extraHtml}
      </div>
    `

    const commitLive = () => {
      lightManager?.updateOneLight(l)
      renderLightActorList()
      requestRedraw()
    }
    $('ldName')?.addEventListener('change', (e) => { pushUndo(); l.name = e.target.value.trim() || meta.ueName; persist(); renderLightActorList() })
    $('ldInt')?.addEventListener('input', (e) => {
      l.intensity = Number(e.target.value)
      const v = $('ldIntV'); if (v) v.textContent = l.intensity.toFixed(stepInt < 0.1 ? 2 : 1)
      commitLive()
    })
    $('ldInt')?.addEventListener('change', () => persist())
    $('ldCol')?.addEventListener('input', (e) => { l.color = e.target.value; commitLive() })
    $('ldCol')?.addEventListener('change', () => persist())

    const bindRange = (id, key, fmt) => {
      const el = $(id); if (!el) return
      el.addEventListener('input', (e) => {
        l[key] = Number(e.target.value)
        const v = $(id + 'V'); if (v) v.textContent = fmt(l[key])
        commitLive()
      })
      el.addEventListener('change', () => persist())
    }
    bindRange('ldDist', 'distance', (x) => x.toFixed(1))
    bindRange('ldDecay', 'decay', (x) => x.toFixed(1))
    bindRange('ldAngle', 'angle', (x) => `${Math.round(x)}°`)
    bindRange('ldPenumbra', 'penumbra', (x) => x.toFixed(2))
    bindRange('ldWidth', 'width', (x) => x.toFixed(1))
    bindRange('ldHeight', 'height', (x) => x.toFixed(2))
    bindRange('ldEnvInt', 'envIntensity', (x) => x.toFixed(2))

    $('ldGroundCol')?.addEventListener('input', (e) => { l.groundColor = e.target.value; commitLive() })
    $('ldGroundCol')?.addEventListener('change', () => persist())
    $('ldPulseTag')?.addEventListener('change', (e) => { pushUndo(); l.pulseTag = e.target.value; persist(); commitLive() })
    $('ldCastShadow')?.addEventListener('change', (e) => { pushUndo(); l.castShadow = e.target.checked; persist(); commitLive() })

    host.querySelectorAll('[data-lvec]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        const key = e.target.dataset.lvec
        const idx = Number(e.target.dataset.idx)
        const val = Number(e.target.value)
        if (!Number.isFinite(val)) return
        pushUndo()
        if (!Array.isArray(l[key])) l[key] = [0, 0, 0]
        l[key][idx] = val
        persist()
        commitLive()
      })
    })
  }

  function syncLightingUI() {
    syncPostUI()
    renderLightActorList()
    renderLightDetails()
  }

  function getPostGrade() {
    return {
      contrast: data.post?.contrast ?? 1.0,
      saturation: data.post?.saturation ?? 1.0
    }
  }

  function onStageChanged(stage) {
    if (stage === 'scene' || stage === 'characters') switchInspectorTab('lighting')
    else if (stage === 'animation' || stage === 'final') switchInspectorTab('curves')
  }

  function switchInspectorTab(tab) {
    document.querySelectorAll('.panel-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.itab === tab)
    })
    $('itabCurves').hidden = tab !== 'curves'
    $('itabLighting').hidden = tab !== 'lighting'
    $('itabProps').hidden = tab !== 'props'
    if (tab === 'props') {
      syncSubtitleInspector()
      updateActorTelemetry()
    } else if (tab === 'lighting') {
      syncLightingUI()
    } else {
      drawSpeedGraph(getState().frame)
      drawBezierGraph(getState().frame)
    }
  }

  // ==================== Bind Controls ====================
  function bindEvents() {
    // Sidebar / Inspector collapse
    $('toggleSidebarBtn').onclick = (e) => {
      const hidden = $('sidebarPanel').classList.toggle('collapsed')
      e.currentTarget.classList.toggle('active', !hidden)
      renderTimeline()
    }
    $('toggleInspectorBtn').onclick = (e) => {
      const hidden = $('inspectorPanel').classList.toggle('collapsed')
      e.currentTarget.classList.toggle('active', !hidden)
      renderTimeline()
    }

    // Top overlay quick buttons
    $('toggleLightGizmoBtn')?.addEventListener('click', () => {
      layers.lightGizmos = !layers.lightGizmos
      renderAllLayerPanels()
      syncOverlayToggles()
      applyVisibilityLayers(false)
      requestRedraw()
    })
    $('togglePathBtn').onclick = () => {
      layers.cameraPath = !layers.cameraPath
      layers.frustum = layers.cameraPath
      renderAllLayerPanels()
      syncOverlayToggles()
      applyVisibilityLayers(false)
      requestRedraw()
    }
    $('toggleGridBtn').onclick = () => {
      layers.grid = !layers.grid
      renderAllLayerPanels()
      syncOverlayToggles()
      applyVisibilityLayers(false)
      requestRedraw()
    }
    $('toggleSafeBtn').onclick = () => {
      layers.safeGuides = !layers.safeGuides
      renderAllLayerPanels()
      syncOverlayToggles()
      drawGuidesOverlay(false)
    }

    const views = config.views ?? sceneBundle.views ?? [
      { label: '默认视角', ...sceneBundle.defaultCamera },
      { label: '俯视', position: [0, 8, .1], target: [0, 0, 0] }
    ]
    const presets = new Map()
    function addPreset(id, label) {
      const button = document.createElement('button')
      button.className = 'btn'
      button.dataset.preset = id
      button.textContent = label
      $('camPresets').append(button)
    }
    if (ctx.hasAnimation) addPreset('director', '导演机位')
    views.forEach((view, i) => {
      const id = view.id ?? String(i)
      presets.set(id, view)
      addPreset(id, view.label)
    })
    $('camPresets').querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.preset
        if (key === 'director') {
          setFreeCam(false)
          requestRedraw()
          return
        }
        const pr = presets.get(key)
        if (pr) {
          if (['animation', 'final'].includes(getState().stage)) setFreeCam(true)
          setOrbitPose(pr.position, pr.target)
          markUiDirty()
          toast(`已切换至「${btn.textContent}」观察视角`)
          requestRedraw()
        }
      }
    })
    $('resetViewBtn').onclick = () => {
      if (getState().freeCam || !['animation', 'final'].includes(getState().stage)) setOrbitPose(sceneBundle.defaultCamera.position, sceneBundle.defaultCamera.target)
      else setFrame(getState().frame)
      requestRedraw()
    }

    // UE5 Post-Process Volume controls（仅更新对应后期/GI参数，避免拖动滑块时重建所有光源与阴影！）
    const applyPostOnly = () => {
      const P = data.post ?? DEFAULT_POST
      lightManager?.setGIIntensity?.(P.gi ?? 0.9)
      renderer.toneMappingExposure = P.exposure ?? 0.96
      if (bloomPass) {
        bloomPass.strength = P.bloom ?? 0.14
        bloomPass.threshold = P.bloomTh ?? 1.25
      }
      if (scene.fog) {
        scene.fog.density = P.fog ?? 0.036
        scene.fog.color.set(P.fogCol ?? '#07080a')
      }
      if (scene.background?.isColor) {
        scene.background.set(P.fogCol ?? '#07080a')
      }
    }
    const bindPost = (id, key, isNum = true) => {
      const el = $(id)
      if (!el) return
      el.addEventListener('input', (e) => {
        data.post[key] = isNum ? Number(e.target.value) : e.target.value
        applyPostOnly()
        syncPostUI()
        requestRedraw()
      })
      el.addEventListener('change', () => persist())
    }
    bindPost('ppExp', 'exposure'); bindPost('ppGI', 'gi'); bindPost('ppCon', 'contrast'); bindPost('ppSat', 'saturation')
    bindPost('ppBloom', 'bloom'); bindPost('ppBloomTh', 'bloomTh')
    bindPost('ppFog', 'fog'); bindPost('ppFogCol', 'fogCol', false)

    // UE5 Add Light buttons (5 categories)
    $('addLightBtns')?.querySelectorAll('[data-add-light]').forEach((btn) => {
      btn.onclick = () => {
        const type = btn.dataset.addLight
        const meta = UE5_LIGHT_TYPES[type]
        if (!meta) return
        pushUndo()
        const count = data.lights.filter((x) => x.type === type).length + 1
        const newLight = {
          ...clone(meta.defaults),
          id: `${type}_${Date.now()}`,
          name: `${meta.ueName}_${count}`
        }
        // Place new positional light nicely in front of the current camera!
        if (newLight.pos) {
          const { pos, tgt } = getOrbitPose()
          const fx = tgt[0] - pos[0]
          const fy = tgt[1] - pos[1]
          const fz = tgt[2] - pos[2]
          const fl = Math.hypot(fx, fy, fz) || 1
          const d = 3.2
          newLight.pos = [
            r2(pos[0] + (fx / fl) * d),
            r2(Math.max(0.8, Math.min(4.8, pos[1] + (fy / fl) * d + 0.5))),
            r2(pos[2] + (fz / fl) * d)
          ]
          if (newLight.target) {
            newLight.target = [r2(newLight.pos[0]), r2(Math.max(0, newLight.pos[1] - 2.2)), r2(newLight.pos[2] - (type === 'directional' ? 4 : 0))]
          }
        }
        data.lights.push(newLight)
        selectedLightId = newLight.id
        applyLighting()
        persist()
        syncLightingUI()
        requestRedraw()
        toast(`已添加 ${meta.label}「${newLight.name}」`)
      }
    })

    // Light Actor detail actions
    $('delLightBtn')?.addEventListener('click', () => {
      if (!selectedLightId) return
      const idx = data.lights.findIndex((x) => x.id === selectedLightId)
      if (idx < 0) return
      pushUndo()
      const name = data.lights[idx].name
      data.lights.splice(idx, 1)
      selectedLightId = data.lights[Math.min(idx, data.lights.length - 1)]?.id ?? null
      applyLighting(); persist(); syncLightingUI(); requestRedraw()
      toast(`已删除发光点「${name}」`)
    })
    $('placeLightAtCamBtn')?.addEventListener('click', () => {
      const l = data.lights.find((x) => x.id === selectedLightId)
      if (!l || !l.pos) { toast('该光源类型不支持位置摆放'); return }
      pushUndo()
      const { pos, tgt } = getOrbitPose()
      const fx = tgt[0] - pos[0], fy = tgt[1] - pos[1], fz = tgt[2] - pos[2]
      const fl = Math.hypot(fx, fy, fz) || 1
      l.pos = [r2(pos[0] + (fx / fl) * 2.8), r2(Math.max(0.4, pos[1] + (fy / fl) * 2.8)), r2(pos[2] + (fz / fl) * 2.8)]
      if (l.target) l.target = [r2(tgt[0]), r2(tgt[1]), r2(tgt[2])]
      lightManager?.updateOneLight(l)
      persist(); renderLightDetails(); requestRedraw()
      toast(`已将「${l.name}」移到当前镜头前`)
    })
    $('focusLightBtn')?.addEventListener('click', () => {
      const l = data.lights.find((x) => x.id === selectedLightId)
      if (!l || !l.pos) { toast('天光无具体坐标'); return }
      setFreeCam(true)
      setOrbitPose([l.pos[0] + 2.4, Math.max(1.2, l.pos[1] + 0.8), l.pos[2] + 3.2], l.pos)
      requestRedraw()
    })
    $('clearAllLightsBtn')?.addEventListener('click', () => {
      pushUndo()
      data.lights = []
      selectedLightId = null
      applyLighting(); persist(); syncLightingUI(); requestRedraw()
      toast('已清空所有发光点（物体与人物均零自发光，全场景纯黑）')
    })

    // Light rig presets
    $('lightPresets')?.querySelectorAll('[data-lpreset]').forEach((btn) => {
      btn.onclick = () => {
        const pr = LIGHT_RIG_PRESETS[btn.dataset.lpreset]
        if (!pr) return
        pushUndo()
        data.lights = pr.build()
        data.post = { ...clone(DEFAULT_POST), ...pr.post }
        selectedLightId = data.lights[0]?.id ?? null
        applyLighting(); persist(); syncLightingUI(); requestRedraw()
        toast(`已切换布光预设「${pr.label}」`)
      }
    })
    $('resetLightBtn')?.addEventListener('click', () => {
      pushUndo()
      data.lights = getDefaultLightActors()
      data.post = clone(DEFAULT_POST)
      selectedLightId = data.lights[0]?.id ?? null
      applyLighting(); persist(); syncLightingUI(); requestRedraw()
      toast('已恢复默认「末日冷青」UE5 发光点')
    })

    // Inspector tabs
    document.querySelectorAll('.panel-tab').forEach((b) => {
      b.onclick = () => switchInspectorTab(b.dataset.itab)
    })

    // Shot easing & numeric inputs
    $('easingSelect').onchange = (e) => {
      const shot = data.shots.find((s) => s.id === selectedShotId)
      if (!shot) return
      pushUndo()
      shot.easing = e.target.value
      if (shot.easing !== 'custom') {
        shot.bezier = [...(EASING_PRESETS[shot.easing]?.bezier ?? [0.42, 0, 0.58, 1])]
      }
      persist()
      drawSpeedGraph(getState().frame)
      drawBezierGraph(getState().frame)
      requestRedraw()
    }

    const bindNum = (id, applyFn) => {
      $(id).addEventListener('change', (e) => {
        const val = Number(e.target.value)
        if (!Number.isFinite(val)) return
        pushUndo()
        applyFn(val)
        persist()
        renderTimeline()
        syncShotInspector()
        drawSpeedGraph(getState().frame)
        drawBezierGraph(getState().frame)
        requestRedraw()
      })
    }

    const curShot = () => data.shots.find((s) => s.id === selectedShotId)
    bindNum('shotStartIn', (v) => { const s = curShot(); if (s) s.start = clamp(Math.round(v), 0, s.end - 5) })
    bindNum('shotEndIn', (v) => { const s = curShot(); if (s) s.end = clamp(Math.round(v), s.start + 5, timeline.durationFrames - 1) })
    bindNum('posAX', (v) => { const s = curShot(); if (s) s.posA[0] = v })
    bindNum('posAY', (v) => { const s = curShot(); if (s) s.posA[1] = v })
    bindNum('posAZ', (v) => { const s = curShot(); if (s) s.posA[2] = v })
    bindNum('posBX', (v) => { const s = curShot(); if (s) s.posB[0] = v })
    bindNum('posBY', (v) => { const s = curShot(); if (s) s.posB[1] = v })
    bindNum('posBZ', (v) => { const s = curShot(); if (s) s.posB[2] = v })
    bindNum('tgtAX', (v) => { const s = curShot(); if (s) s.tgtA[0] = v })
    bindNum('tgtAY', (v) => { const s = curShot(); if (s) s.tgtA[1] = v })
    bindNum('tgtAZ', (v) => { const s = curShot(); if (s) s.tgtA[2] = v })
    bindNum('tgtBX', (v) => { const s = curShot(); if (s) s.tgtB[0] = v })
    bindNum('tgtBY', (v) => { const s = curShot(); if (s) s.tgtB[1] = v })
    bindNum('tgtBZ', (v) => { const s = curShot(); if (s) s.tgtB[2] = v })
    bindNum('shotFovIn', (v) => { const s = curShot(); if (s) s.fov = clamp(v, 20, 85) })
    bindNum('shotShakeIn', (v) => { const s = curShot(); if (s) s.shake = clamp(v, 0, 1.0) })

    $('capturePosABtn').onclick = () => {
      const s = curShot(); if (!s) return
      const { pos, tgt } = getOrbitPose()
      pushUndo()
      s.posA = pos.map(r2); s.tgtA = tgt.map(r2)
      persist(); syncShotInspector(); drawSpeedGraph(getState().frame); requestRedraw()
      toast('已将当前视角写入镜头起点')
    }
    $('capturePosBBtn').onclick = () => {
      const s = curShot(); if (!s) return
      const { pos, tgt } = getOrbitPose()
      pushUndo()
      s.posB = pos.map(r2); s.tgtB = tgt.map(r2)
      persist(); syncShotInspector(); drawSpeedGraph(getState().frame); requestRedraw()
      toast('已将当前视角写入镜头终点')
    }

    // Bezier interactive dragging
    const bz = $('bezierGraph')
    let dragHandle = 0
    const bzCoords = (e) => {
      const rect = bz.getBoundingClientRect()
      const sx = bz.width / rect.width
      const sy = bz.height / rect.height
      const x = (e.clientX - rect.left) * sx
      const y = (e.clientY - rect.top) * sy
      const pad = 20
      const u = (x - pad) / (bz.width - pad * 2)
      const v = 1 - (y - pad) / (bz.height - pad * 2)
      return { x, y, u: clamp(u, 0, 1), v: clamp(v, -0.25, 1.25) }
    }
    bz.addEventListener('pointerdown', (e) => {
      const shot = curShot(); if (!shot) return
      const [bx1, by1, bx2, by2] = getShotBezier(shot)
      const pt = bzCoords(e)
      const pad = 20, pw = bz.width - pad * 2, ph = bz.height - pad * 2
      const d1 = Math.hypot(pt.x - (pad + bx1 * pw), pt.y - (pad + (1 - by1) * ph))
      const d2 = Math.hypot(pt.x - (pad + bx2 * pw), pt.y - (pad + (1 - by2) * ph))
      if (d1 < 18 || d2 < 18) {
        dragHandle = d1 <= d2 ? 1 : 2
        pushUndo()
        shot.easing = 'custom'
        shot.bezier = [bx1, by1, bx2, by2]
        $('easingSelect').value = 'custom'
        bz.setPointerCapture?.(e.pointerId)
      }
    })
    bz.addEventListener('pointermove', (e) => {
      if (!dragHandle) return
      const shot = curShot(); if (!shot) return
      const pt = bzCoords(e)
      if (dragHandle === 1) { shot.bezier[0] = pt.u; shot.bezier[1] = pt.v }
      else { shot.bezier[2] = pt.u; shot.bezier[3] = pt.v }
      setActiveShots(data.shots)
      rebuildCurveCache()
      rebuild3DOverlayPath()
      drawBezierGraph(getState().frame)
      drawSpeedGraph(getState().frame)
      requestRedraw()
    })
    bz.addEventListener('pointerup', () => {
      if (!dragHandle) return
      dragHandle = 0
      persist()
    })

    // Speed graph hover + scrub
    const sg = $('speedGraph')
    let sgDrag = false
    const sgFrameAt = (e) => {
      const rect = sg.getBoundingClientRect()
      const sx = sg.width / rect.width
      const x = (e.clientX - rect.left) * sx
      const padL = 26, padR = 6
      return Math.round(clamp((x - padL) / (sg.width - padL - padR), 0, 1) * (timeline.durationFrames - 1))
    }
    sg.addEventListener('pointerdown', (e) => {
      sgDrag = true
      setPlaying(false)
      setFrame(sgFrameAt(e))
      sg.setPointerCapture?.(e.pointerId)
    })
    sg.addEventListener('pointermove', (e) => {
      const f = sgFrameAt(e)
      speedHoverFrame = f
      const nearest = curveSamples.reduce((best, cur) => (Math.abs(cur.frame - f) < Math.abs(best.frame - f) ? cur : best), curveSamples[0])
      if (nearest) $('graphHoverInfo').textContent = `F${f} · ${nearest.posSpeed.toFixed(2)} m/s`
      if (sgDrag) setFrame(f)
      else drawSpeedGraph(getState().frame)
    })
    sg.addEventListener('pointerup', () => { sgDrag = false })
    sg.addEventListener('pointerleave', () => { speedHoverFrame = null; $('graphHoverInfo').textContent = '--'; drawSpeedGraph(getState().frame) })

    // Subtitle editor
    const curSub = () => data.subtitles.find((s) => s.id === selectedSubId)
    $('subStartIn').onchange = (e) => { const s = curSub(); if (!s) return; pushUndo(); s.start = clamp(Number(e.target.value), 0, s.end - 5); persist(); renderTimeline(); requestRedraw() }
    $('subEndIn').onchange = (e) => { const s = curSub(); if (!s) return; pushUndo(); s.end = clamp(Number(e.target.value), s.start + 5, timeline.durationFrames - 1); persist(); renderTimeline(); requestRedraw() }
    $('subHighlightIn').oninput = (e) => { const s = curSub(); if (!s) return; s.highlightWord = e.target.value; persist(); requestRedraw() }
    $('subAccentIn').oninput = (e) => { const s = curSub(); if (!s) return; s.accent = e.target.value; persist(); requestRedraw() }
    $('subTextIn').oninput = (e) => { const s = curSub(); if (!s) return; s.text = e.target.value; persist(); renderTimeline(); requestRedraw() }
    $('addSubBtn').onclick = () => {
      pushUndo()
      const f = getState().frame
      const sub = { id: `sub_${Date.now()}`, start: f, end: Math.min(timeline.durationFrames - 1, f + 96), text: '新内心独白……', highlightWord: '', accent: '#f5a65b' }
      data.subtitles.push(sub)
      selectedSubId = sub.id
      persist(); syncSubtitleInspector(); renderTimeline(); requestRedraw()
      toast('已新增字幕块')
    }
    $('delSubBtn').onclick = () => {
      if (!selectedSubId) return
      pushUndo()
      data.subtitles = data.subtitles.filter((s) => s.id !== selectedSubId)
      selectedSubId = data.subtitles[0]?.id ?? null
      persist(); syncSubtitleInspector(); renderTimeline(); requestRedraw()
    }

    // Timeline ruler scrub
    const ruler = $('tlRuler')
    let rulerDrag = false
    const frameFromRuler = (e) => {
      const rect = $('tlInner').getBoundingClientRect()
      const x = e.clientX - rect.left
      return Math.round(clamp(x / getTimelinePxPerFrame(), 0, timeline.durationFrames - 1))
    }
    ruler.addEventListener('pointerdown', (e) => {
      rulerDrag = true
      setPlaying(false)
      setFrame(frameFromRuler(e))
      ruler.setPointerCapture?.(e.pointerId)
    })
    ruler.addEventListener('pointermove', (e) => { if (rulerDrag) setFrame(frameFromRuler(e)) })
    ruler.addEventListener('pointerup', () => { rulerDrag = false })

    // Sync header scroll with lanes scroll
    $('tlScroll').addEventListener('scroll', () => {
      $('tlTrackHeaders').querySelectorAll('.tl-track-head').forEach(() => {})
      const headerList = $('tlTrackHeaders')
      headerList.scrollTop = $('tlScroll').scrollTop
    })

    // Timeline Zoom
    $('tlZoom').oninput = (e) => {
      timelineZoom = Number(e.target.value)
      renderTimeline()
    }
    $('tlFitBtn').onclick = () => {
      timelineZoom = 1
      $('tlZoom').value = '1'
      $('tlScroll').scrollLeft = 0
      renderTimeline()
    }

    // Split / Insert / Delete keyframe helpers
    function insertKeyframeAt(f, customPose = null) {
      const idx = data.shots.findIndex((s) => f > s.start + 4 && f < s.end - 4)
      if (idx < 0) {
        toast('请在某个镜头内部（距首尾至少 4 帧）插入关键帧')
        return false
      }
      pushUndo()
      const s = data.shots[idx]
      const ev = evaluateDirectorCamera(f, data.shots)
      const posePos = customPose ? customPose.pos.map(r2) : ev.pos.map(r2)
      const poseTgt = customPose ? customPose.tgt.map(r2) : ev.target.map(r2)
      const right = {
        ...clone(s),
        id: `shot_${Date.now()}`,
        label: `${s.label}*`,
        start: f,
        posA: [...posePos],
        tgtA: [...poseTgt],
        easing: 'smooth',
        bezier: [0.42, 0, 0.58, 1]
      }
      s.end = f - 1
      s.posB = [...posePos]
      s.tgtB = [...poseTgt]
      data.shots.splice(idx + 1, 0, right)
      selectedShotId = right.id
      camDirty = false
      updateCamEditBar()
      persist(); syncShotInspector(); renderTimeline(); drawSpeedGraph(f); drawBezierGraph(f); requestRedraw()
      toast(`已在 F${f} 插入关键帧`)
      return true
    }

    function deleteKeyframe(shotId = selectedShotId) {
      if (data.shots.length <= 1) {
        toast('至少保留一个镜头（最后一个关键帧无法删除）')
        return
      }
      const idx = data.shots.findIndex((s) => s.id === shotId)
      if (idx < 0) {
        toast('请先点击选中一个关键帧或镜头')
        return
      }
      pushUndo()
      const removedLabel = data.shots[idx].label
      const removedStart = data.shots[idx].start
      const removedEnd = data.shots[idx].end
      // 直接删除并保留空档：后面的镜头绝不自动向前补位，前面的也不拉长！
      data.shots.splice(idx, 1)
      selectedShotId = data.shots[Math.min(idx, data.shots.length - 1)]?.id ?? null
      persist(); syncShotInspector(); renderTimeline(); drawSpeedGraph(getState().frame); drawBezierGraph(getState().frame); requestRedraw()
      toast(`已删除「${removedLabel}」(F${removedStart}-${removedEnd})，已保留空档不自动补位`)
    }

    $('splitShotBtn').onclick = () => insertKeyframeAt(getState().frame)
    $('mergeShotBtn').onclick = () => deleteKeyframe(selectedShotId)

    // Director camera direct edit bar & auto-sync toggle
    const updateCamEditBar = () => {
      const bar = $('camEditBar')
      const { stage, freeCam } = getState()
      if (!bar) return
      bar.hidden = !(camDirty && !freeCam && (stage === 'animation' || stage === 'final'))
    }
    const commitPoseToShot = (mode) => {
      const shot = curShot() ?? data.shots.find((s) => getState().frame >= s.start && getState().frame <= s.end)
      if (!shot) return
      const { pos, tgt } = getOrbitPose()
      if (mode === 'split') {
        insertKeyframeAt(getState().frame, { pos, tgt })
        return
      }
      pushUndo()
      if (mode === 'start') {
        shot.posA = pos.map(r2)
        shot.tgtA = tgt.map(r2)
        toast(`已将当前机位写入「${shot.label}」起点`)
      } else {
        shot.posB = pos.map(r2)
        shot.tgtB = tgt.map(r2)
        toast(`已将当前机位写入「${shot.label}」终点`)
      }
      camDirty = false
      updateCamEditBar()
      persist(); syncShotInspector(); drawSpeedGraph(getState().frame); drawBezierGraph(getState().frame); requestRedraw()
    }
    $('autoSyncCamBtn').onclick = (e) => {
      autoSyncCam = !autoSyncCam
      e.currentTarget.classList.toggle('active', autoSyncCam)
      toast(autoSyncCam ? '已开启：拖动导演机位将实时同步到最近关键帧' : '已关闭自动同步，拖动后可手动写入起点/终点/新关键帧')
    }
    $('applyToStartBtn').onclick = () => commitPoseToShot('start')
    $('applyToEndBtn').onclick = () => commitPoseToShot('end')
    $('insertKfHereBtn').onclick = () => commitPoseToShot('split')
    $('revertDirCamBtn').onclick = () => {
      camDirty = false
      updateCamEditBar()
      requestRedraw()
      toast('已复原到当前轨道导演机位')
    }

    // Undo & Reset
    $('undoBtn').onclick = () => {
      if (!undoStack.length) return
      data = undoStack.pop()
      if (!Array.isArray(data.lights)) data.lights = getDefaultLightActors()
      if (!data.post) data.post = clone(DEFAULT_POST)
      if (!data.lights.some((x) => x.id === selectedLightId)) selectedLightId = data.lights[0]?.id ?? null
      updateUndoBtn()
      persist()
      applyLighting()
      syncLightingUI()
      syncShotInspector()
      syncSubtitleInspector()
      renderFxToggleList()
      renderTimeline()
      drawSpeedGraph(getState().frame)
      drawBezierGraph(getState().frame)
      requestRedraw()
      toast('已撤销上一步编辑')
    }
    $('resetEditsBtn').onclick = () => {
      if (!window.confirm('恢复默认灯光、运镜、字幕与特效时间线？当前本地编辑将被覆盖。')) return
      pushUndo()
      data = getDefaultStudioData()
      data.lights = getDefaultLightActors()
      data.post = clone(DEFAULT_POST)
      selectedLightId = data.lights[0]?.id ?? null
      selectedShotId = data.shots[0]?.id ?? null
      selectedSubId = data.subtitles[0]?.id ?? null
      localStorage.removeItem(STORAGE_KEY)
      persist()
      applyLighting()
      syncLightingUI()
      syncShotInspector()
      syncSubtitleInspector()
      renderFxToggleList()
      renderTimeline()
      drawSpeedGraph(getState().frame)
      drawBezierGraph(getState().frame)
      requestRedraw()
      toast('已恢复默认灯光、运镜与字幕')
    }

    // Transport prev/next shot
    $('rewindBtn').onclick = () => { setPlaying(false); setFrame(0) }
    $('prevShotBtn').onclick = () => {
      setPlaying(false)
      const f = getState().frame
      const prev = [...(ctx.hasAnimation ? data.shots : timeline.segments)].reverse().find((s) => s.start < f - 1)
      setFrame(prev ? prev.start : 0)
    }
    $('nextShotBtn').onclick = () => {
      setPlaying(false)
      const f = getState().frame
      const next = (ctx.hasAnimation ? data.shots : timeline.segments).find((s) => s.start > f)
      if (next) setFrame(next.start)
    }

    // Resizable bottom dock
    const resizer = $('dockResizer')
    const dock = $('timelineDock')
    resizer.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      const startY = e.clientY
      const startH = dock.getBoundingClientRect().height
      const onMove = (ev) => {
        const nh = clamp(startH + (startY - ev.clientY), 130, Math.round(window.innerHeight * 0.52))
        dock.style.height = `${nh}px`
      }
      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        renderTimeline()
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    })

    // JSON Export modal
    $('exportJsonBtn').onclick = () => {
      $('exportJsonText').value = JSON.stringify(data, null, 2)
      $('exportModal').hidden = false
    }
    $('closeModalBtn').onclick = () => { $('exportModal').hidden = true }
    $('copyJsonBtn').onclick = async () => {
      try {
        await navigator.clipboard.writeText($('exportJsonText').value)
        toast('已复制 JSON 到剪贴板！')
      } catch {
        toast('复制失败，请手动全选复制')
      }
    }
    $('downloadJsonBtn').onclick = () => {
      const blob = new Blob([$('exportJsonText').value], { type: 'application/json' })
      const a = document.createElement('a')
      a.download = filePrefix + '-motion.json'
      a.href = URL.createObjectURL(blob)
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 20000)
    }

    // Keyboard shortcut Ctrl+Z / F / Delete
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        $('undoBtn').click()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        deleteKeyframe(selectedShotId)
      } else if (e.key.toLowerCase() === 'f') {
        const { stage, freeCam } = getState()
        if (stage === 'animation' || stage === 'final') {
          setFreeCam(!freeCam)
          requestRedraw()
        }
      }
    })

    window.addEventListener('resize', () => {
      renderTimeline()
      drawSpeedGraph(getState().frame)
      drawBezierGraph(getState().frame)
    })
  }

  // ==================== Public Hook for main.js ====================
  function onDirectorCameraEdited(pos, tgt) {
    const f = getState().frame
    const shot = data.shots.find((s) => f >= s.start && f <= s.end) ?? data.shots.find((s) => s.id === selectedShotId)
    if (shot) selectedShotId = shot.id
    if (autoSyncCam && shot) {
      const mid = (shot.start + shot.end) * 0.5
      if (f <= mid) {
        shot.posA = pos.map(r2)
        shot.tgtA = tgt.map(r2)
      } else {
        shot.posB = pos.map(r2)
        shot.tgtB = tgt.map(r2)
      }
      camDirty = false
      setActiveShots(data.shots)
      rebuildCurveCache()
      rebuild3DOverlayPath()
      syncShotInspector()
      drawSpeedGraph(f)
      drawBezierGraph(f)
    } else {
      camDirty = true
    }
    const bar = $('camEditBar')
    if (bar) bar.hidden = !camDirty || getState().freeCam
    $('vpPos').textContent = `${pos[0].toFixed(2)}, ${pos[1].toFixed(2)}, ${pos[2].toFixed(2)}`
  }

  function clearDirectorDirty() {
    camDirty = false
    const bar = $('camEditBar')
    if (bar) bar.hidden = true
  }

  function isDirectorDirty() {
    return camDirty && !autoSyncCam
  }

  function finishDirectorCameraDrag() {
    if (autoSyncCam) persist()
  }

  function onFrameUpdate(frame, { isExporting = false } = {}) {
    applyVisibilityLayers(isExporting)
    if (!isExporting) {
      updateFrustumGizmo(frame)
      drawGuidesOverlay(false)
    } else {
      drawGuidesOverlay(true)
    }
    if (isExporting) return

    const ev = evaluateDirectorCamera(frame, data.shots)
    const inspecting = !['animation', 'final'].includes(getState().stage) || getState().freeCam
    if (inspecting) {
      $('vpPos').textContent = getOrbitPose().pos.map(n => n.toFixed(2)).join(', ')
      $('hudMode').textContent = '自由视角'
    }
    if (!uiDirty && frame === lastUiFrame && getState().freeCam === lastUiFreeCam) return
    uiDirty = false
    lastUiFrame = frame
    lastUiFreeCam = getState().freeCam

    const sample = curveSamples.reduce((best, cur) => (Math.abs(cur.frame - frame) < Math.abs(best.frame - frame) ? cur : best), curveSamples[0])
    const spd = sample ? sample.posSpeed : 0

    // Telemetry updates
    const shotName = ev.shot?.label ?? (ctx.hasAnimation ? '空档（保持机位）' :
      timeline.segments?.find(s => s.start <= frame && s.end >= frame)?.label ?? '场景审阅')
    $('vpShot').textContent = shotName
    $('activeShotPill').textContent = shotName
    if (!camDirty && !inspecting) $('vpPos').textContent = `${ev.pos[0].toFixed(2)}, ${ev.pos[1].toFixed(2)}, ${ev.pos[2].toFixed(2)}`
    $('vpSpeed').textContent = `${spd.toFixed(2)} m/s`
    $('vpFov').textContent = `${Math.round(ev.fov)}°`
    $('hudEase').textContent = ev.shot?.easing ?? 'smooth'
    if (!inspecting) $('hudMode').textContent = getState().freeCam ? '自由视角（观察运镜轨）' : camDirty ? '导演镜头（已手动微调）' : '导演镜头（可拖动/WASD）'
    $('frameInfo').textContent = `${fmtTc(frame)} · F ${String(frame).padStart(3, '0')}/${timeline.durationFrames - 1}`

    updatePlayhead(frame)
    drawSpeedGraph(frame)
    drawBezierGraph(frame)
    updateActorTelemetry()
  }

  function getDrawOptions() {
    return {
      layers: {
        vignette: layers.vignette,
        letterbox: layers.letterbox,
        vfx: layers.vfx,
        subtitles: layers.subtitles
      },
      subtitles: data.subtitles,
      fxEvents: data.fxEvents
    }
  }

  function getShots() {
    return data.shots
  }

  document.querySelector('.tl-ruler-corner').textContent = 'TRACKS · ' + timeline.fps + 'fps'
  for (const id of ['shotStartIn','subStartIn']) $(id).max = timeline.durationFrames - 2
  for (const id of ['shotEndIn','subEndIn']) $(id).max = timeline.durationFrames - 1
  if (!ctx.hasAnimation) {
    for (const id of ['playBtn','loopBtn','speedSelect','splitShotBtn','mergeShotBtn','autoSyncCamBtn','togglePathBtn']) $(id).disabled = true
    document.querySelectorAll('#itabCurves input, #itabCurves button, #itabCurves select').forEach(el => el.disabled = true)
    for (const [id, dir] of [['prevShotBtn', -1], ['nextShotBtn', 1]]) {
      $(id).title = dir < 0 ? '上一段' : '下一段'
    }
  }
  // Initialize!
  populateEasingOptions()
  rebuildCurveCache()
  rebuild3DOverlayPath()
  renderAllLayerPanels()
  renderFxToggleList()
  renderTrackHeaders()
  syncOverlayToggles()
  syncShotInspector()
  syncSubtitleInspector()
  applyLighting()
  syncLightingUI()
  bindEvents()
  renderTimeline()

  return {
    onFrameUpdate,
    onDirectorCameraEdited,
    finishDirectorCameraDrag,
    clearDirectorDirty,
    isDirectorDirty,
    applyLighting,
    getPostGrade,
    onStageChanged,
    getDrawOptions,
    getShots,
    applyVisibilityLayers,
    drawGuidesOverlay,
    renderTimeline,
    refreshAudioWave: () => { cachedWave = null; renderTimeline() }
  }
}
