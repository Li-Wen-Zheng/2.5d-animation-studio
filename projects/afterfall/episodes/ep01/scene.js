import * as THREE from 'three'

/**
 * Step 3a：B-07 地下防空洞 3D 场景（Three.js）
 * --------------------------------------------------
 * 升级要点（按用户反馈）：
 * 1. 增强纵深感且不挡中央视线：加长拱顶大厅、增加重复拱肋/灯带序列、左侧后段开出通往深处的 B-08 暗廊支通道（仅做景深，男主不会走过去）。
 * 2. 气密防爆门微微打开（双扇各滑开约 0.72m，露出 ~1.44m 宽门缝），透过门缝可清晰看见门外灾变初期的废土城市景象（天空、废墟楼宇剪影、歪斜路灯、辐射雾、废车与斜射逆光），男主不会走出去。
 * 注意：不包含任何 2D 人物（人物将在 Step 3b actors2d.js 中添加）。
 */

function seededRandom(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function makeConcreteTexture({
  width = 512,
  height = 512,
  base = '#474f57',
  dark = '#323940',
  stain = 'rgba(20,26,30,0.22)',
  withStripe = false,
  withJoints = true,
  seed = 42
} = {}) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d')
  const rand = seededRandom(seed)

  ctx.fillStyle = base
  ctx.fillRect(0, 0, width, height)

  for (let i = 0; i < 65; i++) {
    const x = rand() * width
    const y = rand() * height
    const r = 24 + rand() * 88
    const g = ctx.createRadialGradient(x, y, 2, x, y, r)
    g.addColorStop(0, rand() > 0.45 ? 'rgba(130,145,155,0.09)' : stain)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  for (let i = 0; i < 28; i++) {
    const x = rand() * width
    const h = height * (0.2 + rand() * 0.65)
    const w = 3 + rand() * 14
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(22,28,32,0.28)')
    g.addColorStop(1, 'rgba(22,28,32,0)')
    ctx.fillStyle = g
    ctx.fillRect(x, 0, w, h)
  }

  for (let i = 0; i < 2400; i++) {
    const x = rand() * width
    const y = rand() * height
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)'
    ctx.fillRect(x, y, 2, 2)
  }

  if (withJoints) {
    ctx.strokeStyle = 'rgba(20,25,30,0.42)'
    ctx.lineWidth = 2
    for (let x = 0; x <= width; x += 128) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }
    for (let y = 0; y <= height; y += 128) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(210,225,235,0.06)'
    ctx.lineWidth = 1
    for (let x = 2; x < width; x += 128) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }
  }

  if (withStripe) {
    const skirtY = Math.floor(height * 0.72)
    ctx.fillStyle = dark
    ctx.fillRect(0, skirtY, width, height - skirtY)

    const bandY = skirtY - 26
    ctx.fillStyle = '#c89e2e'
    ctx.fillRect(0, bandY, width, 26)
    ctx.fillStyle = '#1b1f24'
    for (let x = -32; x < width + 64; x += 36) {
      ctx.beginPath()
      ctx.moveTo(x, bandY + 26)
      ctx.lineTo(x + 18, bandY + 26)
      ctx.lineTo(x + 32, bandY)
      ctx.lineTo(x + 14, bandY)
      ctx.closePath()
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(30,36,40,0.28)'
    for (let i = 0; i < 40; i++) {
      ctx.fillRect(rand() * width, bandY + rand() * 22, 6 + rand() * 22, 2 + rand() * 6)
    }
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

function makeFloorTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')
  const rand = seededRandom(707)

  ctx.fillStyle = '#3b424a'
  ctx.fillRect(0, 0, 512, 512)

  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const shade = 52 + Math.floor(rand() * 18)
      ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 11})`
      ctx.fillRect(gx * 128 + 2, gy * 128 + 2, 124, 124)
    }
  }

  for (let i = 0; i < 45; i++) {
    const x = rand() * 512
    const y = rand() * 512
    const r = 18 + rand() * 64
    const g = ctx.createRadialGradient(x, y, 2, x, y, r)
    g.addColorStop(0, rand() > 0.65 ? 'rgba(130,158,155,0.12)' : 'rgba(18,22,26,0.22)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.strokeStyle = 'rgba(16,20,24,0.6)'
  ctx.lineWidth = 3
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i, 512)
    ctx.moveTo(0, i)
    ctx.lineTo(512, i)
    ctx.stroke()
  }

  ctx.strokeStyle = 'rgba(18,22,26,0.45)'
  ctx.lineWidth = 1.5
  for (let i = 0; i < 8; i++) {
    let x = rand() * 512
    let y = rand() * 512
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let s = 0; s < 5; s++) {
      x += (rand() - 0.5) * 44
      y += (rand() - 0.5) * 44
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 6)
  return tex
}

function makeAsphaltTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')
  const rand = seededRandom(515)
  ctx.fillStyle = '#2d312f'
  ctx.fillRect(0, 0, 512, 512)

  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(160,168,145,0.06)' : 'rgba(12,14,12,0.1)'
    ctx.fillRect(rand() * 512, rand() * 512, 3, 3)
  }

  // 虚线车道标线（歪斜破损感）
  ctx.fillStyle = 'rgba(202, 178, 92, 0.5)'
  for (let y = 20; y < 512; y += 96) {
    ctx.fillRect(246, y, 20, 52)
  }

  // 灰黄辐射尘积斑
  for (let i = 0; i < 18; i++) {
    const x = rand() * 512
    const y = rand() * 512
    const r = 30 + rand() * 70
    const g = ctx.createRadialGradient(x, y, 4, x, y, r)
    g.addColorStop(0, 'rgba(120, 128, 86, 0.18)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 3)
  return tex
}

function makeApocalypseSkyTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const ctx = c.getContext('2d')
  const rand = seededRandom(888)

  // 灾变初期：灰褐铅云 + 浊黄/幽绿地平线逆光
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#2a332f')
  g.addColorStop(0.38, '#535e46')
  g.addColorStop(0.68, '#9aa163')
  g.addColorStop(0.88, '#c9b36b')
  g.addColorStop(1, '#585c43')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 1024, 512)

  // 晦暗辐射太阳晕
  const sun = ctx.createRadialGradient(512, 328, 12, 512, 328, 220)
  sun.addColorStop(0, 'rgba(255, 240, 178, 0.85)')
  sun.addColorStop(0.28, 'rgba(218, 206, 118, 0.42)')
  sun.addColorStop(1, 'rgba(130, 150, 90, 0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, 1024, 512)

  // 低沉翻涌云层与烟柱
  for (let i = 0; i < 48; i++) {
    const x = rand() * 1024
    const y = rand() * 340
    const rx = 50 + rand() * 150
    const ry = 14 + rand() * 42
    ctx.fillStyle = rand() > 0.45 ? 'rgba(34, 42, 38, 0.22)' : 'rgba(182, 190, 122, 0.14)'
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // 远方上升的浓烟带（灾变刚开始）
  for (const sx of [380, 660]) {
    const sg = ctx.createLinearGradient(sx, 140, sx, 430)
    sg.addColorStop(0, 'rgba(30, 34, 30, 0)')
    sg.addColorStop(0.45, 'rgba(36, 38, 34, 0.45)')
    sg.addColorStop(1, 'rgba(42, 42, 34, 0.72)')
    ctx.fillStyle = sg
    ctx.beginPath()
    ctx.moveTo(sx - 18, 430)
    ctx.bezierCurveTo(sx - 42, 300, sx + 12, 240, sx - 28, 120)
    ctx.lineTo(sx + 56, 120)
    ctx.bezierCurveTo(sx + 20, 240, sx + 60, 310, sx + 22, 430)
    ctx.closePath()
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeBuildingFacadeTexture(seed = 1) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const ctx = c.getContext('2d')
  const rand = seededRandom(seed)
  ctx.fillStyle = '#252b2a'
  ctx.fillRect(0, 0, 256, 512)

  // 破损废墟窗户（少数泛着微弱橘黄/暗绿光，灾变初期刚停电）
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 5; col++) {
      const wx = 18 + col * 46
      const wy = 24 + row * 40
      const r = rand()
      if (r > 0.88) {
        ctx.fillStyle = r > 0.94 ? '#d99e4e' : '#7ac990'
      } else if (r > 0.28) {
        ctx.fillStyle = '#181e1d'
      } else {
        ctx.fillStyle = '#363d3a'
      }
      ctx.fillRect(wx, wy, 28, 22)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeHazardStripeTexture(repeatX = 4) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#cf9f2a'
  ctx.fillRect(0, 0, 256, 64)
  ctx.fillStyle = '#1b1f25'
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath()
    ctx.moveTo(x, 64)
    ctx.lineTo(x + 24, 64)
    ctx.lineTo(x + 48, 0)
    ctx.lineTo(x + 24, 0)
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(20,24,28,0.2)'
  ctx.fillRect(0, 0, 256, 12)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.set(repeatX, 1)
  return tex
}

function makeStencilTexture(text, subText = '', { bg = '#3c454e', fg = '#d8e0e6', accent = '#d99e28' } = {}) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 256)
  ctx.strokeStyle = 'rgba(20,24,28,0.55)'
  ctx.lineWidth = 8
  ctx.strokeRect(8, 8, 496, 240)

  ctx.fillStyle = accent
  ctx.fillRect(24, 24, 464, 18)

  ctx.fillStyle = fg
  ctx.font = 'bold 124px "Segoe UI", "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 256, subText ? 124 : 140)

  if (subText) {
    ctx.fillStyle = '#c2ced6'
    ctx.font = 'bold 28px "Microsoft YaHei", sans-serif'
    ctx.fillText(subText, 256, 206)
  }

  const rand = seededRandom(19)
  ctx.fillStyle = 'rgba(28,33,38,0.32)'
  for (let i = 0; i < 65; i++) {
    ctx.fillRect(rand() * 512, rand() * 256, 4 + rand() * 20, 2 + rand() * 4)
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeEmergencyScreenTexture(headline = '紧急避难', line1 = '地表辐射持续飙升', line2 = 'B-07 气密门未完全闭合') {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')

  ctx.fillStyle = '#09181c'
  ctx.fillRect(0, 0, 512, 256)

  ctx.fillStyle = 'rgba(70, 220, 175, 0.06)'
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 512, 2)
  }

  ctx.fillStyle = '#c63f33'
  ctx.fillRect(0, 0, 512, 54)
  ctx.fillStyle = '#ffe9d6'
  ctx.font = 'bold 30px "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`⚠ ${headline} · 辐射一级警报`, 256, 28)

  ctx.fillStyle = '#8ef5c8'
  ctx.font = 'bold 36px "Microsoft YaHei", sans-serif'
  ctx.fillText(line1, 256, 120)

  ctx.fillStyle = '#f6c88a'
  ctx.font = 'bold 26px "Microsoft YaHei", sans-serif'
  ctx.fillText(line2, 256, 180)

  ctx.strokeStyle = '#38d39f'
  ctx.lineWidth = 5
  ctx.strokeRect(10, 10, 492, 236)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeWireMeshTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, 128, 128)
  ctx.strokeStyle = 'rgba(135, 152, 165, 0.85)'
  ctx.lineWidth = 3.5
  for (let i = -128; i <= 256; i += 24) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + 128, 128)
    ctx.moveTo(i + 128, 0)
    ctx.lineTo(i, 128)
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(4, 3)
  return tex
}

function makeExitSignTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 96
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#0f3b28'
  ctx.fillRect(0, 0, 256, 96)
  ctx.strokeStyle = '#7dffb3'
  ctx.lineWidth = 5
  ctx.strokeRect(4, 4, 248, 88)
  ctx.fillStyle = '#b4ffd2'
  ctx.font = 'bold 34px "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('安全通道 EXIT', 128, 50)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeCrateTexture(label = '应急物资') {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#4e5946'
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = '#2d3428'
  ctx.lineWidth = 14
  ctx.strokeRect(10, 10, 236, 236)
  ctx.fillStyle = '#3d4636'
  ctx.fillRect(24, 114, 208, 28)
  ctx.fillStyle = '#d9cfa6'
  ctx.font = 'bold 32px "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 128, 76)
  ctx.fillStyle = '#c89b32'
  ctx.fillRect(36, 178, 184, 16)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createBench(matWood, matSteel) {
  const g = new THREE.Group()
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.48), matWood)
  seat.position.y = 0.46
  seat.castShadow = true
  seat.receiveShadow = true
  g.add(seat)

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 0.06), matWood)
  back.position.set(0, 0.78, -0.22)
  back.rotation.x = -0.1
  back.castShadow = true
  g.add(back)

  for (const x of [-0.82, 0.82]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.06), matSteel)
    legF.position.set(x, 0.23, 0.17)
    legF.castShadow = true
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 0.06), matSteel)
    legB.position.set(x, 0.44, -0.19)
    legB.castShadow = true
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.4), matSteel)
    cross.position.set(x, 0.28, -0.01)
    g.add(legF, legB, cross)
  }
  return g
}

function createSupplyCrate(w, h, d, mat) {
  const crate = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  crate.castShadow = true
  crate.receiveShadow = true
  return crate
}

function createWaterDrum(mat) {
  const g = new THREE.Group()
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.62, 16), mat)
  body.position.y = 0.31
  body.castShadow = true
  body.receiveShadow = true
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 18), mat)
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.6
  g.add(body, rim)
  return g
}

function createBarricade(hazardTex) {
  const g = new THREE.Group()
  const steelMat = new THREE.MeshStandardMaterial({ color: '#3b424c', roughness: 0.55, metalness: 0.6 })
  const boardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.65, metalness: 0.2 })

  for (const x of [-0.72, 0.72]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.68), steelMat)
    foot.position.set(x, 0.03, 0)
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.02, 0.07), steelMat)
    post.position.set(x, 0.54, 0)
    foot.castShadow = post.castShadow = true
    g.add(foot, post)
  }

  const barTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.19, 0.06), boardMat)
  barTop.position.set(0, 0.9, 0)
  barTop.castShadow = true
  const barLow = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 0.05), steelMat)
  barLow.position.set(0, 0.45, 0)
  barLow.castShadow = true
  g.add(barTop, barLow)
  return g
}

export function buildScene(scene) {
  scene.background = new THREE.Color('#070b0f')
  // 深邃冷青黑指数雾：拉出极强空气透视与暗部层次
  scene.fog = new THREE.FogExp2('#0a1015', 0.036)

  // --- 自然哑光偏微湿混凝土粗糙度贴图（杜绝死白镜面大光斑！干区 0.90 / 微湿痕 0.56）---
  const makeFloorRoughnessTexture = () => {
    const c = document.createElement('canvas')
    c.width = 512; c.height = 512
    const g = c.getContext('2d')
    const r = seededRandom(777)
    g.fillStyle = '#e8e8e8' // ~0.91 哑光水泥
    g.fillRect(0, 0, 512, 512)
    // 非常克制的轻微潮湿暗痕（不会产生过曝白斑）
    for (let i = 0; i < 12; i++) {
      const x = r() * 512
      const y = r() * 512
      const rad = 42 + r() * 88
      const gr = g.createRadialGradient(x, y, 8, x, y, rad)
      gr.addColorStop(0, `rgba(148,148,148,${0.45 + r() * 0.25})`)
      gr.addColorStop(0.6, 'rgba(188,188,188,0.28)')
      gr.addColorStop(1, 'rgba(232,232,232,0)')
      g.fillStyle = gr
      g.beginPath(); g.ellipse(x, y, rad * (0.8 + r() * 0.5), rad * (0.5 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2); g.fill()
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(120,120,120,0.06)'
      g.fillRect(r() * 512, r() * 512, 3, 3)
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(3, 5)
    return t
  }

  // --- 材质库 ---
  const wallTex = makeConcreteTexture({ base: '#464f58', dark: '#30373f', withStripe: true, seed: 101 })
  wallTex.repeat.set(3.5, 1)
  const archTex = makeConcreteTexture({ base: '#3d454d', dark: '#2a3037', withStripe: false, seed: 202 })
  archTex.repeat.set(4, 2)
  const floorTex = makeFloorTexture()
  const hazardTex = makeHazardStripeTexture(2)
  const crateTex = makeCrateTexture('应急物资')
  const crateTexMed = makeCrateTexture('医疗 B-07')
  const wireTex = makeWireMeshTexture()
  const backTex = makeConcreteTexture({ base: '#3f474f', dark: '#293037', withStripe: true, seed: 303 })

  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.94, metalness: 0.04, envMapIntensity: 0.08, shadowSide: THREE.DoubleSide })
  const backWallMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.95, metalness: 0.05, envMapIntensity: 0.08, shadowSide: THREE.DoubleSide })
  const archMat = new THREE.MeshStandardMaterial({ map: archTex, roughness: 0.95, metalness: 0.04, envMapIntensity: 0.06, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })
  const ribMat = new THREE.MeshStandardMaterial({ color: '#2b3239', roughness: 0.82, metalness: 0.2, envMapIntensity: 0.14 })
  const pipeMat = new THREE.MeshStandardMaterial({ color: '#4c575e', roughness: 0.56, metalness: 0.52, envMapIntensity: 0.28 })
  const pipeRustMat = new THREE.MeshStandardMaterial({ color: '#5c4b42', roughness: 0.78, metalness: 0.35, envMapIntensity: 0.16 })
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: '#262d34', roughness: 0.52, metalness: 0.65, envMapIntensity: 0.28 })
  const doorSteelMat = new THREE.MeshStandardMaterial({ color: '#39424b', roughness: 0.5, metalness: 0.68, envMapIntensity: 0.3 })
  const woodBenchMat = new THREE.MeshStandardMaterial({ color: '#5a4738', roughness: 0.88, metalness: 0.04, envMapIntensity: 0.08 })
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.88, metalness: 0.08, envMapIntensity: 0.08 })
  const crateMedMat = new THREE.MeshStandardMaterial({ map: crateTexMed, roughness: 0.86, metalness: 0.08, envMapIntensity: 0.08 })
  const drumMat = new THREE.MeshStandardMaterial({ color: '#2c546e', roughness: 0.5, metalness: 0.22, envMapIntensity: 0.22 })
  const tarpMat = new THREE.MeshStandardMaterial({ color: '#4c5449', roughness: 0.95, metalness: 0.02, envMapIntensity: 0.05 })

  // 大厅尺寸（进一步加长增强纵深感！）
  const HALL_W = 11.4
  const HALL_HALF_W = HALL_W / 2
  const WALL_H = 3.15
  const Z_BACK = -12.8
  const Z_FRONT = 9.2
  const HALL_LEN = Z_FRONT - Z_BACK
  const Z_CENTER = (Z_FRONT + Z_BACK) / 2

  // 门洞尺寸（比之前略宽，双扇滑开后形成明显可见的室外窗口）
  const DOOR_OPENING_W = 3.9
  const DOOR_OPENING_H = 3.25

  // --- 主厅地面（哑光水泥带克制微湿肌理，无过曝白斑）---
  const floorRoughTex = makeFloorRoughnessTexture()
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(HALL_W, HALL_LEN),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughnessMap: floorRoughTex,
      roughness: 0.96,
      metalness: 0.04,
      envMapIntensity: 0.12
    })
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.z = Z_CENTER
  floor.receiveShadow = true
  scene.add(floor)

  // 中央引导黄黑地标线（从前景一直引向微开防爆门，极强透视引导）
  for (const gx of [-1.55, 1.55]) {
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, HALL_LEN - 2.0),
      new THREE.MeshStandardMaterial({ color: '#b08e35', roughness: 0.85, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -1 })
    )
    s.rotation.x = -Math.PI / 2
    s.position.set(gx, 0.008, Z_CENTER - 0.4)
    scene.add(s)
  }

  // --- 左侧墙面（在中后段留出 B-08 深处支通道，绝不挡主视线，强纵深！）---
  const CORR_Z1 = -8.6
  const CORR_Z2 = -11.4
  const leftWallMain = new THREE.Mesh(new THREE.PlaneGeometry(Z_FRONT - CORR_Z1, WALL_H), wallMat)
  leftWallMain.position.set(-HALL_HALF_W, WALL_H / 2, (Z_FRONT + CORR_Z1) / 2)
  leftWallMain.rotation.y = Math.PI / 2
  leftWallMain.castShadow = true
  leftWallMain.receiveShadow = true
  scene.add(leftWallMain)

  const leftWallFar = new THREE.Mesh(new THREE.PlaneGeometry(CORR_Z2 - Z_BACK, WALL_H), wallMat)
  leftWallFar.position.set(-HALL_HALF_W, WALL_H / 2, (CORR_Z2 + Z_BACK) / 2)
  leftWallFar.rotation.y = Math.PI / 2
  leftWallFar.castShadow = true
  leftWallFar.receiveShadow = true
  scene.add(leftWallFar)

  // B-08 纵深支通道（向左延伸 12 米，隐约透出远端冷青暗灯，男主不会走过去）
  const corrLen = 12.0
  const corrW = CORR_Z1 - CORR_Z2
  const corrCenterZ = (CORR_Z1 + CORR_Z2) / 2
  const corrMat = new THREE.MeshStandardMaterial({ color: '#242a2f', roughness: 0.96, envMapIntensity: 0.04 })
  const corrFloor = new THREE.Mesh(new THREE.PlaneGeometry(corrLen, corrW), new THREE.MeshStandardMaterial({ map: floorTex, color: '#7b8489', roughness: 0.9, envMapIntensity: 0.06 }))
  corrFloor.rotation.x = -Math.PI / 2
  corrFloor.position.set(-HALL_HALF_W - corrLen / 2, 0.005, corrCenterZ)
  scene.add(corrFloor)

  const corrCeil = new THREE.Mesh(new THREE.PlaneGeometry(corrLen, corrW), corrMat)
  corrCeil.rotation.x = Math.PI / 2
  corrCeil.position.set(-HALL_HALF_W - corrLen / 2, WALL_H - 0.1, corrCenterZ)
  scene.add(corrCeil)

  for (const cz of [CORR_Z1, CORR_Z2]) {
    const cw = new THREE.Mesh(new THREE.PlaneGeometry(corrLen, WALL_H), new THREE.MeshStandardMaterial({ color: '#293036', roughness: 0.94, envMapIntensity: 0.04, side: THREE.DoubleSide }))
    cw.position.set(-HALL_HALF_W - corrLen / 2, WALL_H / 2, cz)
    scene.add(cw)
  }
  const corrEnd = new THREE.Mesh(new THREE.PlaneGeometry(corrW, WALL_H), new THREE.MeshStandardMaterial({ color: '#14191c', roughness: 0.96, envMapIntensity: 0.02 }))
  corrEnd.rotation.y = Math.PI / 2
  corrEnd.position.set(-HALL_HALF_W - corrLen, WALL_H / 2, corrCenterZ)
  scene.add(corrEnd)

  // 支通道门框与拱肋重复递进
  for (const dx of [0.2, 3.6, 7.2, 10.6]) {
    const postF = new THREE.Mesh(new THREE.BoxGeometry(0.22, WALL_H, 0.22), ribMat)
    postF.position.set(-HALL_HALF_W - dx, WALL_H / 2, CORR_Z1 - 0.1)
    const postB = postF.clone()
    postB.position.z = CORR_Z2 + 0.1
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, corrW), ribMat)
    lintel.position.set(-HALL_HALF_W - dx, WALL_H - 0.12, corrCenterZ)
    scene.add(postF, postB, lintel)
  }
  const corrLampTube = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 1.2),
    new THREE.MeshStandardMaterial({ color: '#7b918d', roughness: 0.45, metalness: 0.1 })
  )
  corrLampTube.position.set(-HALL_HALF_W - 6.8, WALL_H - 0.28, corrCenterZ)
  scene.add(corrLampTube)

  const b08Sign = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.44, 1.35),
    new THREE.MeshStandardMaterial({ map: makeStencilTexture('B-08 →', '深层通道 · 禁止通行', { bg: '#2c343b', fg: '#cde0dc', accent: '#62b3a3' }), roughness: 0.7 })
  )
  b08Sign.position.set(-HALL_HALF_W + 0.04, 3.45, corrCenterZ)
  scene.add(b08Sign)

  // --- 右侧直墙（也在后段留一处深邃维护通道，左右呼应加强空间感！）---
  const R_CORR_Z1 = -8.6
  const R_CORR_Z2 = -11.4
  const rightWallMain = new THREE.Mesh(new THREE.PlaneGeometry(Z_FRONT - R_CORR_Z1, WALL_H), wallMat)
  rightWallMain.position.set(HALL_HALF_W, WALL_H / 2, (Z_FRONT + R_CORR_Z1) / 2)
  rightWallMain.rotation.y = -Math.PI / 2
  rightWallMain.castShadow = true
  rightWallMain.receiveShadow = true
  scene.add(rightWallMain)

  const rightWallFar = new THREE.Mesh(new THREE.PlaneGeometry(R_CORR_Z2 - Z_BACK, WALL_H), wallMat)
  rightWallFar.position.set(HALL_HALF_W, WALL_H / 2, (R_CORR_Z2 + Z_BACK) / 2)
  rightWallFar.rotation.y = -Math.PI / 2
  rightWallFar.castShadow = true
  rightWallFar.receiveShadow = true
  scene.add(rightWallFar)

  const rCorrLen = 10.5
  const rCorrFloor = new THREE.Mesh(new THREE.PlaneGeometry(rCorrLen, corrW), new THREE.MeshStandardMaterial({ map: floorTex, color: '#747d80', roughness: 0.9, envMapIntensity: 0.06 }))
  rCorrFloor.rotation.x = -Math.PI / 2
  rCorrFloor.position.set(HALL_HALF_W + rCorrLen / 2, 0.005, corrCenterZ)
  scene.add(rCorrFloor)
  const rCorrCeil = new THREE.Mesh(new THREE.PlaneGeometry(rCorrLen, corrW), corrMat)
  rCorrCeil.rotation.x = Math.PI / 2
  rCorrCeil.position.set(HALL_HALF_W + rCorrLen / 2, WALL_H - 0.1, corrCenterZ)
  scene.add(rCorrCeil)
  for (const cz of [R_CORR_Z1, R_CORR_Z2]) {
    const cw = new THREE.Mesh(new THREE.PlaneGeometry(rCorrLen, WALL_H), new THREE.MeshStandardMaterial({ color: '#272e32', roughness: 0.94, envMapIntensity: 0.04, side: THREE.DoubleSide }))
    cw.position.set(HALL_HALF_W + rCorrLen / 2, WALL_H / 2, cz)
    scene.add(cw)
  }
  const rCorrEnd = new THREE.Mesh(new THREE.PlaneGeometry(corrW, WALL_H), new THREE.MeshStandardMaterial({ color: '#13171a', roughness: 0.96, envMapIntensity: 0.02 }))
  rCorrEnd.rotation.y = -Math.PI / 2
  rCorrEnd.position.set(HALL_HALF_W + rCorrLen, WALL_H / 2, corrCenterZ)
  scene.add(rCorrEnd)
  for (const dx of [0.2, 3.4, 6.8, 9.6]) {
    const postF = new THREE.Mesh(new THREE.BoxGeometry(0.22, WALL_H, 0.22), ribMat)
    postF.position.set(HALL_HALF_W + dx, WALL_H / 2, R_CORR_Z1 - 0.1)
    const postB = postF.clone()
    postB.position.z = R_CORR_Z2 + 0.1
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, corrW), ribMat)
    lintel.position.set(HALL_HALF_W + dx, WALL_H - 0.12, corrCenterZ)
    scene.add(postF, postB, lintel)
  }
  const rCorrLamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 1.2),
    new THREE.MeshStandardMaterial({ color: '#8f7d65', roughness: 0.45, metalness: 0.1 })
  )
  rCorrLamp.position.set(HALL_HALF_W + 6.2, WALL_H - 0.28, corrCenterZ)
  scene.add(rCorrLamp)

  // --- 拱形顶棚（向上弯曲 +X -> -X 跨厅，沿 Z 延伸）---
  const archRadius = HALL_HALF_W
  const archGeo = new THREE.CylinderGeometry(archRadius, archRadius, HALL_LEN, 28, 1, true, -Math.PI / 2, Math.PI)
  archGeo.rotateX(-Math.PI / 2)
  const archCeiling = new THREE.Mesh(archGeo, archMat)
  archCeiling.scale.set(1, 0.56, 1)
  archCeiling.position.set(0, WALL_H, Z_CENTER)
  archCeiling.castShadow = true
  archCeiling.receiveShadow = true
  scene.add(archCeiling)

  // --- 仿 UE5 墙角/地面/顶棚接触环境遮蔽带 (Zero-cost Baked Corner AO) ---
  const makeAOGradTex = (dir = 'bottom') => {
    const c = document.createElement('canvas')
    c.width = 4; c.height = 64
    const g = c.getContext('2d')
    const gr = g.createLinearGradient(0, dir === 'bottom' ? 64 : 0, 0, dir === 'bottom' ? 0 : 64)
    gr.addColorStop(0, 'rgba(0,0,0,0.68)')
    gr.addColorStop(0.45, 'rgba(0,0,0,0.22)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 4, 64)
    return new THREE.CanvasTexture(c)
  }
  const aoBottomMat = new THREE.MeshBasicMaterial({ map: makeAOGradTex('bottom'), transparent: true, depthWrite: false, opacity: 0.92 })
  const aoTopMat = new THREE.MeshBasicMaterial({ map: makeAOGradTex('top'), transparent: true, depthWrite: false, opacity: 0.85 })
  const aoFloorMat = new THREE.MeshBasicMaterial({ map: makeAOGradTex('bottom'), transparent: true, depthWrite: false, opacity: 0.78 })
  // 墙脚垂直阴角 AO & 地面墙根阴角 AO（让墙体真正“压”在地面上）
  for (const side of [-1, 1]) {
    const wallBaseAO = new THREE.Mesh(new THREE.PlaneGeometry(HALL_LEN - 0.1, 0.58), aoBottomMat)
    wallBaseAO.position.set(side * (HALL_HALF_W - 0.015), 0.29, Z_CENTER)
    wallBaseAO.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2
    const wallTopAO = new THREE.Mesh(new THREE.PlaneGeometry(HALL_LEN - 0.1, 0.65), aoTopMat)
    wallTopAO.position.set(side * (HALL_HALF_W - 0.015), WALL_H - 0.32, Z_CENTER)
    wallTopAO.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2
    const floorEdgeAO = new THREE.Mesh(new THREE.PlaneGeometry(HALL_LEN - 0.1, 0.82), aoFloorMat)
    floorEdgeAO.rotation.x = -Math.PI / 2
    floorEdgeAO.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2
    floorEdgeAO.position.set(side * (HALL_HALF_W - 0.41), 0.006, Z_CENTER)
    scene.add(wallBaseAO, wallTopAO, floorEdgeAO)
  }
  // 后墙底部阴角 AO（避开门洞）
  const bwAoW = (HALL_W - DOOR_OPENING_W) / 2
  for (const side of [-1, 1]) {
    const bwAO = new THREE.Mesh(new THREE.PlaneGeometry(bwAoW, 0.62), aoBottomMat)
    bwAO.position.set(side * (DOOR_OPENING_W / 2 + bwAoW / 2), 0.31, Z_BACK + 0.025)
    const bwFloorAO = new THREE.Mesh(new THREE.PlaneGeometry(bwAoW, 0.78), aoFloorMat)
    bwFloorAO.rotation.x = -Math.PI / 2
    bwFloorAO.position.set(side * (DOOR_OPENING_W / 2 + bwAoW / 2), 0.006, Z_BACK + 0.39)
    scene.add(bwAO, bwFloorAO)
  }

  // --- 后墙（围绕气密门洞镂空！绝不挡住门外废土景象！启用 castShadow 阻挡室外光线！）---
  const sideWallW = (HALL_W + 0.4 - DOOR_OPENING_W) / 2
  const backWallL = new THREE.Mesh(new THREE.BoxGeometry(sideWallW, 6.8, 0.45), backWallMat)
  backWallL.position.set(-(DOOR_OPENING_W / 2 + sideWallW / 2), 3.2, Z_BACK - 0.22)
  const backWallR = new THREE.Mesh(new THREE.BoxGeometry(sideWallW, 6.8, 0.45), backWallMat)
  backWallR.position.set(DOOR_OPENING_W / 2 + sideWallW / 2, 3.2, Z_BACK - 0.22)
  const backWallTop = new THREE.Mesh(new THREE.BoxGeometry(DOOR_OPENING_W + 0.4, 3.6, 0.45), backWallMat)
  backWallTop.position.set(0, DOOR_OPENING_H + 1.8, Z_BACK - 0.22)
  backWallL.castShadow = backWallR.castShadow = backWallTop.castShadow = true
  backWallL.receiveShadow = backWallR.receiveShadow = backWallTop.receiveShadow = true
  scene.add(backWallL, backWallR, backWallTop)

  // 前封墙（防止环绕穿帮 + 阻挡外部平行光）
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(HALL_W + 0.4, 6.8, 0.4), backWallMat)
  frontWall.position.set(0, 3.2, Z_FRONT + 0.2)
  frontWall.castShadow = true
  frontWall.receiveShadow = true
  scene.add(frontWall)

  // --- 加强拱肋与壁柱（7 道递进强化纵深！）---
  const ribZPositions = [-11.6, -8.4, -5.2, -2.0, 1.2, 4.4, 7.6]
  for (const rz of ribZPositions) {
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.46, WALL_H + 0.1, 0.5), ribMat)
      col.position.set(side * (HALL_HALF_W - 0.2), WALL_H / 2, rz)
      col.castShadow = true
      col.receiveShadow = true
      scene.add(col)
    }
    const rib = new THREE.Mesh(new THREE.TorusGeometry(archRadius - 0.14, 0.24, 8, 28, Math.PI), ribMat)
    rib.scale.set(1, 0.56, 1)
    rib.position.set(0, WALL_H, rz)
    rib.castShadow = true
    scene.add(rib)
  }

  // --- 顶部通风管与走线管 ---
  const ductMain = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, HALL_LEN, 14), pipeMat)
  ductMain.rotation.x = Math.PI / 2
  ductMain.position.set(-2.35, 5.18, Z_CENTER)
  scene.add(ductMain)

  for (const [px, py, r, mat] of [
    [2.55, 5.02, 0.14, pipeRustMat],
    [2.9, 4.84, 0.08, pipeMat],
    [-4.95, 2.75, 0.09, pipeRustMat],
    [4.95, 2.65, 0.1, pipeMat]
  ]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, HALL_LEN, 10), mat)
    p.rotation.x = Math.PI / 2
    p.position.set(px, py, Z_CENTER)
    scene.add(p)
  }

  // --- 悬挂长条应急灯管（5 盏纵深引导）---
  const ceilingLights = []
  const fixtureMat = new THREE.MeshStandardMaterial({ color: '#242b31', roughness: 0.6, metalness: 0.65 })
  const lightZs = [-10.0, -6.4, -2.8, 0.8, 4.4]
  lightZs.forEach((lz, i) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.28), fixtureMat)
    housing.position.set(0, 4.88, lz)
    scene.add(housing)
    for (const sx of [-0.75, 0.75]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 6), fixtureMat)
      rod.position.set(sx, 5.55, lz)
      scene.add(rod)
    }
    const isWarm = i === 0 || i === 4
    // 灯管本身不自发光：由 UE5 发光点列表中的 RectLight / PointLight 真实照明
    const tubeMat = new THREE.MeshStandardMaterial({
      color: isWarm ? '#c9b79f' : '#aab5b2',
      roughness: 0.35,
      metalness: 0.05
    })
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.14), tubeMat)
    tube.position.set(0, 4.8, lz)
    scene.add(tube)

    ceilingLights.push({ tubeMat })
  })

  // --- 微开的双扇气密防爆铁门（留出 ~1.5m 门缝看门外废土景象，但不会出去！）---
  const blastDoor = new THREE.Group()
  blastDoor.position.set(0, 0, Z_BACK + 0.04)

  // 厚重外框
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.52, 0.65), steelDarkMat)
  frameTop.position.set(0, DOOR_OPENING_H + 0.24, 0.04)
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.5, DOOR_OPENING_H + 0.5, 0.65), steelDarkMat)
  frameL.position.set(-(DOOR_OPENING_W / 2 + 0.24), (DOOR_OPENING_H + 0.4) / 2, 0.04)
  const frameR = frameL.clone()
  frameR.position.x = DOOR_OPENING_W / 2 + 0.24
  frameTop.castShadow = frameL.castShadow = frameR.castShadow = true
  blastDoor.add(frameTop, frameL, frameR)

  // 双扇可滑动重型门板（初始各向外滑开 0.78m，留下 1.56m 清晰视野缝隙）
  const leafW = DOOR_OPENING_W / 2 + 0.06
  const leafGeo = new THREE.BoxGeometry(leafW, DOOR_OPENING_H, 0.28)
  const leftDoor = new THREE.Group()
  const leftSlab = new THREE.Mesh(leafGeo, doorSteelMat)
  leftSlab.position.set(-leafW / 2, DOOR_OPENING_H / 2, 0)
  leftSlab.castShadow = leftSlab.receiveShadow = true
  const leftStripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, DOOR_OPENING_H, 0.3), new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.7 }))
  leftStripe.position.set(-0.1, DOOR_OPENING_H / 2, 0)
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#b54632', roughness: 0.45, metalness: 0.5 })
  const wheel = new THREE.Group()
  wheel.position.set(-0.82, 1.55, 0.22)
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.04, 10, 24), wheelMat))
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 8), wheelMat)
    spoke.rotation.z = (i * Math.PI) / 4
    wheel.add(spoke)
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12), steelDarkMat)
  hub.rotation.x = Math.PI / 2
  wheel.add(hub)
  leftDoor.add(leftSlab, leftStripe, wheel)
  leftDoor.position.set(-0.78, 0, -0.02)

  const rightDoor = new THREE.Group()
  const rightSlab = new THREE.Mesh(leafGeo, doorSteelMat)
  rightSlab.position.set(leafW / 2, DOOR_OPENING_H / 2, 0)
  rightSlab.castShadow = rightSlab.receiveShadow = true
  const rightStripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, DOOR_OPENING_H, 0.3), new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.7 }))
  rightStripe.position.set(0.1, DOOR_OPENING_H / 2, 0)
  const portFrame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.12), steelDarkMat)
  portFrame.position.set(0.75, 1.98, 0.14)
  const portGlassMat = new THREE.MeshStandardMaterial({ color: '#6b7d65', transparent: true, opacity: 0.42, roughness: 0.25, metalness: 0.1 })
  const portGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), portGlassMat)
  portGlass.position.set(0.75, 1.98, 0.21)
  rightDoor.add(rightSlab, rightStripe, portFrame, portGlass)
  rightDoor.position.set(0.78, 0, -0.02)

  blastDoor.add(leftDoor, rightDoor)

  // 黄黑警戒门槛
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.1, 0.62), new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.7 }))
  threshold.position.set(0, 0.05, 0.22)
  blastDoor.add(threshold)

  // 门缝斜射入大厅地面的室外灰黄/幽绿逆光光带（电影感核心！）
  const shaftCanvas = document.createElement('canvas')
  shaftCanvas.width = 256
  shaftCanvas.height = 512
  const sg = shaftCanvas.getContext('2d')
  const gradShaft = sg.createLinearGradient(0, 0, 0, 512)
  gradShaft.addColorStop(0, 'rgba(195, 218, 128, 0.55)')
  gradShaft.addColorStop(0.42, 'rgba(130, 195, 120, 0.24)')
  gradShaft.addColorStop(1, 'rgba(80, 140, 100, 0)')
  sg.fillStyle = gradShaft
  sg.beginPath()
  sg.moveTo(86, 0)
  sg.lineTo(170, 0)
  sg.lineTo(252, 512)
  sg.lineTo(4, 512)
  sg.closePath()
  sg.fill()
  const shaftTex = new THREE.CanvasTexture(shaftCanvas)
  const lightShaftFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 7.2),
    new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, depthWrite: false, opacity: 0 })
  )
  lightShaftFloor.visible = false
  lightShaftFloor.rotation.x = -Math.PI / 2
  lightShaftFloor.position.set(0, 0.02, 4.35)
  blastDoor.add(lightShaftFloor)

  // 门缝假贴地光片与薄雾默认隐藏（光线改由 UE5 发光点真实投射）
  const radGlowMat = new THREE.MeshStandardMaterial({ color: '#687d6d', transparent: true, opacity: 0.0, roughness: 0.9 })
  const radSeamBottom = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 0.14), radGlowMat)
  radSeamBottom.visible = false
  radSeamBottom.position.set(0, 0.11, 0.18)
  blastDoor.add(radSeamBottom)

  const radMistCanvas = document.createElement('canvas')
  radMistCanvas.width = 256
  radMistCanvas.height = 128
  const mg = radMistCanvas.getContext('2d')
  const rmg = mg.createRadialGradient(128, 128, 12, 128, 128, 120)
  rmg.addColorStop(0, 'rgba(130,235,135,0.34)')
  rmg.addColorStop(0.55, 'rgba(110,180,105,0.14)')
  rmg.addColorStop(1, 'rgba(0,0,0,0)')
  mg.fillStyle = rmg
  mg.fillRect(0, 0, 256, 128)
  const radMist = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 3.6),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(radMistCanvas), transparent: true, depthWrite: false, opacity: 0 })
  )
  radMist.visible = false
  radMist.rotation.x = -Math.PI / 2
  radMist.position.set(0, 0.05, 1.5)
  blastDoor.add(radMist)

  // 门顶暗红警示灯壳（本体不自发光，由 UE5 PointLight_DoorBeacon 照射）
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.16, 14), steelDarkMat)
  beaconBase.position.set(0, DOOR_OPENING_H + 0.62, 0.25)
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#7d2a24',
    roughness: 0.25,
    metalness: 0.1
  })
  const beaconMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.24, 14), beaconMat)
  beaconMesh.position.set(0, DOOR_OPENING_H + 0.8, 0.25)
  blastDoor.add(beaconBase, beaconMesh)

  // 门顶 B-07 编号标识牌
  const b07Banner = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.86, 0.08),
    new THREE.MeshStandardMaterial({ map: makeStencilTexture('B-07', '地下防空避难所 · 气密隔离区'), roughness: 0.72 })
  )
  b07Banner.position.set(0, DOOR_OPENING_H + 1.5, 0.12)
  blastDoor.add(b07Banner)

  scene.add(blastDoor)

  // --- 门外灾变初期废土景象（透过微开防爆门清晰可见，但绝不出去！）---
  const outsideGroup = new THREE.Group()
  outsideGroup.position.set(0, 0, Z_BACK - 0.35)

  // 室外过渡斜坡/混凝土外廊
  const entryTunnel = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 3.6),
    new THREE.MeshStandardMaterial({ color: '#434a45', roughness: 0.88 })
  )
  entryTunnel.rotation.x = -Math.PI / 2
  entryTunnel.position.set(0, 0.01, -1.8)
  outsideGroup.add(entryTunnel)

  // 室外混凝土门廊侧翼与顶棚（防止门缝斜看漏空）
  const outWallMat = new THREE.MeshStandardMaterial({ color: '#39403a', roughness: 0.92, envMapIntensity: 0.06 })
  for (const sx of [-2.8, 2.8]) {
    const ow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 3.6), outWallMat)
    ow.position.set(sx, 2.1, -1.8)
    ow.castShadow = ow.receiveShadow = true
    outsideGroup.add(ow)
  }
  const outRoof = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.4, 3.6), outWallMat)
  outRoof.position.set(0, 3.85, -1.8)
  outRoof.castShadow = outRoof.receiveShadow = true
  outsideGroup.add(outRoof)

  // 室外破损柏油街面（Z: -3.6 ~ -26）
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ map: makeAsphaltTexture(), roughness: 0.92, metalness: 0.06 })
  )
  road.rotation.x = -Math.PI / 2
  road.position.set(0, 0.02, -15.2)
  outsideGroup.add(road)

  // 废土末日天幕（物理受光材质，无室外光时保持暗黑）
  const skyTex = makeApocalypseSkyTexture()
  const skyBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 15.5),
    new THREE.MeshStandardMaterial({ map: skyTex, roughness: 1.0, metalness: 0.0, fog: false })
  )
  skyBackdrop.position.set(0, 5.2, -25.5)
  outsideGroup.add(skyBackdrop)

  // 远近废墟楼宇剪影（物理受光，无自发光窗）
  const buildingSpecs = [
    [-6.6, 5.8, 3.2, -19.5, 0.02, 11],
    [-3.1, 4.6, 2.5, -17.5, -0.05, 12], // 左侧歪斜办公楼
    [-1.4, 3.8, 1.8, -22.5, 0.03, 13],  // 远景楼影
    [1.6, 4.2, 1.9, -22.0, -0.04, 14],  // 远景楼影
    [3.3, 5.2, 2.6, -18.0, 0.06, 15],   // 右侧半塌建筑
    [6.8, 6.4, 3.4, -19.8, -0.02, 16]
  ]
  for (const [bx, bh, bw, bz, tiltZ, seed] of buildingSpecs) {
    const bMat = new THREE.MeshStandardMaterial({ map: makeBuildingFacadeTexture(seed), roughness: 0.9, metalness: 0.05, fog: true })
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw * 0.8), bMat)
    b.position.set(bx, bh / 2 - 0.1, bz)
    b.rotation.z = tiltZ
    outsideGroup.add(b)
  }

  // 室外歪斜路灯杆（灯壳不自发光）
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2b302d', roughness: 0.7 })
  const streetLamp = new THREE.Group()
  streetLamp.position.set(-1.35, 0, -7.8)
  streetLamp.rotation.z = -0.14
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.6, 8), poleMat)
  pole.position.y = 1.8
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), poleMat)
  arm.position.set(0.42, 3.55, 0)
  const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.16), new THREE.MeshStandardMaterial({ color: '#9c8f6e', roughness: 0.4 }))
  lampHead.position.set(0.8, 3.5, 0)
  streetLamp.add(pole, arm, lampHead)
  outsideGroup.add(streetLamp)

  // 室外弃置轿车轮廓（停在斜对面，强化“刚爆发逃难”）
  const carGroup = new THREE.Group()
  carGroup.position.set(0.95, 0, -9.8)
  carGroup.rotation.y = 0.42
  const carMat = new THREE.MeshStandardMaterial({ color: '#39403e', roughness: 0.6, metalness: 0.35 })
  const carBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.56, 3.2), carMat)
  carBody.position.y = 0.46
  const carTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.5, 1.65), carMat)
  carTop.position.set(0, 0.94, -0.15)
  const tailLightMat = new THREE.MeshStandardMaterial({ color: '#7a2b25', roughness: 0.35 })
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.06), tailLightMat)
  tl.position.set(-0.5, 0.52, 1.61)
  const tr = tl.clone()
  tr.position.x = 0.5
  carGroup.add(carBody, carTop, tl, tr)
  outsideGroup.add(carGroup)

  // 室外倾倒的交通隔离墩与零星碎石
  for (const [cx, cz, ry] of [[-0.5, -5.8, 0.35], [0.55, -6.2, -0.5], [-0.15, -11.5, 1.1]]) {
    const cone = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.25), new THREE.MeshStandardMaterial({ color: '#5c5e54', roughness: 0.9 }))
    cone.position.set(cx, 0.26, cz)
    cone.rotation.y = ry
    outsideGroup.add(cone)
  }

  // 室外低矮灰绿辐射雾片（柔和飘浮在门外路面）
  const outFogCanvas = document.createElement('canvas')
  outFogCanvas.width = 512
  outFogCanvas.height = 128
  const ofg = outFogCanvas.getContext('2d')
  const fogG = ofg.createLinearGradient(0, 0, 0, 128)
  fogG.addColorStop(0, 'rgba(170, 195, 120, 0)')
  fogG.addColorStop(0.55, 'rgba(155, 185, 115, 0.28)')
  fogG.addColorStop(1, 'rgba(130, 165, 95, 0.42)')
  ofg.fillStyle = fogG
  ofg.fillRect(0, 0, 512, 128)
  const outsideFog = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 3.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(outFogCanvas), transparent: true, depthWrite: false, fog: false, opacity: 0 })
  )
  outsideFog.visible = false
  outsideFog.position.set(0, 1.15, -6.5)
  outsideGroup.add(outsideFog)

  scene.add(outsideGroup)

  // --- 左侧墙面标识与应急信息屏（零自发光，需灯光照亮）---
  const exitSignTex = makeExitSignTexture()
  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.34, 0.08),
    new THREE.MeshStandardMaterial({ map: exitSignTex, roughness: 0.45, metalness: 0.05 })
  )
  exitSign.position.set(-3.15, 3.55, Z_BACK + 0.06)
  scene.add(exitSign)

  const wallTagL = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.76),
    new THREE.MeshStandardMaterial({ map: makeStencilTexture('07', 'ZONE A · 临时安置', { bg: '#3e464f' }), roughness: 0.85 })
  )
  wallTagL.position.set(-HALL_HALF_W + 0.02, 2.25, -1.1)
  wallTagL.rotation.y = Math.PI / 2
  scene.add(wallTagL)

  const screenTex = makeEmergencyScreenTexture()
  const infoScreenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    roughness: 0.32,
    metalness: 0.05
  })
  const infoScreenHousing = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.08, 0.14), steelDarkMat)
  infoScreenHousing.position.set(-3.85, 2.48, Z_BACK + 0.18)
  const infoScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 0.92), infoScreenMat)
  infoScreen.position.set(-3.85, 2.48, Z_BACK + 0.26)
  scene.add(infoScreenHousing, infoScreen)

  // --- 左侧值守登记台（略微贴左，保持中央视线完全敞开）---
  const desk = new THREE.Group()
  desk.position.set(-3.85, 0, -7.2)
  const deskBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.96, 0.82), new THREE.MeshStandardMaterial({ color: '#39414a', roughness: 0.72, metalness: 0.35 }))
  deskBody.position.y = 0.48
  deskBody.castShadow = deskBody.receiveShadow = true
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.08, 0.92), new THREE.MeshStandardMaterial({ color: '#4d565e', roughness: 0.68, metalness: 0.25, envMapIntensity: 0.16 }))
  deskTop.position.y = 0.99
  deskTop.castShadow = deskTop.receiveShadow = true
  const radioBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.22), new THREE.MeshStandardMaterial({ color: '#272c32', roughness: 0.6, metalness: 0.4 }))
  radioBox.position.set(-0.55, 1.14, -0.1)
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.015, 0.55, 6), steelDarkMat)
  ant.position.set(-0.45, 1.48, -0.1)
  const clipboard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.36), woodBenchMat)
  clipboard.position.set(0.35, 1.04, 0.1)
  clipboard.rotation.y = 0.25
  const deskLampShade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 12), new THREE.MeshStandardMaterial({ color: '#2f5d50', roughness: 0.5 }))
  deskLampShade.position.set(0.75, 1.38, -0.18)
  const deskLampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.36, 8), steelDarkMat)
  deskLampStem.position.set(0.75, 1.2, -0.18)
  desk.add(deskBody, deskTop, radioBox, ant, clipboard, deskLampShade, deskLampStem)
  scene.add(desk)

  // --- 右侧铁网隔离区（略贴右墙，让中央纵深通道完全通透！）---
  const cageGroup = new THREE.Group()
  const wireMat = new THREE.MeshStandardMaterial({
    map: wireTex,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    roughness: 0.6,
    metalness: 0.6
  })

  const cageX = 2.9
  const cagePostPositions = [
    [cageX, -1.2],
    [cageX, -3.4],
    [cageX, -5.2],
    [5.55, -5.2],
    [5.55, -1.2]
  ]
  for (const [cx, cz] of cagePostPositions) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.55, 0.11), steelDarkMat)
    p.position.set(cx, 1.275, cz)
    p.castShadow = true
    cageGroup.add(p)
  }
  const topRailZ = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 4.05), steelDarkMat)
  topRailZ.position.set(cageX, 2.52, -3.2)
  const topRailBack = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.08, 0.08), steelDarkMat)
  topRailBack.position.set((cageX + 5.55) / 2, 2.52, -5.2)
  const topRailFront = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.08, 0.08), steelDarkMat)
  topRailFront.position.set((cageX + 5.55) / 2, 2.52, -1.2)
  cageGroup.add(topRailZ, topRailBack, topRailFront)

  const meshSideBack = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.42), wireMat)
  meshSideBack.rotation.y = Math.PI / 2
  meshSideBack.position.set(cageX, 1.24, -4.3)
  const meshBack = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 2.42), wireMat)
  meshBack.position.set((cageX + 5.55) / 2, 1.24, -5.2)
  const meshFront = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 2.42), wireMat)
  meshFront.position.set((cageX + 5.55) / 2, 1.24, -1.2)
  cageGroup.add(meshSideBack, meshBack, meshFront)

  const cageDoor = new THREE.Group()
  cageDoor.position.set(cageX, 0, -1.2)
  const doorMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.38), wireMat)
  doorMesh.rotation.y = Math.PI / 2
  doorMesh.position.set(0, 1.23, -1.08)
  const doorEdge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.42, 0.08), steelDarkMat)
  doorEdge.position.set(0, 1.23, -2.14)
  cageDoor.add(doorMesh, doorEdge)
  cageDoor.rotation.y = -0.35
  cageGroup.add(cageDoor)

  const isoSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.52),
    new THREE.MeshStandardMaterial({ map: makeStencilTexture('隔离区', '检疫待查 · 禁止擅入', { bg: '#45302a', fg: '#f6d6c2', accent: '#d84534' }), roughness: 0.7 })
  )
  isoSign.position.set((cageX + 5.55) / 2, 2.75, -1.16)
  cageGroup.add(isoSign)

  const alarmBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.14), new THREE.MeshStandardMaterial({ color: '#9c2c24', roughness: 0.45 }))
  alarmBox.position.set(cageX, 1.38, -1.08)
  const alarmButtonMat = new THREE.MeshStandardMaterial({ color: '#9c2c24', roughness: 0.35, metalness: 0.1 })
  const alarmButton = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12), alarmButtonMat)
  alarmButton.rotation.x = Math.PI / 2
  alarmButton.position.set(cageX, 1.38, -1.0)
  cageGroup.add(alarmBox, alarmButton)

  scene.add(cageGroup)

  // --- 可移动金属隔离栏（移到偏右，绝不遮挡门缝纵深视线）---
  const barricade = createBarricade(hazardTex)
  barricade.position.set(2.15, 0, -1.75)
  barricade.rotation.y = -0.38
  scene.add(barricade)

  // --- 两侧避难长椅与卷起地铺 ---
  const benchPositions = [
    [-4.55, -3.6, Math.PI / 2],
    [-4.55, 0.2, Math.PI / 2],
    [-4.55, 4.1, Math.PI / 2],
    [4.55, 1.9, -Math.PI / 2],
    [4.55, 4.8, -Math.PI / 2]
  ]
  for (const [bx, bz, rot] of benchPositions) {
    const b = createBench(woodBenchMat, steelDarkMat)
    b.position.set(bx, 0, bz)
    b.rotation.y = rot
    scene.add(b)
  }

  for (const [mx, mz, mr] of [
    [-3.55, 2.75, 0.3],
    [-3.25, 0.85, -0.2],
    [3.85, 2.9, 0.15],
    [4.05, -2.65, -0.3]
  ]) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.92, 12), tarpMat)
    roll.rotation.z = Math.PI / 2
    roll.rotation.y = mr
    roll.position.set(mx, 0.14, mz)
    roll.castShadow = true
    scene.add(roll)
  }

  // --- 左前景男主苏醒角 ---
  const c1 = createSupplyCrate(0.92, 0.68, 0.68, crateMat)
  c1.position.set(-3.55, 0.34, 2.15)
  c1.rotation.y = 0.22
  const c2 = createSupplyCrate(0.68, 0.56, 0.56, crateMedMat)
  c2.position.set(-3.65, 0.96, 2.08)
  c2.rotation.y = -0.18
  const c3 = createSupplyCrate(0.84, 0.52, 0.62, crateMat)
  c3.position.set(-2.7, 0.26, 2.55)
  c3.rotation.y = -0.34
  scene.add(c1, c2, c3)

  const drum1 = createWaterDrum(drumMat)
  drum1.position.set(-4.55, 0, 2.2)
  const drum2 = createWaterDrum(drumMat)
  drum2.position.set(4.35, 0, -6.4)
  scene.add(drum1, drum2)

  const c4 = createSupplyCrate(1.0, 0.72, 0.7, crateMat)
  c4.position.set(4.15, 0.36, -7.2)
  c4.rotation.y = -0.25
  const c5 = createSupplyCrate(0.75, 0.6, 0.6, crateMedMat)
  c5.position.set(4.25, 1.02, -7.1)
  c5.rotation.y = 0.32
  scene.add(c4, c5)

  // 靠墙金属杆（片段 4 主角武器）
  const metalPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 1.38, 10),
    new THREE.MeshStandardMaterial({ color: '#7e8891', roughness: 0.35, metalness: 0.8 })
  )
  metalPipe.position.set(-2.28, 0.66, 2.28)
  metalPipe.rotation.z = 0.22
  metalPipe.rotation.x = -0.14
  metalPipe.castShadow = true
  scene.add(metalPipe)

  const extBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.56, 12),
    new THREE.MeshStandardMaterial({ color: '#a83328', roughness: 0.4, metalness: 0.35 })
  )
  extBody.position.set(-5.25, 0.28, -5.6)
  extBody.castShadow = true
  scene.add(extBody)

  // --- 悬浮辐射尘埃粒子 ---
  const dustCount = 150
  const dustPos = new Float32Array(dustCount * 3)
  const rand = seededRandom(909)
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rand() - 0.5) * 9.8
    dustPos[i * 3 + 1] = 0.4 + rand() * 4.4
    dustPos[i * 3 + 2] = Z_BACK + 0.6 + rand() * 20.5
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: '#7a807d', size: 0.045, transparent: true, opacity: 0.22, depthWrite: false })
  )
  scene.add(dustPoints)

  // --- 所有光源统一交由 lights.js（UE5 灯光分类管理器）创建与控制 ---
  // scene.js 内不预埋任何隐藏光源，关闭所有发光点时场景与人物完全处于纯黑无光状态！

  // --- 程序化 PMREM 室内环境反射贴图（仅作用于金属高光，强度严格由 SkyLight 控制）---
  const buildEnvironment = (renderer) => {
    const pmrem = new THREE.PMREMGenerator(renderer)
    pmrem.compileEquirectangularShader()
    const envScene = new THREE.Scene()
    envScene.background = new THREE.Color('#090d11')
    for (const lz of [-9, -3, 3, 8]) {
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 0.45),
        new THREE.MeshBasicMaterial({ color: lz < 0 ? '#d8ebe5' : '#ffcf91' })
      )
      strip.rotation.x = Math.PI / 2
      strip.position.set(0, 5.2, lz)
      envScene.add(strip)
    }
    const doorCard = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 3.8),
      new THREE.MeshBasicMaterial({ color: '#c4e888' })
    )
    doorCard.position.set(0, 1.8, -11.5)
    envScene.add(doorCard)
    const greenCard = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 2.4),
      new THREE.MeshBasicMaterial({ color: '#45d682' })
    )
    greenCard.rotation.y = -Math.PI / 2
    greenCard.position.set(5.4, 2.0, -3.1)
    envScene.add(greenCard)

    const envRT = pmrem.fromScene(envScene, 0.04)
    scene.environment = envRT.texture
    // 初始归零，严格由 lights.js 的 SkyLight 驱动
    scene.environmentIntensity = 0.0
    pmrem.dispose()
    return envRT.texture
  }

  return {
    floor,
    lights: {},
    buildEnvironment,
    sky: null,
    defaultCamera: { position: [0.0, 2.15, 7.1], target: [0.0, 1.55, -8.5] },
    refs: {
      blastDoor,
      leftDoor,
      rightDoor,
      outsideGroup,
      outsideFog,
      lightShaftFloor,
      beaconMesh,
      beaconMat,
      radGlowMat,
      radMist,
      portGlassMat,
      infoScreen,
      barricade,
      cageDoor,
      alarmButton,
      alarmButtonMat,
      metalPipe,
      ceilingLights,
      dustPoints
    }
  }
}
