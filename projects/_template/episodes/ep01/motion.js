/**
 * Step 4b：人物动作、运镜与特效
 * --------------------------------------------------
 * 必须先完成 camera-plan.md 并获得用户同意，再按策略修改本文件。
 * 预览命令：node scripts/preview.mjs <项目名> --ep <集号> --stage animation
 */
export const timeline = {
  fps: 24,
  durationFrames: 192, // 8 秒占位，按剧本实际帧数修改
  segments: [
    { start: 0, end: 47, label: '开场建立镜头' },
    { start: 48, end: 95, label: '人物反应与推进' },
    { start: 96, end: 143, label: '动作高潮' },
    { start: 144, end: 191, label: '收尾余韵' }
  ]
}

const smooth = (u) => {
  const t = Math.max(0, Math.min(1, u))
  return t * t * (3 - 2 * t)
}

export function sampleMotion(frame, actorsBundle, camera, { useDirectorCamera = true } = {}) {
  const u = frame / Math.max(1, timeline.durationFrames - 1)
  const hero = actorsBundle.actors[0]
  if (hero) {
    const hop = frame >= 96 && frame <= 120 ? Math.sin(((frame - 96) / 24) * Math.PI) * 0.35 : 0
    const sway = Math.sin(u * Math.PI * 4) * 0.04
    const blink = (frame >= 38 && frame <= 41) || (frame >= 152 && frame <= 155)
    hero.setPosition(Math.sin(u * Math.PI * 2) * 0.45, hop, 0)
    hero.setPose({
      bob: Math.sin(frame * 0.25) * 4,
      tilt: sway,
      armWave: Math.sin(frame * 0.18) * 0.45,
      blink
    })
  }

  if (useDirectorCamera) {
    // 示例运镜：推进 -> 轻微环绕 -> 略微拉远收尾（占位，按 camera-plan.md 编写）
    const push = smooth(u)
    const angle = Math.sin(u * Math.PI * 2) * 0.22
    const dist = 5.4 - push * 1.1 + Math.max(0, u - 0.75) * 2.2
    camera.position.set(Math.sin(angle) * dist, 1.55 + Math.cos(u * Math.PI) * 0.2, Math.cos(angle) * dist)
    camera.lookAt(0, 1.0, 0)
  }
}

export function drawEffects(ctx, frame, width, height) {
  // 示例 2D 特效叠加层（速度线 / 冲击光环等）
  if (frame >= 96 && frame <= 110) {
    const alpha = 1 - (frame - 96) / 14
    ctx.save()
    ctx.strokeStyle = `rgba(255, 240, 175, ${alpha * 0.65})`
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(width / 2, height * 0.56, 40 + (frame - 96) * 14, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
}
