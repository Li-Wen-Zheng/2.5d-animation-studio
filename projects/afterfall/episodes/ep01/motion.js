/**
 * Step 4b（全面重写版）：全角色独立动作、迈腿走步、表情切换、运镜与特效
 * --------------------------------------------------
 * 1. 每个角色全部独立控制：双腿绕髋关节真正前后迈步（legLRot / legRRot）、
 *    双臂绕肩关节摆动/捂头/举卡/挥杆、头部低抬头/歪头抽搐、多表情行瞬切！
 * 2. 感染者从正常人类（human）-> 半异变抽搐（twitch）-> 暴起幽绿嘶吼（rage）反转拉满！
 * 3. 15 名避难群像全部独立呼吸/眨眼/惊慌迈腿逃避/转头审视男主。
 * 4. 严格按 camera-plan.md：0A 俯瞰防空洞 -> 0B 给到男主 -> 片段 1~5。
 */

export const timeline = {
  fps: 24,
  durationFrames: 1152, // 48 秒
  segments: [
    { start: 0, end: 95, label: '0A 俯瞰防空洞' },
    { start: 96, end: 167, label: '0B 给到男主' },
    { start: 168, end: 311, label: '1 警报苏醒' },
    { start: 312, end: 527, label: '2 人群异样' },
    { start: 528, end: 743, label: '3 门外与洞内' },
    { start: 744, end: 971, label: '4 失控与本能' },
    { start: 972, end: 1151, label: '5 别信任何人' }
  ]
}

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (u) => {
  const t = clamp(u, 0, 1)
  return t * t * (3 - 2 * t)
}
const easeOutCubic = (u) => {
  const t = clamp(u, 0, 1)
  return 1 - Math.pow(1 - t, 3)
}
const easeInCubic = (u) => {
  const t = clamp(u, 0, 1)
  return t * t * t
}
const easeInOutQuad = (u) => {
  const t = clamp(u, 0, 1)
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
}
const easeOutQuart = (u) => {
  const t = clamp(u, 0, 1)
  return 1 - Math.pow(1 - t, 4)
}
const easeInOutCubic = (u) => {
  const t = clamp(u, 0, 1)
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

// 求解三次贝塞尔 y(x)（用于自定义速度曲线手柄）
function cubicBezierAt(t, p0, p1, p2, p3) {
  const mt = 1 - t
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3
}
function evalCubicBezier(u, bx1, by1, bx2, by2) {
  const x = clamp(u, 0, 1)
  if (x <= 0 || x >= 1) return x
  let lo = 0
  let hi = 1
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) * 0.5
    const mx = cubicBezierAt(mid, 0, bx1, bx2, 1)
    if (mx < x) lo = mid
    else hi = mid
  }
  return cubicBezierAt((lo + hi) * 0.5, 0, by1, by2, 1)
}

export const EASING_PRESETS = {
  linear: { label: '线性 Linear', bezier: [0, 0, 1, 1] },
  smooth: { label: '平滑 Smoothstep', bezier: [0.42, 0, 0.58, 1] },
  easeInOutQuad: { label: '缓入缓出 Quad', bezier: [0.45, 0, 0.55, 1] },
  easeInOutCubic: { label: '电影缓动 Cubic', bezier: [0.65, 0, 0.35, 1] },
  easeOutCubic: { label: '快进慢停 EaseOut', bezier: [0.33, 1, 0.68, 1] },
  easeInCubic: { label: '慢进快出 EaseIn', bezier: [0.32, 0, 0.67, 0] },
  easeOutQuart: { label: '急刹 EaseOutQuart', bezier: [0.25, 1, 0.5, 1] },
  custom: { label: '自定义 Bezier', bezier: [0.42, 0, 0.58, 1] }
}

export function evaluateEasing(u, name = 'smooth', bezier = null) {
  const t = clamp(u, 0, 1)
  if (name === 'custom' && Array.isArray(bezier) && bezier.length === 4) {
    return evalCubicBezier(t, bezier[0], bezier[1], bezier[2], bezier[3])
  }
  switch (name) {
    case 'linear': return t
    case 'easeOutCubic': return easeOutCubic(t)
    case 'easeInCubic': return easeInCubic(t)
    case 'easeInOutQuad': return easeInOutQuad(t)
    case 'easeInOutCubic': return easeInOutCubic(t)
    case 'easeOutQuart': return easeOutQuart(t)
    case 'smooth':
    default: return smooth(t)
  }
}

// ==================================================
// 可编辑的默认运镜 / 字幕 / 特效 / 动作轨道数据
// ==================================================
export const DEFAULT_CAMERA_SHOTS = [
  {
    id: 'shot_0a', label: '0A 俯瞰防空洞', start: 0, end: 95, color: '#5ee0d4',
    posA: [0.0, 4.25, 7.65], posB: [0.0, 3.25, 5.45],
    tgtA: [0.0, 0.85, -4.6], tgtB: [0.0, 1.05, -5.8],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0, shakeRange: null, fov: 40, handheld: 0
  },
  {
    id: 'shot_0b', label: '0B 给到男主', start: 96, end: 167, color: '#4dc2e0',
    posA: [0.45, 1.48, 4.45], posB: [-0.28, 1.38, 3.85],
    tgtA: [-0.95, 1.06, 2.35], tgtB: [-0.95, 1.18, 2.35],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0, shakeRange: null, fov: 40, handheld: 0
  },
  {
    id: 'shot_1', label: '1 警报苏醒', start: 168, end: 311, color: '#f5a65b',
    posA: [-0.15, 1.42, 4.15], posB: [0.55, 1.46, 3.95],
    tgtA: [-0.95, 1.24, 2.35], tgtB: [-0.95, 1.28, 2.35],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0, shakeRange: null, fov: 40, handheld: 1
  },
  {
    id: 'shot_2a', label: '2A 穿过人群', start: 312, end: 419, color: '#f2c85b',
    posA: [0.85, 1.62, 3.2], posB: [0.55, 1.52, -0.35],
    tgtA: [-0.85, 1.22, 1.4], tgtB: [-0.58, 1.22, -2.2],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0, shakeRange: null, fov: 40, handheld: 0
  },
  {
    id: 'shot_2b', label: '2B 值守员盯视', start: 420, end: 475, color: '#e8b648',
    posA: [-1.0, 1.58, -3.55], posB: [-1.35, 1.54, -3.95],
    tgtA: [-2.75, 1.38, -5.6], tgtB: [-2.75, 1.4, -5.6],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0, shakeRange: null, fov: 38, handheld: 0
  },
  {
    id: 'shot_2c', label: '2C 男主警觉', start: 476, end: 527, color: '#d99b3d',
    posA: [0.65, 1.46, -0.75], posB: [0.42, 1.44, -0.95],
    tgtA: [-0.58, 1.32, -1.85], tgtB: [-0.58, 1.32, -1.85],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0, shakeRange: null, fov: 38, handheld: 0
  },
  {
    id: 'shot_3a', label: '3A 门震远望', start: 528, end: 635, color: '#ff7d66',
    posA: [-0.15, 1.72, -1.2], posB: [0.05, 1.68, -2.4],
    tgtA: [0.0, 1.55, -12.6], tgtB: [0.0, 1.55, -12.6],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0.24, shakeRange: [540, 562], fov: 42, handheld: 0
  },
  {
    id: 'shot_3b', label: '3B 察觉异变', start: 636, end: 743, color: '#68e89e',
    posA: [0.25, 1.52, -1.55], posB: [0.85, 1.48, -2.35],
    tgtA: [2.08, 1.22, -3.4], tgtB: [2.08, 1.3, -3.4],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0, shakeRange: null, fov: 40, handheld: 0
  },
  {
    id: 'shot_4a', label: '4A 暴起侧闪', start: 744, end: 851, color: '#ff5c72',
    posA: [-0.95, 1.62, 1.35], posB: [-0.45, 1.48, 0.35],
    tgtA: [0.85, 1.15, -2.5], tgtB: [0.65, 1.18, -2.2],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0.14, shakeRange: null, fov: 44, handheld: 0
  },
  {
    id: 'shot_4b', label: '4B 格挡踢栏', start: 852, end: 971, color: '#ff8a5b',
    posA: [-0.55, 1.48, 0.45], posB: [0.25, 1.58, 0.95],
    tgtA: [1.4, 1.15, -2.45], tgtB: [2.15, 1.15, -2.65],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0.28, shakeRange: [858, 872], fov: 42, handheld: 0
  },
  {
    id: 'shot_5a', label: '5A 环视众人', start: 972, end: 1060, color: '#a58cff',
    posA: [-0.15, 1.56, 1.15], posB: [0.25, 1.95, 4.1],
    tgtA: [0.55, 1.2, -2.4], tgtB: [0.15, 1.28, -2.8],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0, shakeRange: null, fov: 40, handheld: 0
  },
  {
    id: 'shot_5b', label: '5B 门禁卡特写', start: 1061, end: 1151, color: '#7e6bff',
    posA: [0.15, 1.44, 0.55], posB: [0.15, 1.42, 0.05],
    tgtA: [0.15, 1.26, -1.65], tgtB: [0.15, 1.28, -1.65],
    easing: 'smooth', bezier: [0.42, 0, 0.58, 1], shake: 0, shakeRange: null, fov: 38, handheld: 0
  }
]

export const DEFAULT_SUBTITLES = [
  { id: 'sub_1', start: 178, end: 306, text: '好吵……头好疼。这是防空洞？……等等，我是谁？', highlightWord: '我是谁？', accent: '#f59c4d' },
  { id: 'sub_2', start: 395, end: 522, text: '没有一张熟悉的脸……不对，那个值守员，刚在看我的手环。', highlightWord: '看我的手环', accent: '#f5c458' },
  { id: 'sub_3', start: 560, end: 632, text: '外面到底发生了什么……', highlightWord: '', accent: '#e8f0f2' },
  { id: 'sub_4', start: 668, end: 740, text: '等等，那边那个人——他的眼睛……', highlightWord: '他的眼睛', accent: '#76ff9e' },
  { id: 'sub_5', start: 896, end: 968, text: '身体……自己动起来了？！我以前……到底是谁？', highlightWord: '自己动起来了？！', accent: '#f59c4d' },
  { id: 'sub_6', start: 1062, end: 1122, text: '这张卡背面的字……是我自己的笔迹。', highlightWord: '我自己的笔迹', accent: '#ff6d5c' }
]

export const DEFAULT_FX_EVENTS = [
  { id: 'fx_red', label: '红闪警报', start: 538, end: 575, color: '#ff5252', enabled: true },
  { id: 'fx_green', label: '异变绿光', start: 694, end: 740, color: '#5ef28f', enabled: true },
  { id: 'fx_speed', label: '速度线', start: 752, end: 858, color: '#a8d8ff', enabled: true },
  { id: 'fx_hitstop', label: 'Hitstop 顿帧', start: 859, end: 864, color: '#ffe082', enabled: true },
  { id: 'fx_sparks', label: '格挡火花', start: 860, end: 886, color: '#ffaa55', enabled: true },
  { id: 'fx_card', label: '门禁卡翻面', start: 1061, end: 1122, color: '#d45d66', enabled: true },
  { id: 'fx_end', label: '片尾标题卡', start: 1123, end: 1151, color: '#8ab8a8', enabled: true }
]

export const DEFAULT_ACTION_BEATS = [
  { id: 'act_h0', track: 'hero', label: '蹲伏捂头', start: 0, end: 95, color: '#f5a65b' },
  { id: 'act_h1', track: 'hero', label: '抬头起身', start: 96, end: 167, color: '#f5a65b' },
  { id: 'act_h2', track: 'hero', label: '看07手环', start: 168, end: 311, color: '#f5a65b' },
  { id: 'act_h3', track: 'hero', label: '迈步穿人群', start: 312, end: 419, color: '#ee8838' },
  { id: 'act_h4', track: 'hero', label: '停步警觉', start: 420, end: 527, color: '#f5a65b' },
  { id: 'act_h5', track: 'hero', label: '震门护身', start: 528, end: 635, color: '#f5a65b' },
  { id: 'act_h6', track: 'hero', label: '盯感染者', start: 636, end: 743, color: '#f5a65b' },
  { id: 'act_h7', track: 'hero', label: '举杆侧闪', start: 744, end: 851, color: '#ff7043' },
  { id: 'act_h8', track: 'hero', label: '格挡/踹栏', start: 852, end: 971, color: '#ff5252' },
  { id: 'act_h9', track: 'hero', label: '翻看门禁卡', start: 972, end: 1151, color: '#a58cff' },
  { id: 'act_i0', track: 'infected', label: 'human 伪装', start: 0, end: 635, color: '#7d8f82' },
  { id: 'act_i1', track: 'infected', label: 'twitch 抽搐', start: 636, end: 695, color: '#52c47d' },
  { id: 'act_i2', track: 'infected', label: 'rage 暴起扑冲', start: 696, end: 859, color: '#ff5252' },
  { id: 'act_i3', track: 'infected', label: '震退入笼', start: 860, end: 924, color: '#e67e22' },
  { id: 'act_i4', track: 'infected', label: '拍打铁网', start: 925, end: 1151, color: '#68e89e' }
]

const cloneDeep = (v) => JSON.parse(JSON.stringify(v))

export function getDefaultStudioData() {
  return {
    shots: cloneDeep(DEFAULT_CAMERA_SHOTS),
    subtitles: cloneDeep(DEFAULT_SUBTITLES),
    fxEvents: cloneDeep(DEFAULT_FX_EVENTS)
  }
}

let activeShots = DEFAULT_CAMERA_SHOTS

export function setActiveShots(shots) {
  activeShots = Array.isArray(shots) && shots.length ? shots : DEFAULT_CAMERA_SHOTS
}

export function getActiveShots() {
  return activeShots
}

export function findShotAtFrame(frame, shots = activeShots) {
  const sorted = [...shots].sort((a, b) => a.start - b.start)
  for (const s of sorted) {
    if (frame >= s.start && frame <= s.end) return s
  }
  return null
}

export function evaluateDirectorCamera(frame, shots = activeShots) {
  const f = clamp(frame, 0, timeline.durationFrames - 1)
  const sorted = [...shots].sort((a, b) => a.start - b.start)
  const shot = sorted.find((s) => f >= s.start && f <= s.end) ?? null
  if (!shot) {
    // 处于已删除的空档区间：保持上一镜头终点机位（若在首镜头前则保持下一镜头起点机位），不自动补齐！
    const prev = [...sorted].reverse().find((s) => s.end < f)
    const next = sorted.find((s) => s.start > f)
    if (prev) {
      return {
        shot: null, inGap: true, pos: [...prev.posB], target: [...prev.tgtB], fov: prev.fov ?? 40,
        u: 1, eased: 1, shakeAmp: 0, handheld: 0
      }
    }
    if (next) {
      return {
        shot: null, inGap: true, pos: [...next.posA], target: [...next.tgtA], fov: next.fov ?? 40,
        u: 0, eased: 0, shakeAmp: 0, handheld: 0
      }
    }
    return {
      shot: null, inGap: true, pos: [0, 2, 6], target: [0, 1.2, 0], fov: 40,
      u: 0, eased: 0, shakeAmp: 0, handheld: 0
    }
  }
  const u = segT(f, shot.start, shot.end)
  const s = evaluateEasing(u, shot.easing, shot.bezier)
  const pos = [
    lerp(shot.posA[0], shot.posB[0], s),
    lerp(shot.posA[1], shot.posB[1], s),
    lerp(shot.posA[2], shot.posB[2], s)
  ]
  const target = [
    lerp(shot.tgtA[0], shot.tgtB[0], s),
    lerp(shot.tgtA[1], shot.tgtB[1], s),
    lerp(shot.tgtA[2], shot.tgtB[2], s)
  ]
  let shakeAmp = 0
  if (shot.shake > 0) {
    if (Array.isArray(shot.shakeRange) && shot.shakeRange.length === 2) {
      const [rs, re] = shot.shakeRange
      if (f >= rs && f <= re) shakeAmp = shot.shake * (1 - segT(f, rs, re))
    } else {
      shakeAmp = shot.shake
    }
  }
  return {
    shot, pos, target, fov: shot.fov ?? 40, u, eased: s,
    shakeAmp, handheld: shot.handheld ?? 0
  }
}

/** 采样全片或单镜头运镜路径与线速度（m/s） */
export function sampleCameraCurve(shots = activeShots, frameStep = 2) {
  const total = timeline.durationFrames
  const fps = timeline.fps
  const samples = []
  let prevPos = null
  let prevTgt = null
  let prevFrame = 0

  for (let f = 0; f < total; f += frameStep) {
    const ev = evaluateDirectorCamera(f, shots)
    const dt = Math.max(1 / fps, (f - prevFrame) / fps)
    let posSpeed = 0
    let tgtSpeed = 0
    let cut = false
    if (prevPos && prevFrame !== f) {
      const prevShot = samples[samples.length - 1]?.shotId
      if (ev.inGap || prevShot !== (ev.shot?.id ?? '')) {
        cut = true
      } else {
        const dx = ev.pos[0] - prevPos[0]
        const dy = ev.pos[1] - prevPos[1]
        const dz = ev.pos[2] - prevPos[2]
        posSpeed = Math.hypot(dx, dy, dz) / dt
        const tx = ev.target[0] - prevTgt[0]
        const ty = ev.target[1] - prevTgt[1]
        const tz = ev.target[2] - prevTgt[2]
        tgtSpeed = Math.hypot(tx, ty, tz) / dt
      }
    }
    samples.push({
      frame: f,
      shotId: ev.shot?.id ?? '',
      color: ev.shot?.color ?? '#5ee0d4',
      pos: ev.pos,
      target: ev.target,
      fov: ev.fov,
      posSpeed,
      tgtSpeed,
      cut
    })
    prevPos = ev.pos
    prevTgt = ev.target
    prevFrame = f
  }
  return samples
}

const segT = (frame, start, end) => clamp((frame - start) / Math.max(1, end - start), 0, 1)
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}
const isBlinking = (f, seed = 0) => {
  const period = 72 + (seed % 37)
  const ph = (f + seed * 19) % period
  return ph >= 0 && ph <= 3
}

function setCameraLerp(camera, posA, posB, tgtA, tgtB, t) {
  const s = smooth(t)
  camera.position.set(lerp(posA[0], posB[0], s), lerp(posA[1], posB[1], s), lerp(posA[2], posB[2], s))
  camera.lookAt(lerp(tgtA[0], tgtB[0], s), lerp(tgtA[1], tgtB[1], s), lerp(tgtA[2], tgtB[2], s))
}

function applyShake(camera, frame, amp) {
  if (amp <= 0.001) return
  camera.position.x += (hash(frame * 1.7) - 0.5) * amp
  camera.position.y += (hash(frame * 2.3 + 11) - 0.5) * amp * 0.75
}

// 通用自然走步/奔跑腿臂循环
function walkCycle(tSec, freq = 6.2, amp = 0.42) {
  const s = Math.sin(tSec * freq)
  return {
    legLRot: s * amp,
    legRRot: -s * amp,
    armLRot: -s * amp * 0.85 + 0.08,
    armRRot: s * amp * 0.85 - 0.08,
    stepHop: Math.abs(Math.cos(tSec * freq)) * 0.045
  }
}

export function sampleMotion(frame, actorsBundle, camera, { useDirectorCamera = true, sceneBundle = null, studioShots = null } = {}) {
  const f = frame
  // 片段 4B 格挡顿挫定帧（Hitstop 3 帧：860~863）
  const effF = f >= 861 && f <= 863 ? 860 : f
  const tSec = effF / timeline.fps

  const byId = actorsBundle.byId
  const hero = byId.hero
  const guardA = byId.guard_a
  const guardB = byId.guard_b
  const infected = byId.infected

  // ==================================================
  // 1. 失忆男主（hero）完全独立动作、迈腿、道具与表情！
  // ==================================================
  if (hero) {
    let x = -0.95; let y = 0; let z = 2.35; let yaw = 0.0
    let crouch = 0; let tilt = 0; let bob = Math.sin(tSec * 2.4) * 3
    let legL = 0; let legR = 0; let armL = 0.14; let armR = -0.14
    let headRot = 0; let headY = 0
    let expr = isBlinking(effF, 7) ? 'blink' : 'confused'
    let holdPipe = false; let holdCard = false

    if (effF < 96) {
      // 0A 俯瞰：蹲伏低头喘息、右手捂头苏醒
      crouch = 0.72
      yaw = 0.3
      tilt = 0.12
      headRot = 0.18
      armR = -2.25
      armL = 0.55
      legL = -0.25; legR = 0.25
      expr = 'dread'
    } else if (effF < 168) {
      // 0B 给到男主：缓缓抬头起身、放下右手、迷茫眨眼
      const u = smooth(segT(effF, 96, 168))
      crouch = lerp(0.72, 0.08, u)
      tilt = lerp(0.12, 0.02, u)
      headRot = lerp(0.18, -0.04, u)
      armR = lerp(-2.25, -0.35, u)
      armL = lerp(0.55, 0.18, u)
      legL = lerp(-0.22, 0, u); legR = lerp(0.22, 0, u)
      yaw = lerp(0.3, -0.05, u)
      expr = u < 0.28 ? 'blink' : 'confused'
    } else if (effF < 312) {
      // 1 警报苏醒：站起小步调整重心、左顾右盼看手环
      const u = segT(effF, 168, 312)
      crouch = lerp(0.08, 0, smooth(u * 2))
      if (u < 0.35) {
        yaw = lerp(-0.05, -0.82, smooth(u / 0.35))
        headRot = -0.06
        armR = -0.65 // 抬手看腕上 07 断手环！
        expr = 'confused'
      } else if (u < 0.7) {
        const wc = walkCycle(tSec, 4.5, 0.22)
        legL = wc.legLRot; legR = wc.legRRot
        yaw = lerp(-0.82, 0.85, smooth((u - 0.35) / 0.35))
        armR = -0.28; armL = 0.24
        expr = isBlinking(effF, 3) ? 'blink' : 'alert'
      } else {
        yaw = lerp(0.85, 0.08, smooth((u - 0.7) / 0.3))
        armR = -0.2; armL = 0.15
        expr = 'confused'
      }
    } else if (effF < 420) {
      // 2A 穿过人群：真正大步迈腿向前走！
      const u = smooth(segT(effF, 312, 420))
      const wc = walkCycle(tSec, 6.6, 0.48)
      x = lerp(-0.95, -0.58, u)
      z = lerp(2.35, -1.85, u)
      y = wc.stepHop
      yaw = Math.PI - 0.12
      legL = wc.legLRot; legR = wc.legRRot
      armL = wc.armLRot; armR = wc.armRRot
      tilt = Math.sin(tSec * 6.6) * 0.03
      expr = isBlinking(effF, 5) ? 'blink' : 'alert'
    } else if (effF < 528) {
      // 2B 停步警觉盯向值守员 A！
      x = -0.58; z = -1.85
      yaw = -1.05
      headRot = -0.06
      armR = -0.3; armL = 0.22
      expr = 'alert'
    } else if (effF < 636) {
      // 3A 防爆门轰震：踉跄后退半步 + 双手微抬护身 + 惊愕！
      const u = segT(effF, 528, 575)
      x = -0.58; z = -1.85 + smooth(segT(effF, 540, 565)) * 0.25
      yaw = lerp(-1.05, Math.PI, smooth(u))
      if (effF >= 540 && effF <= 580) {
        crouch = 0.28
        legL = -0.28; legR = 0.34
        armL = 0.85; armR = -0.95
        tilt = -0.08
        expr = 'shock'
      } else {
        expr = 'alert'
      }
    } else if (effF < 744) {
      // 3B 察觉右侧感染者抽搐异变：凝重震骇！
      x = -0.58; z = -1.6
      yaw = lerp(Math.PI, 1.38, smooth(segT(effF, 636, 675)))
      legL = -0.14; legR = 0.14
      armL = 0.3; armR = -0.32
      expr = effF >= 685 ? 'dread' : 'alert'
    } else if (effF < 852) {
      // 4A 感染者暴起！男主大跨步敏捷侧闪、举起金属杆防卫！
      const u = easeOutCubic(segT(effF, 744, 840))
      const wc = walkCycle(tSec, 11.5, 0.56)
      x = lerp(-0.58, 0.35, u)
      z = lerp(-1.6, -2.05, u)
      y = u < 0.4 ? Math.sin((u / 0.4) * Math.PI) * 0.18 : wc.stepHop
      yaw = 1.52
      crouch = 0.22
      legL = wc.legLRot; legR = wc.legRRot
      armL = 0.55; armR = -1.55 // 举起金属杆！
      holdPipe = effF >= 785
      tilt = -0.1
      expr = 'fierce'
    } else if (effF < 972) {
      // 4B 格挡火花（860-863 Hitstop！）-> 右腿猛然踹出踢翻隔离栏 -> 跟进后撤喘息！
      const u = segT(effF, 852, 972)
      holdPipe = effF < 925
      if (effF < 872) {
        x = 0.35; z = -2.05; yaw = 1.55; crouch = 0.26
        legL = -0.34; legR = 0.38
        armL = 0.72; armR = -1.85 // 横杆格挡！
        tilt = -0.12
        expr = 'fierce'
      } else if (effF < 902) {
        // 右腿高抬猛踹隔离栏！
        const ku = segT(effF, 872, 902)
        const kick = Math.sin(ku * Math.PI)
        x = lerp(0.35, 1.15, easeOutCubic(ku))
        z = lerp(-2.05, -2.25, easeOutCubic(ku))
        yaw = 1.55
        legL = -0.25; legR = 0.95 * kick
        armL = 0.45; armR = -1.1
        tilt = -0.14 * kick
        expr = 'fierce'
      } else {
        // 缓步退回中央喘息
        const k = smooth(segT(effF, 902, 972))
        const wc = walkCycle(tSec, 5.5, 0.3)
        x = lerp(1.15, 0.15, k)
        z = lerp(-2.25, -1.65, k)
        yaw = lerp(1.55, 0.22, k)
        legL = wc.legLRot * (1 - k * 0.7)
        legR = wc.legRRot * (1 - k * 0.7)
        armL = 0.2; armR = -0.26
        bob = Math.sin(tSec * 8.5) * 5
        expr = 'dread'
      }
    } else {
      // 5 别信任何人：惊魂未定环视众人 -> 左臂举起暗红门禁卡翻看！
      x = 0.15; z = -1.65
      const u = segT(effF, 972, 1060)
      yaw = u < 0.5 ? lerp(0.22, -0.78, smooth(u / 0.5)) : lerp(-0.78, 0.05, smooth((u - 0.5) / 0.5))
      holdCard = effF >= 1045
      armL = holdCard ? -0.95 : 0.18
      armR = -0.18
      headRot = effF >= 1060 ? 0.12 : 0
      expr = effF >= 1045 ? 'dread' : isBlinking(effF, 11) ? 'blink' : 'alert'
    }

    hero.setPosition(x, y, z)
    hero.setPose({ worldYaw: yaw, crouch, bob, tilt, legLRot: legL, legRRot: legR, armLRot: armL, armRRot: armR, headRot, headY, expression: expr, holdPipe, holdCard })
  }

  // ==================================================
  // 2. 值守员 A（guard_a）：登记 -> 斜眼盯手环 -> 震门惊慌 -> 审视男主
  // ==================================================
  if (guardA) {
    let gaYaw = 0.55; let expr = isBlinking(effF, 21) ? 'blink' : 'neutral'
    let armL = 0.16; let armR = -0.58 + Math.sin(tSec * 2.2) * 0.08
    let legL = 0; let legR = 0; let headRot = 0
    if (effF >= 340 && effF < 528) {
      gaYaw = 0.92
      headRot = -0.05
      expr = 'suspicious' // 盯住男主手环！
    } else if (effF >= 528 && effF < 744) {
      gaYaw = 2.65
      armL = 0.55; armR = -0.95
      expr = 'panic'
      if (effF >= 540 && effF < 590) { const wc = walkCycle(tSec, 8.0, 0.25); legL = wc.legLRot; legR = wc.legRRot }
    } else if (effF >= 744) {
      gaYaw = 1.25
      expr = effF >= 972 ? 'suspicious' : 'panic'
      armR = -0.75
    }
    guardA.setPosition(-2.75, 0, -5.6)
    guardA.setPose({ worldYaw: gaYaw, bob: Math.sin(tSec * 2.0) * 2.5, legLRot: legL, legRRot: legR, armLRot: armL, armRRot: armR, headRot, expression: expr })
  }

  // ==================================================
  // 3. 值守员 B（guard_b）：门卫震门迈步急退、高举指挥棒警戒！
  // ==================================================
  if (guardB) {
    let gbZ = -9.8; let gbYaw = -0.45; let expr = isBlinking(effF, 29) ? 'blink' : 'neutral'
    let armR = -0.35 + Math.sin(tSec * 2.0) * 0.1; let armL = 0.14
    let legL = 0; let legR = 0
    if (effF >= 540 && effF < 610) {
      const u = smooth(segT(effF, 540, 595))
      const wc = walkCycle(tSec, 9.5, 0.42)
      gbZ = lerp(-9.8, -8.85, u)
      legL = wc.legLRot; legR = wc.legRRot
      armR = -1.65; armL = 0.65
      gbYaw = Math.PI - 0.25
      expr = 'panic'
    } else if (effF >= 610) {
      gbZ = -8.85
      gbYaw = effF >= 744 ? -0.35 : Math.PI - 0.25
      armR = -1.35 + Math.sin(tSec * 6.5) * 0.22 // 挥动红荧光棒警示！
      expr = effF >= 972 ? 'suspicious' : 'panic'
    }
    guardB.setPosition(1.35, 0, gbZ)
    guardB.setPose({ worldYaw: gbYaw, bob: Math.sin(tSec * 2.6) * 2.5, legLRot: legL, legRRot: legR, armLRot: armL, armRRot: armR, expression: expr })
  }

  // ==================================================
  // 4. 初变异感染者（infected）：human 伪装 -> twitch 抽搐 -> rage 暴起扑冲迈大步！
  // ==================================================
  if (infected) {
    let ix = 2.08; let iz = -3.4; let iy = 0; let iYaw = -1.35
    let crouch = 0; let tilt = 0; let headRot = 0; let expr = 'human'
    let legL = 0; let legR = 0; let armL = 0.12; let armR = -0.12

    if (effF < 636) {
      // 前期完全像正常受惊市民（无绿眼！伏笔拉满！）
      expr = 'human'
      crouch = 0.08
      armL = 0.25; armR = -0.35
    } else if (effF < 696) {
      // 突然蹲低剧烈抽搐，泛青绿微光
      expr = 'twitch'
      crouch = 0.48
      ix += (hash(effF * 3.1) - 0.5) * 0.09
      headRot = Math.sin(effF * 1.9) * 0.22
      tilt = Math.sin(effF * 1.6) * 0.09
      armL = 0.65; armR = -0.65
      iYaw = -0.8
    } else if (effF < 744) {
      // 猛然抬头！完全异变幽绿辐射瞳 + 张口嘶吼！
      expr = 'rage'
      crouch = 0.18
      headRot = -0.12
      iYaw = -1.55
      armL = 0.95; armR = -1.2
    } else if (effF < 860) {
      // 暴起疯狂迈大步扑冲！
      const u = easeOutCubic(segT(effF, 744, 855))
      const wc = walkCycle(tSec, 13.0, 0.62)
      ix = lerp(2.08, 0.92, u)
      iz = lerp(-3.4, -2.35, u)
      iy = wc.stepHop * 1.4
      iYaw = -1.55
      legL = wc.legLRot; legR = wc.legRRot
      armL = -1.35 + Math.sin(tSec * 12) * 0.2
      armR = -1.55 - Math.sin(tSec * 12) * 0.2 // 双臂前伸抓扑！
      tilt = -0.18
      expr = 'rage'
    } else if (effF < 925) {
      // 被金属杆格挡震退、跌退回铁网隔离区！
      const u = easeOutCubic(segT(effF, 864, 922))
      const wc = walkCycle(tSec, 10.0, 0.42)
      ix = lerp(0.92, 3.85, u)
      iz = lerp(-2.35, -3.15, u)
      iYaw = -1.45
      legL = -wc.legLRot; legR = -wc.legRRot
      armL = 0.85; armR = -0.85
      tilt = lerp(0.24, 0.08, u)
      expr = 'rage'
    } else {
      // 关入铁网后疯狂拍门抓挠！
      ix = 3.85 + Math.sin(tSec * 4.5) * 0.22
      iz = -3.15 + Math.cos(tSec * 3.2) * 0.16
      const wc = walkCycle(tSec, 6.0, 0.32)
      legL = wc.legLRot; legR = wc.legRRot
      armL = -1.2 + Math.sin(tSec * 11) * 0.45
      armR = -1.2 - Math.sin(tSec * 11) * 0.45
      headRot = Math.sin(tSec * 9) * 0.14
      iYaw = -1.55
      expr = 'rage'
    }

    infected.setPosition(ix, iy, iz)
    infected.setPose({ worldYaw: iYaw, crouch, tilt, bob: Math.sin(tSec * 6) * 3, legLRot: legL, legRRot: legR, armLRot: armL, armRRot: armR, headRot, expression: expr })
  }

  // ==================================================
  // 5. 15 名避难群像：每个都独立呼吸/眨眼/惊退迈腿/转头审视男主！
  // ==================================================
  actorsBundle.actors.forEach((a, i) => {
    if (a.spec.type !== 'crowd') return
    const [bx, by, bz] = a.spec.position
    let cx = bx; let cz = bz; let cy = by
    let yaw = a.spec.worldYaw ?? 0
    let bob = Math.sin(tSec * (1.7 + (i % 4) * 0.38) + i * 1.4) * 2.5
    let legL = 0; let legR = 0; let armL = 0.12; let armR = -0.12
    let headRot = Math.sin(tSec * 0.8 + i) * 0.04
    let expr = isBlinking(effF, i * 13) ? 'blink' : 'neutral'

    if (effF >= 540 && effF < 636) {
      // 防爆门轰震：集体惊恐缩肩微抖！
      expr = 'panic'
      bob += Math.sin(effF * 1.3 + i) * 5
      armL = 0.52; armR = -0.52
    }
    if (effF >= 744 && effF < 820) {
      // 感染者暴起：站姿市民真正迈腿向两侧墙边小跑退开！
      const u = smooth(segT(effF, 744, 808))
      const wc = walkCycle(tSec + i * 0.7, 9.5, 0.44)
      cx = bx + (bx < 0 ? -0.58 : 0.58) * u
      cy = a.spec.kind === 'sitting' ? 0 : wc.stepHop * (1 - u * 0.4)
      legL = wc.legLRot; legR = wc.legRRot
      armL = 0.75 + wc.armLRot * 0.5
      armR = -0.75 + wc.armRRot * 0.5
      yaw = bx < 0 ? -1.4 : 1.4
      expr = 'panic'
    } else if (effF >= 820 && effF < 972) {
      cx = bx + (bx < 0 ? -0.58 : 0.58)
      expr = 'panic'
      armL = 0.35; armR = -0.35
    } else if (effF >= 972) {
      // 片段 5：众人停步，纷纷转身冷冷盯着男主 [0.15, -1.65]！
      cx = bx + (bx < 0 ? -0.58 : 0.58)
      const lookHeroYaw = Math.atan2(0.15 - cx, -1.65 - cz)
      yaw = lerp(a.spec.worldYaw ?? 0, lookHeroYaw, smooth(segT(effF, 972, 1020)))
      expr = isBlinking(effF, i * 17) ? 'blink' : 'neutral'
    }

    a.setPosition(cx, cy, cz)
    a.setPose({ worldYaw: yaw, bob, legLRot: legL, legRRot: legR, armLRot: armL, armRRot: armR, headRot, expression: expr })
  })

  // ==================================================
  // 6. 3D 场景联动动画
  // ==================================================
  if (sceneBundle?.refs) {
    const r = sceneBundle.refs
    const alertFast = effF >= 538 && effF < 972
    const pulse = 0.5 + 0.5 * Math.sin(tSec * (alertFast ? 11.5 : 3.2))
    // 仅对 UE5 灯光管理器中处于开启且标记为 beacon 的发光点施加温和脉冲，物体本体保持零自发光
    sceneBundle.lightManager?.applyPulseMod?.({
      beaconPulse: alertFast ? (0.45 + pulse * 0.95) : (0.65 + pulse * 0.45)
    })
    if (r.outsideFog) {
      r.outsideFog.position.x = Math.sin(tSec * 0.35) * 1.4
      r.outsideFog.position.y = 1.15 + Math.cos(tSec * 0.55) * 0.12
    }
    if (r.dustPoints) {
      r.dustPoints.position.y = Math.sin(tSec * 0.45) * 0.14
      r.dustPoints.position.x = effF >= 540 && effF <= 562 ? Math.sin(effF * 2.2) * 0.18 : 0
    }
    // 墙边 3D 金属杆在男主拾取后隐藏（改由男主右手 propPipe 挥舞！）
    if (r.metalPipe) {
      r.metalPipe.visible = effF < 785 || effF >= 925
      if (effF >= 925) {
        r.metalPipe.position.set(0.62, 0.04, -1.85)
        r.metalPipe.rotation.set(Math.PI / 2, 0.35, 0)
      } else {
        r.metalPipe.position.set(-2.28, 0.66, 2.28)
        r.metalPipe.rotation.set(-0.14, 0, 0.22)
      }
    }
    if (r.barricade) {
      if (effF < 874) {
        r.barricade.position.set(2.15, 0, -1.75)
        r.barricade.rotation.set(0, -0.38, 0)
      } else {
        const u = easeOutCubic(segT(effF, 874, 908))
        r.barricade.position.set(lerp(2.15, 2.38, u), lerp(0, 0.08, u), lerp(-1.75, -1.95, u))
        r.barricade.rotation.set(lerp(0, -Math.PI * 0.47, u), -0.38, 0)
      }
    }
    if (r.cageDoor) {
      r.cageDoor.rotation.y = effF < 916 ? -0.35 : lerp(-0.35, 0.0, easeOutCubic(segT(effF, 916, 944)))
    }
  }

  // ==================================================
  // 7. 导演镜头（读取可编辑 shots 数组，默认严格遵循 camera-plan.md）
  // ==================================================
  if (useDirectorCamera) {
    const shots = Array.isArray(studioShots) && studioShots.length ? studioShots : activeShots
    const ev = evaluateDirectorCamera(effF, shots)
    camera.position.set(ev.pos[0], ev.pos[1], ev.pos[2])
    if (ev.fov && Math.abs(camera.fov - ev.fov) > 0.05) {
      camera.fov = ev.fov
      camera.updateProjectionMatrix()
    }
    if (ev.handheld > 0) {
      camera.position.x += Math.sin(tSec * 2.2) * 0.025 * ev.handheld
      camera.position.y += Math.cos(tSec * 1.9) * 0.02 * ev.handheld
    }
    if (ev.shakeAmp > 0.001) {
      applyShake(camera, f, ev.shakeAmp)
    }
    camera.lookAt(ev.target[0], ev.target[1], ev.target[2])
  }
}

function drawSubtitle(ctx, width, height, text, highlightWord = '', accent = '#f3a159', alpha = 1) {
  if (!text || alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha = alpha
  const g = ctx.createLinearGradient(0, height - 135, 0, height)
  g.addColorStop(0, 'rgba(8, 12, 16, 0)')
  g.addColorStop(0.55, 'rgba(8, 12, 16, 0.58)')
  g.addColorStop(1, 'rgba(8, 12, 16, 0.82)')
  ctx.fillStyle = g
  ctx.fillRect(0, height - 135, width, 135)

  ctx.font = '600 28px "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = 'rgba(0,0,0,0.85)'
  ctx.shadowBlur = 10

  const y = height - 56
  if (highlightWord && text.includes(highlightWord)) {
    const parts = text.split(highlightWord)
    const fullW = ctx.measureText(text).width
    let x = (width - fullW) / 2
    ctx.textAlign = 'left'
    ctx.fillStyle = '#eef3f6'
    ctx.fillText(parts[0], x, y)
    x += ctx.measureText(parts[0]).width
    ctx.fillStyle = accent
    ctx.fillText(highlightWord, x, y)
    x += ctx.measureText(highlightWord).width
    ctx.fillStyle = '#eef3f6'
    ctx.fillText(parts.slice(1).join(highlightWord), x, y)
  } else {
    ctx.textAlign = 'center'
    ctx.fillStyle = '#eef3f6'
    ctx.fillText(text, width / 2, y)
  }
  ctx.restore()
}

export function drawEffects(ctx, frame, width, height, options = {}) {
  const f = frame
  const layers = options.layers ?? {}
  const showVignette = layers.vignette !== false
  const showLetterbox = layers.letterbox !== false
  const showVfx = layers.vfx !== false
  const showSubtitles = layers.subtitles !== false
  const fxList = options.fxEvents ?? DEFAULT_FX_EVENTS
  const isFxOn = (id) => {
    const ev = fxList.find((e) => e.id === id)
    return ev ? ev.enabled !== false : true
  }
  const fxRange = (id, dStart, dEnd) => {
    const ev = fxList.find((e) => e.id === id)
    return ev ? [ev.start, ev.end] : [dStart, dEnd]
  }

  // 影院级暗角 + 上下黑边
  ctx.save()
  if (showVignette) {
    const vig = ctx.createRadialGradient(width / 2, height / 2, width * 0.28, width / 2, height / 2, width * 0.68)
    vig.addColorStop(0, 'rgba(0,0,0,0)')
    vig.addColorStop(1, 'rgba(4,8,12,0.48)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, width, height)
  }
  if (showLetterbox) {
    ctx.fillStyle = 'rgba(6, 9, 12, 0.72)'
    ctx.fillRect(0, 0, width, 38)
    ctx.fillRect(0, height - 38, width, 38)
  }
  ctx.restore()

  if (showVfx) {
    const [redS, redE] = fxRange('fx_red', 538, 575)
    if (isFxOn('fx_red') && f >= redS && f <= redE) {
      const a = Math.sin(segT(f, redS, redE) * Math.PI) * 0.28
      ctx.save(); ctx.fillStyle = `rgba(215, 42, 32, ${a})`; ctx.fillRect(0, 0, width, height); ctx.restore()
    }

    const [grS, grE] = fxRange('fx_green', 694, 740)
    if (isFxOn('fx_green') && f >= grS && f <= grE) {
      const u = segT(f, grS, grE)
      const pulse = Math.sin(u * Math.PI) * 0.34
      const gr = ctx.createRadialGradient(width * 0.56, height * 0.44, 10, width * 0.56, height * 0.44, 210 + u * 80)
      gr.addColorStop(0, `rgba(110, 255, 148, ${pulse})`)
      gr.addColorStop(1, 'rgba(60, 220, 110, 0)')
      ctx.save(); ctx.fillStyle = gr; ctx.fillRect(0, 0, width, height); ctx.restore()
    }

    const [spS, spE] = fxRange('fx_speed', 752, 858)
    if (isFxOn('fx_speed') && f >= spS && f <= spE) {
      ctx.save()
      ctx.strokeStyle = `rgba(225, 240, 232, ${f >= spE - 18 ? 0.55 : 0.26})`
      ctx.lineWidth = 2.5
      const cx = width * 0.52; const cy = height * 0.48
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2 + hash(f + i) * 0.14
        const r0 = 240 + hash(f * 1.3 + i) * 140
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0)
        ctx.lineTo(cx + Math.cos(ang) * 760, cy + Math.sin(ang) * 760)
        ctx.stroke()
      }
      ctx.restore()
    }

    const [hsS, hsE] = fxRange('fx_hitstop', 859, 864)
    if (isFxOn('fx_hitstop') && f >= hsS && f <= hsE) {
      ctx.save(); ctx.fillStyle = `rgba(255, 248, 224, ${f <= hsS + 2 ? 0.72 : 0.28})`; ctx.fillRect(0, 0, width, height); ctx.restore()
    }
    const [skS, skE] = fxRange('fx_sparks', 860, 886)
    if (isFxOn('fx_sparks') && f >= skS && f <= skE) {
      const u = segT(f, skS, skE)
      const cx = width * 0.52; const cy = height * 0.48
      ctx.save()
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + hash(i * 9.3) * 0.3
        const dist = 25 + u * (140 + hash(i * 3.7) * 180)
        ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 218, 128, ${1 - u})` : `rgba(255, 148, 72, ${1 - u})`
        ctx.lineWidth = 4 * (1 - u * 0.6)
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(ang) * (dist - 20), cy + Math.sin(ang) * (dist - 20))
        ctx.lineTo(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist)
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  const subFade = (s, e) => (f < s || f > e ? 0 : Math.min(segT(f, s, s + 10), 1 - segT(f, e - 10, e)))
  if (showSubtitles) {
    const subs = Array.isArray(options.subtitles) ? options.subtitles : DEFAULT_SUBTITLES
    const activeSub = subs.find((s) => f >= s.start && f <= s.end)
    if (activeSub) {
      drawSubtitle(ctx, width, height, activeSub.text, activeSub.highlightWord || '', activeSub.accent || '#f3a159', subFade(activeSub.start, activeSub.end))
    }
  }

  const [cdS, cdE] = fxRange('fx_card', 1061, 1122)
  if (showVfx && isFxOn('fx_card') && f >= cdS && f <= cdE) {
    const u = segT(f, cdS, Math.min(cdE, cdS + 21))
    const flipScale = Math.abs(Math.cos(lerp(Math.PI, 0, easeOutCubic(u))))
    const isBack = u > 0.5
    const fadeIn = clamp(segT(f, cdS, cdS + 9), 0, 1)

    ctx.save()
    ctx.fillStyle = `rgba(8, 12, 16, ${fadeIn * 0.58})`
    ctx.fillRect(0, 0, width, height)
    ctx.translate(width / 2, height * 0.44)
    ctx.scale(Math.max(0.05, flipScale), 1)
    ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 32
    ctx.fillStyle = isBack ? '#6f1f24' : '#85272b'
    ctx.strokeStyle = '#d2a29e'; ctx.lineWidth = 4
    ctx.beginPath(); ctx.roundRect(-235, -143, 470, 286, 20); ctx.fill(); ctx.stroke()
    ctx.shadowBlur = 0

    if (!isBack) {
      ctx.fillStyle = '#e2be5f'; ctx.fillRect(-175, -45, 76, 56)
      ctx.fillStyle = '#f2e4d8'; ctx.font = 'bold 42px "Segoe UI", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'left'
      ctx.fillText('B-07 ACCESS', -65, -10)
      ctx.font = '600 22px "Microsoft YaHei", sans-serif'; ctx.fillStyle = '#e6c6bc'
      ctx.fillText('NO. 07  //  权限未识别', -65, 36)
    } else {
      ctx.save(); ctx.rotate(-0.025)
      ctx.fillStyle = '#efe2c0'; ctx.strokeStyle = '#9c8b68'; ctx.lineWidth = 2.5
      ctx.beginPath(); ctx.roundRect(-200, -106, 400, 212, 6); ctx.fill(); ctx.stroke()
      ctx.fillStyle = 'rgba(218, 224, 212, 0.72)'; ctx.fillRect(-48, -118, 96, 26)
      ctx.fillStyle = '#c42126'; ctx.font = 'bold 31px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'
      ctx.fillText('如果你忘了自己是谁', 0, -28)
      ctx.fillText('别相信防空洞里的', 0, 24)
      ctx.font = 'bold 38px "Microsoft YaHei", sans-serif'
      ctx.fillText('任 何 人', 0, 76)
      ctx.restore()
    }
    ctx.restore()
  }

  const [enS, enE] = fxRange('fx_end', 1123, 1151)
  if (showVfx && isFxOn('fx_end') && f >= enS) {
    const u = segT(f, enS, Math.max(enS + 1, enE))
    ctx.save()
    ctx.fillStyle = '#070a0d'; ctx.fillRect(0, 0, width, height)
    ctx.globalAlpha = clamp(u * 2.2, 0, 1)
    ctx.fillStyle = '#eef3f0'; ctx.font = 'bold 64px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'
    ctx.fillText('最 终 求 生', width / 2, height * 0.46)
    const lineW = 240 * easeOutCubic(clamp(u * 1.8, 0, 1))
    ctx.fillStyle = '#5ee88d'; ctx.fillRect(width / 2 - lineW / 2, height * 0.535, lineW, 3)
    ctx.fillStyle = '#9db4a6'; ctx.font = '600 22px "Segoe UI", "Microsoft YaHei", sans-serif'
    ctx.fillText('EP01《B-07 防空洞》  ·  未完待续', width / 2, height * 0.6)
    ctx.restore()
  }
}
