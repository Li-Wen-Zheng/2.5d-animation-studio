import * as THREE from 'three'

/**
 * Step 3a：3D 场景（Three.js）
 * --------------------------------------------------
 * 在这里搭建本集的 2.5D 舞台：3D 地面、建筑、道具、天空背景与基础灯光。
 * 预览命令：node scripts/preview.mjs <项目名> --ep <集号> --stage scene
 * 注意：不要在这里添加 2D 人物（人物放在 actors2d.js）。
 */
export function buildScene(scene) {
  scene.background = new THREE.Color('#222638')

  // 简易渐变天空背板（占位，Step 3a 按用户画风替换）
  const skyCanvas = document.createElement('canvas')
  skyCanvas.width = 512
  skyCanvas.height = 512
  const sg = skyCanvas.getContext('2d')
  const grad = sg.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, '#364166')
  grad.addColorStop(0.55, '#8c7a9b')
  grad.addColorStop(1, '#f4b58f')
  sg.fillStyle = grad
  sg.fillRect(0, 0, 512, 512)
  const skyTex = new THREE.CanvasTexture(skyCanvas)
  skyTex.colorSpace = THREE.SRGBColorSpace
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(40, 32, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false })
  )
  scene.add(sky)

  // 地面
  const floorTexCanvas = document.createElement('canvas')
  floorTexCanvas.width = 512
  floorTexCanvas.height = 512
  const fg = floorTexCanvas.getContext('2d')
  fg.fillStyle = '#3d394f'
  fg.fillRect(0, 0, 512, 512)
  fg.strokeStyle = 'rgba(255,255,255,0.08)'
  fg.lineWidth = 2
  for (let i = 0; i <= 512; i += 64) {
    fg.beginPath()
    fg.moveTo(i, 0)
    fg.lineTo(i, 512)
    fg.moveTo(0, i)
    fg.lineTo(512, i)
    fg.stroke()
  }
  const floorTex = new THREE.CanvasTexture(floorTexCanvas)
  floorTex.colorSpace = THREE.SRGBColorSpace
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping
  floorTex.repeat.set(6, 6)

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.05 })
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  // 占位参考体（让用户先感受到 3D 空间透视与比例）
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#5c5875', roughness: 0.78 })
  for (const x of [-3.4, 3.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.6, 0.6), pillarMat)
    pillar.position.set(x, 1.3, -2.6)
    pillar.castShadow = true
    pillar.receiveShadow = true
    scene.add(pillar)
  }

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(8, 1.2, 0.3),
    new THREE.MeshStandardMaterial({ color: '#47435e', roughness: 0.85 })
  )
  backWall.position.set(0, 0.6, -3.2)
  backWall.receiveShadow = true
  scene.add(backWall)

  return {
    floor,
    lightSpecs: [
      { id: 'sky', type: 'sky', name: '天光', enabled: true, color: '#fff0df', groundColor: '#5a5f94', intensity: 1.25 },
      { id: 'key', type: 'directional', name: '主光', enabled: true, color: '#ffdfc0', pos: [-4,7,5], target: [0,0,0], intensity: 1.8, castShadow: true },
      { id: 'rim', type: 'directional', name: '轮廓光', enabled: true, color: '#a8d8ff', pos: [3,3,-5], target: [0,0,0], intensity: .8 }
    ],
    sky,
    defaultCamera: { position: [0, 1.8, 5.2], target: [0, 1.0, 0] }
  }
}
