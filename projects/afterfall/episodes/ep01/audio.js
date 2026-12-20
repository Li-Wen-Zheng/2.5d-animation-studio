/**
 * Step 5a：《最终求生》ep01 最终混音主轨加载器（48kHz PCM）
 * --------------------------------------------------
 * 主轨 ./assets/ep01_master.wav 离线混制包含：
 * 1. genny felt_piano 48s 原创悬疑钢琴独奏（D 小调，随剧情呼吸与收束）
 * 2. edge-tts 中文男主 6 段内心独白（严格对齐字幕帧，带柔和闪避 Ducking）
 * 3. 多声部中文混乱人声群像（shared/audio/sfx/crowd_zh_murmur / panic / chaos.wav）
 * 4. 公共音效库真实 CC0 Kenney + genny 音效（警报、防空笛、混凝土脚步、防爆门巨响、
 *    盖革计数、心跳、怪兽嘶吼、金属格挡火花、踢栏撞笼、门禁卡翻面）
 *
 * 零依赖同步 WAV PCM16 解码器：浏览器实时预览与 WebM Opus 导出共用同一份 48kHz Float32Array。
 */
export const sampleRate = 48000
export const MASTER_WAV_URL = './assets/ep01_master.wav'

let cachedMasterPcm = null
let loadPromise = null

function parseWavPcm16(arrayBuffer) {
  const view = new DataView(arrayBuffer)
  // Find 'data' chunk robustly (handles optional LIST/INFO metadata chunks)
  let offset = 12
  let channels = 1
  let bits = 16
  let wavRate = sampleRate
  let dataOffset = 0
  let dataSize = 0
  while (offset + 8 <= view.byteLength) {
    const id =
      String.fromCharCode(view.getUint8(offset)) +
      String.fromCharCode(view.getUint8(offset + 1)) +
      String.fromCharCode(view.getUint8(offset + 2)) +
      String.fromCharCode(view.getUint8(offset + 3))
    const size = view.getUint32(offset + 4, true)
    offset += 8
    if (id === 'fmt ') {
      channels = view.getUint16(offset + 2, true)
      wavRate = view.getUint32(offset + 4, true)
      bits = view.getUint16(offset + 14, true)
    } else if (id === 'data') {
      dataOffset = offset
      dataSize = size
      break
    }
    offset += size + (size & 1)
  }
  if (!dataOffset || !dataSize || bits !== 16) return null
  const totalFrames = Math.floor(dataSize / (channels * 2))
  const outLen = wavRate === sampleRate ? totalFrames : Math.round((totalFrames * sampleRate) / wavRate)
  const out = new Float32Array(outLen)
  const inv = 1 / 32768
  for (let i = 0; i < outLen; i++) {
    const srcIdx = wavRate === sampleRate ? i : Math.min(totalFrames - 1, Math.floor((i * wavRate) / sampleRate))
    let sum = 0
    for (let ch = 0; ch < channels; ch++) {
      sum += view.getInt16(dataOffset + (srcIdx * channels + ch) * 2, true) * inv
    }
    out[i] = sum / channels
  }
  return out
}

export function loadMasterAudio() {
  if (cachedMasterPcm) return Promise.resolve(cachedMasterPcm)
  if (!loadPromise) {
    loadPromise = fetch(`${MASTER_WAV_URL}?v=2`)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((buf) => {
        if (!buf) return null
        cachedMasterPcm = parseWavPcm16(buf)
        return cachedMasterPcm
      })
      .catch(() => null)
  }
  return loadPromise
}

export function getMasterAudioPcm() {
  return cachedMasterPcm
}

export function renderAudio(durationSec = 48) {
  if (cachedMasterPcm) return cachedMasterPcm
  // Fallback silence-safe soft piano bed until master WAV finishes loading
  const length = Math.ceil(durationSec * sampleRate)
  const pcm = new Float32Array(length)
  const notes = [146.83, 174.61, 220.0]
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate
    const env = Math.min(1, t / 0.8) * Math.min(1, Math.max(0, (durationSec - t) / 0.8))
    let p = 0
    for (const f of notes) p += Math.sin(2 * Math.PI * f * t) * 0.025
    pcm[i] = p * env
  }
  return pcm
}
