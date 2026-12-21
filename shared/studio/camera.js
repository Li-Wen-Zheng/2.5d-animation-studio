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


export function createCameraTrack(timeline, {
  DEFAULT_CAMERA_SHOTS = [], DEFAULT_SUBTITLES = [], DEFAULT_FX_EVENTS = []
} = {}) {
  const cloneDeep = (v) => JSON.parse(JSON.stringify(v))

  function getDefaultStudioData() {
    return {
      shots: cloneDeep(DEFAULT_CAMERA_SHOTS),
      subtitles: cloneDeep(DEFAULT_SUBTITLES),
      fxEvents: cloneDeep(DEFAULT_FX_EVENTS)
    }
  }

  let activeShots = DEFAULT_CAMERA_SHOTS

  function setActiveShots(shots) {
    activeShots = Array.isArray(shots) && shots.length ? shots : DEFAULT_CAMERA_SHOTS
  }

  function getActiveShots() {
    return activeShots
  }

  function findShotAtFrame(frame, shots = activeShots) {
    const sorted = [...shots].sort((a, b) => a.start - b.start)
    for (const s of sorted) {
      if (frame >= s.start && frame <= s.end) return s
    }
    return null
  }

  function evaluateDirectorCamera(frame, shots = activeShots) {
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
  function sampleCameraCurve(shots = activeShots, frameStep = 2) {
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

  return { getDefaultStudioData, setActiveShots, getActiveShots, findShotAtFrame, evaluateDirectorCamera, sampleCameraCurve }
}
