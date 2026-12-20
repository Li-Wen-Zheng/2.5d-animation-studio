/**
 * Step 5a：音效与背景音乐（Web Audio / 离线合成 PCM）
 * --------------------------------------------------
 * 返回 48kHz 单声道 Float32Array，可直接用于浏览器实时预览和 WebM Opus 导出。
 */
export const sampleRate = 48000

export function renderAudio(durationSec) {
  const length = Math.ceil(durationSec * sampleRate)
  const pcm = new Float32Array(length)

  // 轻柔的占位氛围和弦 + 跳跃提示音（Step 5 按作品情绪正式编排）
  const notes = [261.63, 329.63, 392.0]
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate
    const env = Math.min(1, t / 0.8) * Math.min(1, Math.max(0, (durationSec - t) / 0.8))
    let pad = 0
    for (const freq of notes) {
      pad += Math.sin(2 * Math.PI * freq * t) * 0.03
    }
    let sfx = 0
    if (t >= 4.0 && t <= 4.35) {
      const u = (t - 4.0) / 0.35
      sfx = Math.sin(2 * Math.PI * (340 + 420 * u) * t) * (1 - u) * 0.14
    }
    pcm[i] = Math.max(-0.95, Math.min(0.95, pad * env + sfx))
  }
  return pcm
}
