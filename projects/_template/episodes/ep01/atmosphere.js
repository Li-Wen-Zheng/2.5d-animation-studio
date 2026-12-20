import * as THREE from 'three'

/**
 * Step 5b：整体氛围（灯光升级、雾效、色温、暗角等）
 * --------------------------------------------------
 * 仅在 stage=final 时启用，便于用户与 Step 4 效果直观对比。
 */
export function applyAtmosphere(scene, renderer, sceneBundle, enabled) {
  if (!enabled) {
    scene.fog = null
    renderer.toneMapping = THREE.NoToneMapping
    renderer.toneMappingExposure = 1.0
    if (sceneBundle?.lights) {
      sceneBundle.lights.hemi.intensity = 1.25
      sceneBundle.lights.key.intensity = 1.8
      sceneBundle.lights.rim.intensity = 0.8
    }
    return
  }

  scene.fog = new THREE.FogExp2('#4b3d5c', 0.045)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  if (sceneBundle?.lights) {
    sceneBundle.lights.hemi.intensity = 1.05
    sceneBundle.lights.key.intensity = 2.15
    sceneBundle.lights.rim.intensity = 1.25
  }
}

export function drawAtmosphereOverlay(ctx, width, height) {
  // 柔和暗角 + 暖色边缘呼吸光
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    width * 0.25,
    width * 0.5,
    height * 0.5,
    width * 0.68
  )
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
  vig.addColorStop(1, 'rgba(18, 12, 28, 0.36)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, width, height)

  const glow = ctx.createLinearGradient(0, 0, width, height)
  glow.addColorStop(0, 'rgba(255, 196, 138, 0.07)')
  glow.addColorStop(1, 'rgba(116, 138, 255, 0.06)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)
}
