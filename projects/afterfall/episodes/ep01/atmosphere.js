import * as THREE from 'three'

/**
 * Step 5a：电影级后期氛围层（不干扰 UE5 灯光与 GI 漫反射物理体系）
 * --------------------------------------------------
 * - applyAtmosphere 仅保证 ACESFilmicToneMapping 与雾效基线；
 *   所有光源与间接漫反射仍由 lights.js + studio.js 统一接管。
 * - drawAtmosphereOverlay 在 final 阶段叠加克制的影院暗角、
 *   微弱冷青/暖琥珀边缘色气、以及轻薄动态胶片颗粒。
 */
let grainCanvas = null
function getGrainCanvas() {
  if (grainCanvas) return grainCanvas
  const c = document.createElement('canvas')
  c.width = 160
  c.height = 90
  const g = c.getContext('2d')
  const img = g.createImageData(c.width, c.height)
  let s = 417321
  for (let i = 0; i < img.data.length; i += 4) {
    s = (s * 1664525 + 1013904223) >>> 0
    const v = 128 + (((s >>> 24) & 255) - 128) * 0.45
    img.data[i] = v
    img.data[i + 1] = v
    img.data[i + 2] = v
    img.data[i + 3] = 16
  }
  g.putImageData(img, 0, 0)
  grainCanvas = c
  return c
}

export function applyAtmosphere(scene, renderer, sceneBundle, enabled) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  if (!scene.fog) {
    scene.fog = new THREE.FogExp2(enabled ? '#07090b' : '#09090b', enabled ? 0.03 : 0.028)
  }
}

export function drawAtmosphereOverlay(ctx, width, height, frame = 0) {
  // 1. 电影级深暗角（聚焦中央通道与门缝）
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.47,
    width * 0.24,
    width * 0.5,
    height * 0.5,
    width * 0.7
  )
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
  vig.addColorStop(1, 'rgba(3, 5, 8, 0.5)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, width, height)

  // 2. 极克制的暖琥珀 / 冷青对撞边缘气韵
  const glow = ctx.createLinearGradient(0, 0, width, height)
  glow.addColorStop(0, 'rgba(255, 178, 108, 0.038)')
  glow.addColorStop(0.5, 'rgba(0, 0, 0, 0)')
  glow.addColorStop(1, 'rgba(72, 168, 148, 0.048)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)

  // 3. 极轻动态胶片颗粒（低开销平铺偏移，营造末日纪实质感）
  const gc = getGrainCanvas()
  const ox = ((frame * 37) % 40) - 20
  const oy = ((frame * 53) % 24) - 12
  ctx.save()
  ctx.globalAlpha = 0.55
  ctx.drawImage(gc, ox - 20, oy - 12, width + 60, height + 36)
  ctx.restore()
}
