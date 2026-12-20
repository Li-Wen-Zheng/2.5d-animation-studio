import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

/**
 * 通用高速逐帧视频导出器（硬件 D3D11 GPU 优先，支持 MP4 + WebM + 音轨合成）
 * 用法：
 *   node scripts/export-video.mjs afterfall --ep ep01
 *   node scripts/export-video.mjs afterfall --ep ep01 --bench 12   # 测速 12 帧
 *   node scripts/export-video.mjs afterfall --ep ep01 --gpu swiftshader
 */
const args = process.argv.slice(2)
const project = args.find((a) => !a.startsWith('--')) || 'afterfall'
const getArg = (name, def) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : def
}
const ep = getArg('ep', 'ep01')
const fps = Number(getArg('fps', '24'))
const totalFramesArg = Number(getArg('frames', '1152'))
const benchFrames = Number(getArg('bench', '0'))
const gpuMode = getArg('gpu', 'd3d11')
const port = Number(getArg('port', '4173'))
const withWebm = args.includes('--webm')

const repoRoot = path.resolve('.')
const epDir = path.join(repoRoot, 'projects', project, 'episodes', ep)
const exportDir = path.join(epDir, 'exports')
fs.mkdirSync(exportDir, { recursive: true })

const projMeta = JSON.parse(fs.readFileSync(path.join(repoRoot, 'projects', project, 'project.json'), 'utf8'))
const title = projMeta?.title || project
const defaultWav = path.join(epDir, 'assets', `${ep}_master.wav`)
const audioWav = getArg('audio', fs.existsSync(defaultWav) ? defaultWav : '')

const mp4Out = path.join(exportDir, `${title}-${ep}.mp4`)
const webmOut = path.join(exportDir, `${title}-${ep}.webm`)
const url = `http://127.0.0.1:${port}/projects/${project}/episodes/${ep}/index.html?stage=final`

const launchArgs = gpuMode === 'swiftshader'
  ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  : ['--use-gl=angle', `--use-angle=${gpuMode}`, '--enable-gpu-rasterization', '--ignore-gpu-blocklist']

console.log(`[export] project=${project} ep=${ep} gpu=${gpuMode} fps=${fps}`)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: launchArgs
})

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForFunction(() => typeof window.__exportFrame === 'function', { timeout: 15000 })

const gpuInfo = await page.evaluate(() => {
  const c = document.createElement('canvas')
  const gl = c.getContext('webgl2') || c.getContext('webgl')
  if (!gl) return 'NO_WEBGL'
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
})
console.log(`[export] WebGL renderer: ${gpuInfo}`)

const count = benchFrames > 0 ? benchFrames : totalFramesArg
let ff = null
if (benchFrames === 0) {
  const ffArgs = [
    '-y', '-v', 'warning',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(fps),
    '-i', '-'
  ]
  if (audioWav && fs.existsSync(audioWav)) {
    ffArgs.push('-i', audioWav, '-c:a', 'aac', '-b:a', '192k', '-shortest')
  }
  ffArgs.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4Out)
  ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] })
}

const t0 = Date.now()
for (let f = 0; f < count; f++) {
  const dataUrl = await page.evaluate((idx) => {
    window.__exportFrame(idx)
    return document.getElementById('screen').toDataURL('image/jpeg', 0.94)
  }, f)
  if (ff) {
    const buf = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r))
  }
  if (benchFrames === 0 && (f % 120 === 0 || f === count - 1)) {
    const sec = (Date.now() - t0) / 1000
    console.log(`[export] frame ${f + 1}/${count} (${Math.round(((f + 1) / count) * 100)}%) | ${sec.toFixed(1)}s | ${(sec / (f + 1)).toFixed(3)}s/f`)
  }
}

const totalSec = (Date.now() - t0) / 1000
console.log(`[export] Rendered ${count} frames in ${totalSec.toFixed(2)}s (${(totalSec / count).toFixed(3)}s/frame -> est. ${((totalSec / count) * totalFramesArg).toFixed(1)}s for ${totalFramesArg} frames)`)

await browser.close()

if (ff) {
  ff.stdin.end()
  await new Promise((resolve, reject) => {
    ff.on('close', (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}`)))
  })
  console.log(`[export] MP4 saved: ${mp4Out}`)

  if (withWebm) {
    console.log('[export] Encoding WebM (VP9 + Opus)...')
    await new Promise((resolve, reject) => {
      const w = spawn('ffmpeg', [
        '-y', '-v', 'warning',
        '-i', mp4Out,
        '-c:v', 'libvpx-vp9', '-crf', '28', '-b:v', '0', '-row-mt', '1',
        '-c:a', 'libopus', '-b:a', '160k',
        webmOut
      ], { stdio: 'inherit' })
      w.on('close', (code) => code === 0 ? resolve() : reject(new Error(`webm exit ${code}`)))
    })
    console.log(`[export] WebM saved: ${webmOut}`)
  }
}
