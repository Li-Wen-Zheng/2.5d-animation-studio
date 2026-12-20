import * as THREE from 'three'

/**
 * Step 3b：2D 人物（Canvas 绘制，融入 3D 场景）
 * --------------------------------------------------
 * 仅在 Step 3a（3D 场景）经用户确认满意后，再制作并调整本文件。
 * 预览命令：node scripts/preview.mjs <项目名> --ep <集号> --stage characters
 */
function makeShadowTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 60)
  grad.addColorStop(0, 'rgba(18, 16, 30, 0.62)')
  grad.addColorStop(1, 'rgba(18, 16, 30, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function drawPlaceholderCharacter(g, w, h, spec, pose = {}) {
  const { primary = '#ff9e74', secondary = '#334155', accent = '#fff3c4', outline = '#1e2230' } = spec.palette ?? {}
  const bob = pose.bob ?? 0
  const tilt = pose.tilt ?? 0
  const armWave = pose.armWave ?? 0
  const blink = pose.blink ?? false

  g.clearRect(0, 0, w, h)
  g.save()
  g.translate(w / 2, h - 24 + bob)
  g.rotate(tilt)
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.strokeStyle = outline
  g.lineWidth = 8

  // 腿
  g.fillStyle = secondary
  for (const sx of [-28, 28]) {
    g.beginPath()
    g.roundRect(sx - 16, -98, 32, 92, 14)
    g.fill()
    g.stroke()
  }

  // 身体
  g.fillStyle = primary
  g.beginPath()
  g.roundRect(-54, -220, 108, 134, 28)
  g.fill()
  g.stroke()

  // 围巾 / 领口装饰
  g.fillStyle = accent
  g.beginPath()
  g.roundRect(-42, -224, 84, 24, 12)
  g.fill()
  g.stroke()

  // 手臂
  g.fillStyle = primary
  g.save()
  g.translate(-56, -196)
  g.rotate(0.18 + armWave)
  g.beginPath()
  g.roundRect(-16, 0, 32, 98, 16)
  g.fill()
  g.stroke()
  g.restore()

  g.save()
  g.translate(56, -196)
  g.rotate(-0.18 - armWave * 0.4)
  g.beginPath()
  g.roundRect(-16, 0, 32, 98, 16)
  g.fill()
  g.stroke()
  g.restore()

  // 头部
  g.fillStyle = '#ffe7d1'
  g.beginPath()
  g.arc(0, -286, 62, 0, Math.PI * 2)
  g.fill()
  g.stroke()

  // 眼睛
  g.fillStyle = outline
  for (const ex of [-22, 22]) {
    if (blink) {
      g.beginPath()
      g.moveTo(ex - 9, -286)
      g.lineTo(ex + 9, -286)
      g.stroke()
    } else {
      g.beginPath()
      g.ellipse(ex, -286, 7.5, 11, 0, 0, Math.PI * 2)
      g.fill()
    }
  }

  // 微笑
  g.lineWidth = 5
  g.beginPath()
  g.arc(0, -268, 14, 0.2, Math.PI - 0.2)
  g.stroke()

  g.restore()
}

export function createActors(scene) {
  const shadowTex = makeShadowTexture()
  const specs = [
    {
      id: 'hero',
      name: '主角（占位）',
      position: [0, 0, 0],
      height: 1.75,
      palette: { primary: '#ff9e74', secondary: '#334155', accent: '#fff3c4', outline: '#1e2230' }
    }
  ]

  const group = new THREE.Group()
  scene.add(group)

  const actors = specs.map((spec) => {
    const canvas = document.createElement('canvas')
    canvas.width = 360
    canvas.height = 420
    const ctx = canvas.getContext('2d')
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace

    const aspect = canvas.width / canvas.height
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.height * aspect, spec.height),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide })
    )
    mesh.position.set(spec.position[0], spec.height / 2, spec.position[2])

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.height * 0.68, spec.height * 0.26),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.set(spec.position[0], 0.01, spec.position[2])

    group.add(mesh, shadow)

    const actor = {
      id: spec.id,
      name: spec.name,
      spec,
      mesh,
      shadow,
      setPose(pose = {}) {
        drawPlaceholderCharacter(ctx, canvas.width, canvas.height, spec, pose)
        tex.needsUpdate = true
      },
      setPosition(x, y, z) {
        mesh.position.set(x, spec.height / 2 + y, z)
        shadow.position.set(x, 0.01, z)
        const s = Math.max(0.45, 1 - y * 0.35)
        shadow.scale.set(s, s, 1)
      }
    }
    actor.setPose({})
    return actor
  })

  return { group, actors, byId: Object.fromEntries(actors.map((a) => [a.id, a])) }
}
