import * as THREE from 'three'

/**
 * actors/core.js — HD-2D 2.5D 人物共用绘图引擎与无缝 8 方向骨骼装配器 (v2 精绘版)
 * -----------------------------------------------------------------------------
 * 升级亮点：
 * 1. 2× 超采样渲染（头 352×352 / 躯干 360×480 / 肢体 168×352）+ 细腻暖炭墨线（LW=2.0~2.4）
 * 2. 统一像素世界比例 P = 0.00238 * H，消除拉伸与断节：
 *    - 躯干下摆/骨盆自然包覆大腿顶圆，迈步大跨幅也严丝合缝
 *    - 颈柱平滑插入衣领后层，零悬浮头颅
 *    - 肩袖圆头贴合躯干肩线，自然摆臂不脱臼
 *    - 鞋底严密贴合 y = 0 接触阴影
 * 3. Rick & Morty × HD-2D 高辨识度插画美学：
 *    - 收腰/宽肩/驼背/微胖等差异化有机廓形（告别直筒圆角矩形）
 *    - 分层赛璐璐二分阴影 + 微弱环境色边缘光
 *    - 灵动层次感发型、C 型自然耳廓、高光眼镜、褶皱口罩、折线瞳孔、分层张口
 */

export const INK = '#1b1817'
export const LW = 2.2
export const SS = 2 // 2× 超采样倍增倍率
export const SLOTS = ['front', 'front34', 'side', 'back34', 'back']

// 逻辑画布尺寸（实际 Canvas 乘以 SS）
export const TORSO_W = 180
export const TORSO_H = 240
export const TORSO_OX = 90
export const TORSO_OY = 172 // y=0 为腰胯/骨盆枢轴，-152 为肩线，+18~+60 为衣摆/裙摆

export const HEAD_W = 176
export const HEAD_H = 176
export const HEAD_OX = 88
export const HEAD_OY = 96  // 头颅中心；颈底延至 +68（插入衣领）

export const LEG_W = 96
export const LEG_H = 176
export const LEG_PIVOT_Y = 22
export const LEG_SOLE_Y = 172 // 22 -> 172 = 150px 精确落地

export const ARM_W = 84
export const ARM_H = 164
export const ARM_PIVOT_Y = 22

export const PART_TEX_W = TORSO_W
export const PART_TEX_H = TORSO_H
export const HEAD_TEX_W = HEAD_W
export const HEAD_TEX_H = HEAD_H

const P_FACTOR = 0.00238 // 每逻辑像素对应角色身高比例

export function normalizeAngle(rad) {
  let a = rad
  while (a > Math.PI) a -= Math.PI * 2
  while (a <= -Math.PI) a += Math.PI * 2
  return a
}

export function angleToDirSpec(relAngle) {
  const step = Math.PI / 4
  const idx = ((Math.round(relAngle / step) % 8) + 8) % 8
  switch (idx) {
    case 0: return { idx, slot: 0, flip: false }
    case 1: return { idx, slot: 1, flip: true }
    case 2: return { idx, slot: 2, flip: true }
    case 3: return { idx, slot: 3, flip: true }
    case 4: return { idx, slot: 4, flip: false }
    case 5: return { idx, slot: 3, flip: false }
    case 6: return { idx, slot: 2, flip: false }
    default: return { idx, slot: 1, flip: false }
  }
}

/** 颜色明暗微调工具（避免写死阴影颜色） */
export function shadeHex(hex, amount = -0.18) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return hex
  let c = hex.slice(1)
  if (c.length === 3) c = c.split('').map((ch) => ch + ch).join('')
  const n = parseInt(c, 16)
  if (Number.isNaN(n)) return hex
  let r = (n >> 16) & 255
  let g = (n >> 8) & 255
  let b = n & 255
  if (amount < 0) {
    const f = 1 + amount
    r = Math.round(r * f)
    g = Math.round(g * f)
    b = Math.round(b * Math.min(1, f + 0.03)) // 阴影微偏冷
  } else {
    r = Math.round(r + (255 - r) * amount)
    g = Math.round(g + (255 - g) * amount)
    b = Math.round(b + (255 - b) * amount)
  }
  return `rgb(${Math.max(0, Math.min(255, r))},${Math.max(0, Math.min(255, g))},${Math.max(0, Math.min(255, b))})`
}

/** 赛璐璐核心笔法：填充 -> 裁剪内阴影与边缘反光 -> 闭合细炭墨线 */
export function fillRimStroke(ctx, buildPath, fillStyle, insideFn, strokeStyle = INK, lw = LW) {
  ctx.beginPath()
  buildPath(ctx)
  ctx.fillStyle = fillStyle
  ctx.fill()
  if (insideFn) {
    ctx.save()
    ctx.beginPath()
    buildPath(ctx)
    ctx.clip()
    insideFn(ctx)
    ctx.restore()
  }
  if (lw > 0 && strokeStyle) {
    ctx.beginPath()
    buildPath(ctx)
    ctx.strokeStyle = strokeStyle
    ctx.lineWidth = lw
    ctx.stroke()
  }
}

export function cap(g, x, y, w, h, r, fill, { shadow = 'rgba(20,26,34,0.16)', rim = null, lw = LW, stroke = INK } = {}) {
  const rad = Math.min(r, w / 2, h / 2)
  fillRimStroke(
    g,
    (c) => c.roundRect(x, y, w, h, rad),
    fill,
    (c) => {
      if (shadow) {
        c.fillStyle = shadow
        c.fillRect(x - 2, y - 2, Math.max(6, w * 0.32), h + 4)
      }
      if (rim) {
        c.fillStyle = rim
        c.fillRect(x + w - Math.max(3, w * 0.14), y - 2, Math.max(3, w * 0.14) + 2, h + 4)
      }
    },
    stroke,
    lw
  )
}

/** 自然贴合的 C 型耳朵（含耳廓阴影与耳轮线） */
export function ear(g, x, y, rx, ry, skin, side = 1) {
  fillRimStroke(
    g,
    (c) => c.ellipse(x, y, rx, ry, side * 0.12, 0, Math.PI * 2),
    shadeHex(skin, -0.04),
    (c) => {
      c.fillStyle = 'rgba(95,58,42,0.18)'
      c.beginPath()
      c.ellipse(x - side * 1.2, y + 0.5, rx * 0.62, ry * 0.62, side * 0.1, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = 'rgba(105,65,46,0.52)'
      c.lineWidth = 1.3
      c.beginPath()
      c.arc(x - side * 0.8, y + 0.6, ry * 0.38, side > 0 ? -1.05 : Math.PI - 1.05, side > 0 ? 1.05 : Math.PI + 1.05)
      c.stroke()
    },
    INK,
    2.0
  )
}

export function makeShadowTexture() {
  const c = document.createElement('canvas')
  c.width = 128; c.height = 128
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 58)
  grad.addColorStop(0, 'rgba(10, 14, 16, 0.88)')
  grad.addColorStop(0.52, 'rgba(10, 14, 16, 0.42)')
  grad.addColorStop(1, 'rgba(10, 14, 16, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function setupAtlasTex(canvas, cols, rows) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.generateMipmaps = false
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.repeat.set(1 / cols, 1 / rows)
  tex.offset.set(0, 1 - 1 / rows)
  return tex
}

export function setAtlasCell(tex, col, row, cols, rows) {
  tex.offset.set(col / cols, (rows - 1 - row) / rows)
}

export function makeMat(tex, tint) {
  // 人物使用物理受光标准材质（零自发光）：无光源处完全变暗，仅由 UE5 发光点真实照亮
  return new THREE.MeshStandardMaterial({
    map: tex,
    color: tint,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.0,
    alphaTest: 0.45,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide
  })
}

/* ============================================================================
 * 服装/躯干共用精致绘图部件（供所有分类角色复用）
 * ============================================================================ */

/** 有机微收腰/宽肩/微胖躯干廓形路径 */
export function buildTorsoPath(c, tw, topY, botY, { waistPinch = 0.88, hipFlare = 0.96, shoulderDrop = 12, belly = 0 } = {}) {
  const sw = tw
  const ww = tw * waistPinch + belly
  const hw = tw * hipFlare + belly * 0.45
  c.moveTo(-sw * 0.42, topY)
  c.quadraticCurveTo(-sw * 0.92, topY + 2, -sw, topY + shoulderDrop + 10)
  c.bezierCurveTo(-sw * 1.02, topY + 56, -ww * 1.03, (topY + botY) * 0.48, -hw, botY - 8)
  c.quadraticCurveTo(-hw * 0.94, botY + 2, 0, botY + 4)
  c.quadraticCurveTo(hw * 0.94, botY + 2, hw, botY - 8)
  c.bezierCurveTo(ww * 1.03, (topY + botY) * 0.48, sw * 1.02, topY + 56, sw, topY + shoulderDrop + 10)
  c.quadraticCurveTo(sw * 0.92, topY + 2, sw * 0.42, topY)
  c.closePath()
}

/** 绘制带自然光影、褶皱与下摆收口的通用上衣 */
export function drawStyledTorso(g, tw, topY, botY, color, opts = {}) {
  const {
    waistPinch = 0.9, hipFlare = 0.98, shoulderDrop = 10, belly = 0,
    rim = 'rgba(155,255,95,0.22)', shadowColor = 'rgba(22,28,36,0.18)',
    ribHem = false, seamX = null
  } = opts
  fillRimStroke(
    g,
    (c) => buildTorsoPath(c, tw, topY, botY, { waistPinch, hipFlare, shoulderDrop, belly }),
    color,
    (c) => {
      // 左侧冷调赛璐璐主阴影
      c.fillStyle = shadowColor
      c.beginPath()
      c.moveTo(-tw - 14, topY - 4)
      c.lineTo(-tw * 0.18, topY - 4)
      c.quadraticCurveTo(-tw * 0.34, (topY + botY) * 0.52, -tw * 0.22, botY + 10)
      c.lineTo(-tw - 18, botY + 10)
      c.closePath()
      c.fill()
      // 上胸部柔和高光
      c.fillStyle = 'rgba(255,255,255,0.09)'
      c.beginPath()
      c.ellipse(tw * 0.24, topY + 42, tw * 0.42, 26, -0.18, 0, Math.PI * 2)
      c.fill()
      // 右侧环境边缘反光
      if (rim) {
        const rg = c.createLinearGradient(tw * 0.42, 0, tw * 1.05, 0)
        rg.addColorStop(0, 'rgba(150,255,90,0)')
        rg.addColorStop(1, rim)
        c.fillStyle = rg
        c.fillRect(tw * 0.35, topY - 4, tw * 0.8, botY - topY + 14)
      }
      // 衣服下摆螺纹收口
      if (ribHem) {
        c.fillStyle = shadeHex(color, -0.14)
        c.fillRect(-tw - 10, botY - 12, (tw + 10) * 2, 18)
        c.strokeStyle = 'rgba(26,24,22,0.25)'
        c.lineWidth = 1.4
        c.beginPath()
        c.moveTo(-tw, botY - 12)
        c.lineTo(tw, botY - 12)
        c.stroke()
      }
      // 细微布料折痕线
      c.strokeStyle = 'rgba(26,24,22,0.18)'
      c.lineWidth = 1.4
      c.beginPath()
      c.moveTo(-tw * 0.55, botY - 36); c.quadraticCurveTo(-tw * 0.32, botY - 28, -tw * 0.14, botY - 32)
      c.moveTo(tw * 0.28, topY + 72); c.quadraticCurveTo(tw * 0.5, topY + 64, tw * 0.68, topY + 74)
      c.stroke()
      if (seamX !== null) {
        c.strokeStyle = INK
        c.lineWidth = 1.7
        c.beginPath()
        c.moveTo(seamX, topY + 2)
        c.lineTo(seamX, botY + 2)
        c.stroke()
      }
    },
    INK,
    2.2
  )
}

/** 绘制腰带 + 臀部裤头衔接块（彻底消灭裤子/上衣缝隙！） */
export function drawHipPelvis(g, tw, hipTopY, hipBotY, legColor, { belt = false, beltColor = '#2d261e', buckleColor = '#d9b94f', isSide = false, isBack = false } = {}) {
  const hw = tw * (isSide ? 0.96 : 0.92)
  fillRimStroke(
    g,
    (c) => {
      c.roundRect(-hw, hipTopY, hw * 2, hipBotY - hipTopY, 10)
    },
    legColor,
    (c) => {
      c.fillStyle = 'rgba(20,24,32,0.18)'
      c.fillRect(-hw, hipTopY, hw * 0.6, hipBotY - hipTopY + 2)
      if (!isSide) {
        c.strokeStyle = 'rgba(26,24,22,0.28)'
        c.lineWidth = 1.6
        c.beginPath()
        c.moveTo(0, hipTopY + 12)
        c.lineTo(0, hipBotY + 2)
        c.stroke()
      }
    },
    INK,
    2.1
  )
  if (belt) {
    fillRimStroke(g, (c) => c.roundRect(-hw - 1, hipTopY - 2, (hw + 1) * 2, 12, 3), beltColor, null, INK, 1.9)
    if (!isBack && !isSide) {
      fillRimStroke(g, (c) => c.roundRect(-7, hipTopY - 3, 14, 14, 2.5), buckleColor, null, INK, 1.7)
    }
  }
}

/** 精致百褶/A字裙摆 */
export function drawSkirt(g, tw, topY, botY, color, isBack = false) {
  const flare = tw * 0.34
  fillRimStroke(
    g,
    (c) => {
      c.moveTo(-tw * 0.88, topY)
      c.lineTo(tw * 0.88, topY)
      c.quadraticCurveTo(tw + flare * 0.65, (topY + botY) * 0.55, tw + flare, botY)
      c.quadraticCurveTo(0, botY + 8, -tw - flare, botY)
      c.quadraticCurveTo(-tw - flare * 0.65, (topY + botY) * 0.55, -tw * 0.88, topY)
      c.closePath()
    },
    color,
    (c) => {
      c.fillStyle = 'rgba(18,22,30,0.2)'
      c.fillRect(-tw - flare - 4, topY, tw * 0.85 + flare * 0.6, botY - topY + 12)
      c.strokeStyle = 'rgba(26,24,22,0.24)'
      c.lineWidth = 1.6
      const folds = isBack ? [-0.45, 0, 0.45] : [-0.48, -0.14, 0.22, 0.52]
      for (const f of folds) {
        c.beginPath()
        c.moveTo(tw * f * 0.72, topY + 4)
        c.lineTo((tw + flare) * f * 0.88, botY + 5)
        c.stroke()
      }
      c.fillStyle = 'rgba(255,255,255,0.08)'
      c.fillRect(tw * 0.16, topY, tw * 0.38, botY - topY)
    },
    INK,
    2.2
  )
}

/** 精致双肩包（背/侧可见主体，正/斜前可见背带） */
export function drawBackpackStraps(g, tw, topY, strapColor = '#404c54', isSide = false, is34 = false) {
  if (isSide) {
    fillRimStroke(g, (c) => c.roundRect(-8, topY + 6, 10, 62, 4), strapColor, null, INK, 1.8)
    return
  }
  const off = is34 ? 4 : 0
  for (const s of [-1, 1]) {
    fillRimStroke(g, (c) => {
      const sx = s * (tw * 0.52) + off
      c.moveTo(sx - 5, topY + 4)
      c.quadraticCurveTo(sx + s * 6, topY + 44, sx + s * 2, topY + 84)
      c.lineTo(sx - s * 8, topY + 84)
      c.quadraticCurveTo(sx - s * 4, topY + 44, sx + 4, topY + 4)
      c.closePath()
    }, strapColor, null, INK, 1.7)
  }
}

export function drawBackpackBody(g, x, y, w, h, color = '#4d5d66', accent = '#6d7f89') {
  fillRimStroke(g, (c) => c.roundRect(x, y, w, h, 11), color, (c) => {
    c.fillStyle = 'rgba(18,22,28,0.2)'
    c.fillRect(x, y, w * 0.3, h)
    c.fillStyle = accent
    c.beginPath(); c.roundRect(x + 6, y + h * 0.48, w - 12, h * 0.38, 6); c.fill()
    c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke()
    // 顶部提手与拉链
    c.beginPath(); c.moveTo(x + 8, y + h * 0.56); c.lineTo(x + w - 8, y + h * 0.56); c.stroke()
  }, INK, 2.1)
}

/** 精致衣领 / 口袋 */
export function drawPocket(g, x, y, w, h, fill, flap = true) {
  fillRimStroke(g, (c) => c.roundRect(x, y, w, h, 3), fill, (c) => {
    if (flap) {
      c.fillStyle = shadeHex(fill, -0.14)
      c.fillRect(x, y, w, 7)
      c.strokeStyle = INK; c.lineWidth = 1.3
      c.beginPath(); c.moveTo(x, y + 7); c.lineTo(x + w, y + 7); c.stroke()
    }
  }, INK, 1.6)
}

/* ============================================================================
 * 表情与头部精绘（Rick & Morty HD-2D 眼神、眉毛、头发、轮廓全面升级）
 * ============================================================================ */

/** 分层张口（深暗红内腔 #6b1d20 + 粉舌 #d65a62 + 白牙） */
export function drawStyledMouth(g, cx, cy, expr, { infected = 0, scaleX = 1 } = {}) {
  g.save()
  g.translate(cx, cy)
  g.scale(scaleX, 1)
  g.strokeStyle = INK
  g.lineWidth = 2.0
  g.lineCap = 'round'
  g.lineJoin = 'round'

  if (expr === 'rage' || infected > 0.5) {
    fillRimStroke(g, (c) => {
      c.moveTo(-13, -4); c.quadraticCurveTo(0, -8, 13, -4)
      c.quadraticCurveTo(13, 12, 0, 14); c.quadraticCurveTo(-13, 12, -13, -4); c.closePath()
    }, '#4c1e22', (c) => {
      c.fillStyle = '#d8dfd0'
      c.fillRect(-13, -5, 26, 5.5)
      c.strokeStyle = INK; c.lineWidth = 1.0
      for (const tx of [-7, -2, 3, 8]) {
        c.beginPath(); c.moveTo(tx, -5); c.lineTo(tx, 1); c.stroke()
      }
      c.fillStyle = '#d65a62'; c.beginPath(); c.ellipse(0, 11, 8, 5.5, 0, 0, Math.PI * 2); c.fill()
      c.fillStyle = '#bec7b4'; c.fillRect(-9, 10, 18, 4)
    }, INK, 2.0)
    // 嘴角绿色变异唾液丝
    g.strokeStyle = 'rgba(130,255,95,0.85)'; g.lineWidth = 1.8
    g.beginPath(); g.moveTo(8, 11); g.lineTo(10, 20); g.stroke()
  } else if (expr === 'panic' || expr === 'shock') {
    fillRimStroke(g, (c) => {
      c.moveTo(-9, -4); c.quadraticCurveTo(0, -6.5, 9, -4)
      c.quadraticCurveTo(10.5, 9, 0, 11); c.quadraticCurveTo(-10.5, 9, -9, -4); c.closePath()
    }, '#6b1d20', (c) => {
      c.fillStyle = '#d65a62'; c.beginPath(); c.ellipse(0, 9.5, 7, 4.5, 0, 0, Math.PI * 2); c.fill()
      c.fillStyle = '#ffffff'; c.fillRect(-9, -5.5, 18, 4.2)
    }, INK, 2.0)
  } else if (expr === 'fierce') {
    fillRimStroke(g, (c) => c.roundRect(-11, -2.5, 22, 8.5, 3), '#ffffff', (c) => {
      c.strokeStyle = INK; c.lineWidth = 1.2
      c.beginPath(); c.moveTo(-11, 1.8); c.lineTo(11, 1.8); c.moveTo(-4, -2.5); c.lineTo(-4, 6); c.moveTo(4, -2.5); c.lineTo(4, 6); c.stroke()
    }, INK, 1.9)
  } else if (expr === 'confused' || expr === 'dread') {
    g.beginPath()
    g.moveTo(-9.5, 3)
    g.quadraticCurveTo(-4, -1.5, 0, 2.2)
    g.quadraticCurveTo(4.5, 5.5, 9.5, 1.5)
    g.stroke()
    // 微妙下唇线增加立体感
    g.strokeStyle = 'rgba(110,70,58,0.45)'; g.lineWidth = 1.2
    g.beginPath(); g.moveTo(-3, 7.2); g.lineTo(3, 6.8); g.stroke()
  } else if (expr === 'suspicious' || expr === 'alert') {
    g.beginPath(); g.moveTo(-8.5, 3); g.quadraticCurveTo(0, 1.2, 8.5, 0.2); g.stroke()
  } else if (expr === 'sad') {
    g.beginPath(); g.moveTo(-8, 5); g.quadraticCurveTo(0, -1, 8, 5); g.stroke()
  } else {
    g.beginPath(); g.moveTo(-7.5, 2); g.quadraticCurveTo(0, 0.5, 7.5, 2); g.stroke()
  }
  g.restore()
}

/** Rick & Morty 特色大眼白 + 精致星芒瞳孔 + 柔和半眯眼皮 + 眼袋细纹 */
function drawStyledEye(g, ex, ey, expr, { skin, infected = 0, s = 1, gaze = 0, isTired = false, blink = false, pupilScale = 1 }) {
  const rx = (expr === 'shock' || expr === 'panic' ? 10.6 : 9.6) * s
  const ry = expr === 'shock' || expr === 'panic' ? 10.8 : 9.6

  if (infected > 0.2) {
    const gg = g.createRadialGradient(ex, ey, 1, ex, ey, 17)
    gg.addColorStop(0, `rgba(130,255,95,${0.92 * infected})`)
    gg.addColorStop(1, 'rgba(60,220,90,0)')
    g.fillStyle = gg; g.beginPath(); g.arc(ex, ey, 17, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#0e1912'; g.strokeStyle = INK; g.lineWidth = 2.0
    g.beginPath(); g.ellipse(ex, ey, 8.8 * s, 9.0, 0, 0, Math.PI * 2); g.fill(); g.stroke()
    g.fillStyle = '#c4ff88'
    g.beginPath(); g.arc(ex + gaze * 0.6, ey, 3.6 * s, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#ffffff'
    g.beginPath(); g.arc(ex + gaze * 0.6 - 1.2, ey - 1.4, 1.3 * s, 0, Math.PI * 2); g.fill()
    return
  }

  if (blink || expr === 'sad') {
    g.fillStyle = shadeHex(skin, -0.05); g.strokeStyle = INK; g.lineWidth = 2.1
    g.beginPath(); g.ellipse(ex, ey, rx, ry * 0.85, 0, 0, Math.PI * 2); g.fill(); g.stroke()
    g.beginPath()
    g.moveTo(ex - rx + 1, ey + 0.5)
    g.quadraticCurveTo(ex, ey + (expr === 'sad' ? 5.2 : 1.8), ex + rx - 1, ey + 0.5)
    g.stroke()
    return
  }

  // 洁白大巩膜 + 轻微顶部眼皮投射阴影
  fillRimStroke(g, (c) => c.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2), '#fdfdfd', (c) => {
    c.fillStyle = 'rgba(130,145,160,0.16)'
    c.fillRect(ex - rx, ey - ry, rx * 2, ry * 0.55)
  }, INK, 2.0)

  // 精致 Rick & Morty 不规则星芒瞳孔（细利清爽，告别粗折线！）
  const px = ex + gaze * 2.8
  const py = ey + (expr === 'confused' ? -0.2 : 0.6)
  const pr = (expr === 'shock' || expr === 'panic' ? 2.0 : 2.8) * pupilScale
  g.fillStyle = INK
  g.beginPath()
  g.moveTo(px, py - pr)
  g.lineTo(px + pr * 0.45, py - pr * 0.35)
  g.lineTo(px + pr * 1.1, py)
  g.lineTo(px + pr * 0.4, py + pr * 0.4)
  g.lineTo(px, py + pr)
  g.lineTo(px - pr * 0.45, py + pr * 0.38)
  g.lineTo(px - pr * 1.05, py)
  g.lineTo(px - pr * 0.4, py - pr * 0.42)
  g.closePath()
  g.fill()

  // 半眯疲惫眼皮
  if (isTired || expr === 'suspicious' || expr === 'alert' || expr === 'fierce' || expr === 'confused') {
    const lidY = ey + (expr === 'suspicious' || expr === 'fierce' ? -0.6 : -2.6)
    g.save()
    g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); g.clip()
    g.fillStyle = shadeHex(skin, -0.06)
    g.fillRect(ex - rx - 1, ey - ry - 1, rx * 2 + 2, lidY - (ey - ry) + 1)
    g.strokeStyle = INK; g.lineWidth = 2.0
    g.beginPath(); g.moveTo(ex - rx, lidY); g.quadraticCurveTo(ex, lidY - 1.2, ex + rx, lidY); g.stroke()
    g.restore()
    // 补一次外轮廓压边
    g.strokeStyle = INK; g.lineWidth = 2.0
    g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); g.stroke()
  }

  // 细腻眼袋细纹
  if (isTired || expr === 'dread' || expr === 'confused') {
    g.strokeStyle = 'rgba(110,82,66,0.5)'; g.lineWidth = 1.2
    g.beginPath()
    g.moveTo(ex - rx * 0.65, ey + ry + 2.4)
    g.quadraticCurveTo(ex, ey + ry + 4.8, ex + rx * 0.62, ey + ry + 2.4)
    g.stroke()
  }
}

/** 精致面部头型轮廓（微尖下颌 + 自然脸颊） */
function buildHeadPath(c, view, rx, ry) {
  if (view === 'side') {
    // 经典动漫/美漫优雅侧脸剪影：圆润后脑 -> 额头 -> 自然鼻梁 -> 人中微弧 -> 下巴
    c.moveTo(-6, -ry)
    c.bezierCurveTo(-rx - 4, -ry + 2, -rx - 8, 16, -8, ry - 4)
    c.lineTo(14, ry - 2)
    c.quadraticCurveTo(25, ry - 4, 24, 22)
    c.quadraticCurveTo(22, 16, 26, 12)
    c.lineTo(24, 8)
    c.quadraticCurveTo(33, 6, 33, 1) // 圆润鼻尖
    c.lineTo(24, -12)
    c.quadraticCurveTo(24, -ry + 8, 4, -ry)
    c.closePath()
    return
  }
  const wScale = view === 'front34' || view === 'back34' ? 0.94 : 1.0
  const hw = rx * wScale
  const skew = view === 'front34' ? 3 : view === 'back34' ? -3 : 0
  c.moveTo(skew, -ry)
  c.bezierCurveTo(hw * 0.96, -ry, hw * 1.02, -ry * 0.25, hw * 0.95, ry * 0.28)
  c.bezierCurveTo(hw * 0.86, ry * 0.84, hw * 0.44 + skew, ry * 1.0, skew * 0.6, ry * 1.02)
  c.bezierCurveTo(-hw * 0.44 + skew, ry * 1.0, -hw * 0.86, ry * 0.84, -hw * 0.95, ry * 0.28)
  c.bezierCurveTo(-hw * 1.02, -ry * 0.25, -hw * 0.96, -ry, skew, -ry)
  c.closePath()
}

/** 绘制层次感头发高光条带 */
function drawHairHighlight(g, cx, cy, rx, ry, rot = -0.25) {
  g.save()
  g.translate(cx, cy)
  g.rotate(rot)
  g.fillStyle = 'rgba(255,255,255,0.22)'
  g.beginPath()
  g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
  g.fill()
  g.restore()
}

/** 统一精绘头部（5 档视角 × 多表情行） */
export function drawHeadCell(g, cw, ch, view, opts) {
  const {
    rx = 36, ry = 41, skin = '#e7d5c2', hair = '#4d5d6b', hairStyle = 'messy',
    expr = 'neutral', glasses = false, mask = false, infected = 0,
    capAccent = null, rimColor = 'rgba(145,255,95,0.44)', isTired = false, uniBrow = false,
    hairHighlight = true, beard = false, blush = false, mouthPainter = drawStyledMouth
  } = opts

  const isSide = view === 'side'
  const is34 = view === 'front34'
  const isBack = view === 'back' || view === 'back34'
  const blink = expr === 'blink'

  g.save()
  g.translate(HEAD_OX, HEAD_OY)
  g.lineJoin = 'round'; g.lineCap = 'round'

  // 颈柱（平滑往下延伸到 HEAD_OY + 68，无底部横框，完美塞进衣领后层！）
  const nw = isSide ? 11 : 12.5
  const neckShade = shadeHex(skin, -0.1)
  fillRimStroke(g, (c) => {
    c.moveTo(-nw, ry - 16)
    c.lineTo(nw, ry - 16)
    c.lineTo(nw + 1.5, 68)
    c.lineTo(-nw - 1.5, 68)
    c.closePath()
  }, neckShade, (c) => {
    // 下巴投射的颈部三角阴影
    c.fillStyle = 'rgba(65,44,34,0.24)'
    c.beginPath()
    c.ellipse(0, ry - 8, nw + 5, 16, 0, 0, Math.PI * 2)
    c.fill()
  }, INK, 2.0)

  // 长发后层（飘逸收尾）
  if (hairStyle === 'long') {
    fillRimStroke(g, (c) => {
      const hx = isSide ? -14 : is34 ? -6 : view === 'back34' ? -5 : 0
      const hw = isSide ? 28 : 44
      c.moveTo(hx - hw * 0.72, -32)
      c.quadraticCurveTo(hx - hw * 1.12, 10, hx - hw * 0.96, 56)
      c.quadraticCurveTo(hx - hw * 0.35, 68, hx, 58)
      c.quadraticCurveTo(hx + hw * 0.45, 68, hx + hw * 0.96, 56)
      c.quadraticCurveTo(hx + hw * 1.12, 10, hx + hw * 0.72, -32)
      c.closePath()
    }, shadeHex(hair, -0.15), (c) => {
      c.fillStyle = 'rgba(18,22,28,0.22)'; c.fillRect(-52, -36, 28, 108)
    }, INK, 2.2)
  }

  // 马尾（含发圈）
  if (hairStyle === 'ponytail') {
    const drawTail = () => {
      fillRimStroke(g, (c) => {
        if (isBack) {
          const px = view === 'back34' ? -13 : 0
          c.moveTo(px - 7, -2); c.quadraticCurveTo(px - 15, 28, px - 5, 58)
          c.quadraticCurveTo(px + 2, 46, px + 8, 56); c.quadraticCurveTo(px + 14, 24, px + 7, -2); c.closePath()
        } else {
          const px = isSide ? -rx + 4 : -rx + 8
          c.moveTo(px, -8)
          c.bezierCurveTo(px - 24, -4, px - 30, 26, px - 18, 50)
          c.quadraticCurveTo(px - 12, 34, px - 6, 42)
          c.quadraticCurveTo(px - 4, 18, px + 6, 2)
          c.closePath()
        }
      }, hair, (c) => {
        c.fillStyle = 'rgba(20,16,14,0.18)'; c.fillRect(-rx - 36, -12, 22, 72)
      }, INK, 2.1)
      // 发圈
      const bx = isBack ? (view === 'back34' ? -13 : 0) : -rx + (isSide ? 4 : 8)
      fillRimStroke(g, (c) => c.ellipse(bx, -5, 6.5, 4.5, isBack ? 0 : 0.45, 0, Math.PI * 2), '#b85c54', null, INK, 1.7)
    }
    drawTail()
  } else if (hairStyle === 'bun') {
    fillRimStroke(g, (c) => {
      if (isSide) c.arc(-rx + 1, -18, 15, 0, Math.PI * 2)
      else if (view === 'back34') c.arc(-13, -ry + 4, 16, 0, Math.PI * 2)
      else if (view === 'back') c.arc(0, -ry + 4, 16, 0, Math.PI * 2)
      else c.arc(is34 ? -6 : 0, -ry - 2, 15, 0, Math.PI * 2)
    }, hair, (c) => {
      if (hairHighlight) drawHairHighlight(c, isSide ? -rx + 4 : 0, -ry - 4, 7, 3, -0.3)
    }, INK, 2.1)
    // 发簪细节
    if (!isBack) {
      g.strokeStyle = '#d4b46a'; g.lineWidth = 2.0
      g.beginPath(); g.moveTo(-16, -ry - 8); g.lineTo(14, -ry + 4); g.stroke()
    }
  }

  // 后层耳朵（严丝合缝贴在脸颊侧缘）
  if (view === 'front' || view === 'back') {
    ear(g, -rx + 1, 5, 6.5, 10.5, skin, -1)
    ear(g, rx - 1, 5, 6.5, 10.5, skin, 1)
  } else if (is34 || view === 'back34') {
    ear(g, -rx + 2, 5, 7, 11, skin, -1)
  }

  // 头部主体 + 赛璐璐阴影 + 环境反光
  const headInside = (c) => {
    c.fillStyle = 'rgba(72,56,42,0.13)'
    c.beginPath(); c.ellipse(-21, 5, rx * 0.62, ry * 1.15, 0, 0, Math.PI * 2); c.fill()
    if (rimColor) {
      const rg = c.createLinearGradient(rx * 0.25, 0, rx * 1.05, 0)
      rg.addColorStop(0, 'rgba(145,255,95,0)')
      rg.addColorStop(1, rimColor)
      c.fillStyle = rg; c.fillRect(rx * 0.2, -ry - 4, rx, ry * 2 + 8)
    }
    if (blush && !isBack) {
      c.fillStyle = 'rgba(224,120,115,0.22)'
      c.beginPath(); c.ellipse(-18, 13, 8, 4.5, 0, 0, Math.PI * 2); c.fill()
      c.beginPath(); c.ellipse(18, 13, 8, 4.5, 0, 0, Math.PI * 2); c.fill()
    }
  }
  fillRimStroke(g, (c) => buildHeadPath(c, view, rx, ry), skin, headInside, INK, 2.3)

  // 背面视图（完整发丝层次 / 帽盔细节）
  if (isBack) {
    fillRimStroke(g, (c) => {
      if (hairStyle === 'guardCap') c.ellipse(0, -18, rx + 5, ry * 0.62, 0, Math.PI * 0.9, Math.PI * 2.1)
      else if (hairStyle === 'beanie') c.ellipse(0, -14, rx + 5, ry * 0.78, 0, Math.PI * 0.88, Math.PI * 2.12)
      else if (hairStyle === 'cap') c.ellipse(0, -18, rx + 4, ry * 0.66, 0, Math.PI * 0.92, Math.PI * 2.08)
      else if (hairStyle === 'bald') c.arc(0, 6, rx * 0.88, 0.22, Math.PI - 0.22)
      else {
        const bx = view === 'back34' ? -5 : 0
        c.moveTo(bx - rx * 0.94, 16)
        c.quadraticCurveTo(bx - rx * 1.06, -ry - 10, bx, -ry - 8)
        c.quadraticCurveTo(bx + rx * 1.06, -ry - 10, bx + rx * 0.94, 16)
        c.quadraticCurveTo(bx, 34, bx - rx * 0.94, 16)
        c.closePath()
      }
    }, hairStyle === 'guardCap' ? '#2c3d4d' : hair, (c) => {
      c.fillStyle = 'rgba(18,24,30,0.18)'; c.fillRect(-rx - 8, -ry - 12, rx * 0.85, ry * 2.1)
      if (hairHighlight && hairStyle !== 'bald') drawHairHighlight(c, 10, -24, 16, 4.5, 0.2)
    }, INK, 2.2)
    if (hairStyle === 'guardCap' || hairStyle === 'beanie') {
      cap(g, -rx - 4, -22, (rx + 4) * 2, 13, 6, hairStyle === 'guardCap' ? '#1c2630' : shadeHex(hair, -0.14), { lw: 2.0 })
    }
    g.restore()
    return
  }

  // 前发 / 帽饰 绘制函数
  const fx = is34 ? 9 : 0
  const drawHairAndHat = () => {
    if (isSide) {
      if (hairStyle === 'guardCap') {
        fillRimStroke(g, (c) => c.ellipse(-2, -19, rx + 4, ry * 0.62, -0.05, Math.PI * 0.92, Math.PI * 2.06), '#2f4152', (c) => {
          c.fillStyle = 'rgba(255,255,255,0.1)'; c.beginPath(); c.ellipse(8, -32, 16, 5, -0.1, 0, Math.PI * 2); c.fill()
        }, INK, 2.2)
        // 帽檐
        fillRimStroke(g, (c) => {
          c.moveTo(4, -20); c.quadraticCurveTo(rx + 26, -18, rx + 26, -11)
          c.quadraticCurveTo(rx + 18, -6, 0, -11); c.closePath()
        }, '#182129', null, INK, 2.0)
        // 帽徽
        if (capAccent) {
          fillRimStroke(g, (c) => c.arc(24, -30, 4.8, 0, Math.PI * 2), capAccent, null, INK, 1.4)
        }
      } else if (hairStyle === 'beanie') {
        fillRimStroke(g, (c) => c.ellipse(-2, -18, rx + 4, ry * 0.74, -0.05, Math.PI * 0.88, Math.PI * 2.08), hair, (c) => {
          c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 1.6
          for (const lx of [-24, -12, 0, 12, 24]) { c.beginPath(); c.moveTo(lx, -46); c.lineTo(lx - 2, -18); c.stroke() }
        }, INK, 2.2)
        cap(g, -rx - 4, -24, rx * 1.92, 15, 7, shadeHex(hair, -0.12), { lw: 2.0 })
      } else if (hairStyle === 'cap') {
        fillRimStroke(g, (c) => c.ellipse(-2, -20, rx + 3, ry * 0.65, -0.05, Math.PI * 0.9, Math.PI * 2.06), hair, null, INK, 2.2)
        fillRimStroke(g, (c) => {
          c.moveTo(6, -18); c.quadraticCurveTo(rx + 27, -15, rx + 27, -9)
          c.quadraticCurveTo(rx + 16, -5, 2, -10); c.closePath()
        }, shadeHex(hair, -0.14), null, INK, 2.0)
      } else if (hairStyle === 'bald') {
        fillRimStroke(g, (c) => {
          c.moveTo(-rx - 2, 14); c.quadraticCurveTo(-rx - 4, -12, -14, -18)
          c.quadraticCurveTo(-4, -2, -12, 18); c.closePath()
        }, hair, null, INK, 2.0)
      } else {
        // 层次感动态侧发
        fillRimStroke(g, (c) => {
          c.moveTo(-rx - 3, 16)
          c.quadraticCurveTo(-rx - 9, -ry * 0.55, -24, -ry - 4)
          c.lineTo(-18, -ry - 14); c.lineTo(-4, -ry - 7); c.lineTo(12, -ry - 12)
          c.quadraticCurveTo(rx * 0.9, -ry - 3, 28, -14)
          c.lineTo(18, -18); c.lineTo(10, -8); c.lineTo(-2, -17); c.lineTo(-12, 6); c.lineTo(-22, 20)
          c.closePath()
        }, hair, (c) => {
          c.fillStyle = 'rgba(20,28,36,0.18)'; c.fillRect(-rx - 10, -ry - 16, rx * 0.9, ry + 32)
          if (hairHighlight) drawHairHighlight(c, 4, -28, 16, 4.5, -0.15)
        }, INK, 2.2)
      }
      return
    }

    // front / front34
    if (hairStyle === 'guardCap') {
      fillRimStroke(g, (c) => {
        c.moveTo(-rx - 4, -21)
        c.quadraticCurveTo(-rx - 5, -ry - 10, fx * 0.4, -ry - 10)
        c.quadraticCurveTo(rx + 5, -ry - 10, rx + 4, -21)
        c.closePath()
      }, '#2f4152', (c) => {
        c.fillStyle = 'rgba(18,24,30,0.2)'; c.fillRect(-rx - 6, -ry - 14, rx * 0.85, ry)
        drawHairHighlight(c, 12, -36, 16, 4.5, 0.12)
      }, INK, 2.2)
      // 挺括警帽檐
      fillRimStroke(g, (c) => {
        c.moveTo(-rx - 4, -22); c.quadraticCurveTo(fx * 0.4, -15, rx + 4 + (is34 ? 6 : 0), -22)
        c.lineTo(rx + 3 + (is34 ? 8 : 0), -13); c.quadraticCurveTo(fx * 0.4, -5, -rx - 2, -13); c.closePath()
      }, '#182129', null, INK, 2.0)
      // 金/红帽徽
      if (capAccent) {
        fillRimStroke(g, (c) => {
          const bx = fx * 0.6
          c.moveTo(bx, -41); c.lineTo(bx + 6, -34); c.lineTo(bx, -28); c.lineTo(bx - 6, -34); c.closePath()
        }, capAccent, null, INK, 1.5)
      }
    } else if (hairStyle === 'beanie') {
      fillRimStroke(g, (c) => c.ellipse(0, -18, rx + 4, ry * 0.74, 0, Math.PI, Math.PI * 2), hair, (c) => {
        c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = 1.6
        for (const lx of [-24, -12, 0, 12, 24]) { c.beginPath(); c.moveTo(lx, -50); c.lineTo(lx, -18); c.stroke() }
        drawHairHighlight(c, 12, -36, 14, 4, 0.2)
      }, INK, 2.2)
      cap(g, -rx - 5, -24, (rx + 5) * 2, 16, 7, shadeHex(hair, -0.12), { lw: 2.0 })
    } else if (hairStyle === 'cap') {
      fillRimStroke(g, (c) => c.ellipse(0, -19, rx + 3, ry * 0.65, 0, Math.PI, Math.PI * 2), hair, (c) => {
        c.fillStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.ellipse(10, -34, 15, 5, 0.15, 0, Math.PI * 2); c.fill()
      }, INK, 2.2)
      fillRimStroke(g, (c) => {
        c.moveTo(-rx + 2 + fx * 0.5, -20)
        c.quadraticCurveTo(fx + 14, -13, rx + (is34 ? 22 : 16), -14)
        c.quadraticCurveTo(rx + (is34 ? 15 : 10), -6, -rx + 4 + fx * 0.5, -12)
        c.closePath()
      }, shadeHex(hair, -0.14), null, INK, 2.0)
    } else if (hairStyle === 'bald') {
      for (const s of [-1, 1]) {
        if (is34 && s === 1) continue
        fillRimStroke(g, (c) => {
          c.ellipse(s * (rx - 2), -4, 9, 17, s * -0.18, 0, Math.PI * 2)
        }, hair, null, INK, 2.0)
      }
      // 头顶微弱反光
      g.fillStyle = 'rgba(255,255,255,0.22)'
      g.beginPath(); g.ellipse(8, -28, 12, 4.5, 0.25, 0, Math.PI * 2); g.fill()
    } else if (hairStyle === 'bob') {
      fillRimStroke(g, (c) => {
        c.moveTo(-rx - 6, 30)
        c.quadraticCurveTo(-rx - 10, -ry - 9, 0, -ry - 9)
        c.quadraticCurveTo(rx + 10, -ry - 9, rx + 6, 30)
        c.lineTo(rx - 2, 24); c.lineTo(rx - 5 + fx * 0.35, -14)
        c.lineTo(fx + 8, -11); c.lineTo(fx - 2, -20); c.lineTo(fx - 14, -11)
        c.lineTo(-rx + 5 + fx * 0.35, -14); c.lineTo(-rx + 2, 24); c.closePath()
      }, hair, (c) => {
        c.fillStyle = 'rgba(18,22,28,0.18)'; c.fillRect(-rx - 10, -ry - 10, rx * 0.78, ry * 2.1)
        if (hairHighlight) drawHairHighlight(c, 8, -26, 19, 4.2, 0.14)
      }, INK, 2.2)
    } else if (hairStyle === 'buzz') {
      fillRimStroke(g, (c) => {
        c.moveTo(-rx - 1, -12)
        c.quadraticCurveTo(-rx - 2, -ry - 4, 0, -ry - 4)
        c.quadraticCurveTo(rx + 2, -ry - 4, rx + 1, -12)
        c.quadraticCurveTo(rx * 0.5, -24, 0, -22)
        c.quadraticCurveTo(-rx * 0.5, -24, -rx - 1, -12)
        c.closePath()
      }, hair, (c) => {
        if (hairHighlight) drawHairHighlight(c, 8, -32, 14, 3.8, 0.16)
      }, INK, 2.1)
    } else if (hairStyle === 'short') {
      fillRimStroke(g, (c) => {
        c.moveTo(-rx - 2, -4)
        c.quadraticCurveTo(-rx - 5, -ry - 6, 0, -ry - 7)
        c.quadraticCurveTo(rx + 5, -ry - 6, rx + 2, -4)
        c.lineTo(rx - 4, -16)
        c.quadraticCurveTo(fx + 10, -14, fx + 4, -22)
        c.quadraticCurveTo(fx - 10, -10, -rx + 5, -16)
        c.closePath()
      }, hair, (c) => {
        c.fillStyle = 'rgba(20,28,36,0.16)'; c.fillRect(-rx - 6, -ry - 10, rx * 0.85, ry + 12)
        if (hairHighlight) drawHairHighlight(c, 10, -28, 16, 4.2, 0.18)
      }, INK, 2.2)
    } else {
      // 主角/感染者层次感碎发（清爽利落，致敬参考图尖锐但克制的高辨识度轮廓）
      fillRimStroke(g, (c) => {
        c.moveTo(-rx - 2, 0)
        c.quadraticCurveTo(-rx - 8, -ry * 0.58, -24, -ry - 6)
        c.lineTo(-16, -ry - 18); c.lineTo(-2, -ry - 8); c.lineTo(14, -ry - 15)
        c.quadraticCurveTo(rx + 6, -ry - 5, rx + 2, 0)
        c.lineTo(rx - 5, -18)
        c.lineTo(fx + 14, -9); c.lineTo(fx + 4, -21); c.lineTo(fx - 6, -10); c.lineTo(fx - 17, -18)
        c.lineTo(-rx + 7, -16)
        c.closePath()
      }, hair, (c) => {
        c.fillStyle = 'rgba(20,30,38,0.18)'; c.fillRect(-rx - 10, -ry - 20, rx * 0.88, ry + 26)
        if (hairHighlight) drawHairHighlight(c, 8, -28, 17, 4.2, 0.15)
      }, INK, 2.2)
    }
  }

  drawHairAndHat()

  // 侧脸五官
  if (isSide) {
    ear(g, -10, 5, 6.8, 10.5, skin, -1)
    // 眉
    g.strokeStyle = infected > 0.3 ? '#223026' : shadeHex(hair, -0.35); g.lineWidth = 2.8
    g.beginPath()
    if (expr === 'fierce' || expr === 'rage' || infected > 0.3) { g.moveTo(6, -14); g.lineTo(23, -10) }
    else if (expr === 'shock' || expr === 'panic') { g.moveTo(6, -18); g.quadraticCurveTo(15, -24, 24, -17) }
    else { g.moveTo(7, -14); g.lineTo(23, -13) }
    g.stroke()
    drawStyledEye(g, 15, -1, expr, { skin, infected, s: 0.86, gaze: 0.85, isTired, blink, pupilScale: opts.pupilScale })
    if (glasses) {
      g.strokeStyle = '#252328'; g.lineWidth = 2.0
      g.beginPath(); g.roundRect(7, -10, 16, 17, 3); g.stroke()
      g.beginPath(); g.moveTo(-4, -1); g.lineTo(7, -2); g.stroke() // 镜腿直连耳朵！
      g.fillStyle = 'rgba(210,245,255,0.28)'; g.fillRect(9, -8, 4, 13)
    }
    if (mask) {
      fillRimStroke(g, (c) => c.roundRect(5, 9, 25, 22, 6), '#dfe7eb', (c) => {
        c.strokeStyle = 'rgba(130,150,162,0.5)'; c.lineWidth = 1.2
        c.beginPath(); c.moveTo(7, 15); c.lineTo(28, 15); c.moveTo(7, 21); c.lineTo(28, 21); c.stroke()
      }, INK, 1.9)
      g.strokeStyle = '#d0d8dc'; g.lineWidth = 1.6
      g.beginPath(); g.moveTo(6, 12); g.lineTo(-9, 6); g.stroke()
    } else {
      mouthPainter(g, 20, 22, expr, { infected, scaleX: 0.68 })
    }
    if (expr === 'shock' || expr === 'dread' || expr === 'panic') {
      fillRimStroke(g, (c) => {
        c.moveTo(-22, -16); c.quadraticCurveTo(-16, -6, -22, -2)
        c.quadraticCurveTo(-28, -6, -22, -16); c.closePath()
      }, '#a8e8ff', null, INK, 1.6)
    }
    g.restore()
    return
  }

  // 正面 / 斜前五官
  const eyeGap = is34 ? 12.5 : 14.5
  const gaze = expr === 'suspicious' ? 1.0 : is34 ? 0.55 : 0

  // 胡茬/短须（部分男性角色增加差异度）
  if (beard && !mask) {
    g.fillStyle = 'rgba(72,62,56,0.24)'
    g.beginPath()
    g.ellipse(fx, 29, 17, 11, 0, 0, Math.PI)
    g.fill()
  }

  // 眉毛
  if (uniBrow) {
    fillRimStroke(g, (c) => c.roundRect(fx - 20, -17 + (expr === 'fierce' ? 2.5 : 0), 40, 5.2, 2), hair, null, INK, 1.5)
  } else {
    g.strokeStyle = infected > 0.3 ? '#233228' : shadeHex(hair, -0.35)
    g.lineWidth = 2.8
    for (const s of [-1, 1]) {
      const ex = fx + s * eyeGap
      const farS = is34 && s === 1 ? 0.78 : 1
      g.beginPath()
      if (expr === 'confused' || expr === 'dread') { g.moveTo(ex - s * 8.5 * farS, -17); g.lineTo(ex + s * 7.5 * farS, -11.5) }
      else if (expr === 'fierce' || expr === 'rage' || expr === 'alert' || infected > 0.3) { g.moveTo(ex - s * 8.5 * farS, -11); g.lineTo(ex + s * 8.5 * farS, -16.5) }
      else if (expr === 'shock' || expr === 'panic') { g.moveTo(ex - 8 * farS, -18.5); g.quadraticCurveTo(ex, -25, ex + 8 * farS, -18.5) }
      else { g.moveTo(ex - 7.5 * farS, -14.5); g.quadraticCurveTo(ex, -16.2, ex + 7.5 * farS, -14.2) }
      g.stroke()
    }
  }

  for (const s of [-1, 1]) {
    drawStyledEye(g, fx + s * eyeGap, -1, expr, { skin, infected, s: is34 && s === 1 ? 0.8 : 1, gaze, isTired, blink, pupilScale: opts.pupilScale })
  }

  // 圆润有高光的现代眼镜
  if (glasses) {
    g.strokeStyle = '#252328'; g.lineWidth = 2.0
    const lwG = 20
    const rwG = 20 * (is34 ? 0.82 : 1)
    g.fillStyle = 'rgba(200,238,255,0.16)'
    g.beginPath(); g.roundRect(fx - eyeGap - 10, -10, lwG, 17, 4); g.fill(); g.stroke()
    g.beginPath(); g.roundRect(fx + eyeGap - 8.5, -10, rwG, 17, 4); g.fill(); g.stroke()
    g.beginPath(); g.moveTo(fx - eyeGap + 10, -2.5); g.lineTo(fx + eyeGap - 8.5, -2.5); g.stroke()
    // 斜向镜片反光
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.6
    g.beginPath()
    g.moveTo(fx - eyeGap - 6, -7); g.lineTo(fx - eyeGap - 2, -2)
    g.moveTo(fx + eyeGap - 4, -7); g.lineTo(fx + eyeGap, -2)
    g.stroke()
  }

  if (mask) {
    // 医用褶皱口罩 + 耳挂细线
    g.strokeStyle = '#d4dce0'; g.lineWidth = 1.6
    g.beginPath()
    g.moveTo(fx - 21, 13); g.lineTo(-rx + 3, 6)
    if (!is34) { g.moveTo(fx + 21, 13); g.lineTo(rx - 3, 6) }
    g.stroke()
    fillRimStroke(g, (c) => c.roundRect(fx - 22, 10, 44 * (is34 ? 0.92 : 1), 24, 7), '#e1e8ec', (c) => {
      c.fillStyle = 'rgba(130,152,166,0.18)'; c.fillRect(fx - 22, 24, 44, 12)
      c.strokeStyle = 'rgba(130,150,162,0.55)'; c.lineWidth = 1.2
      c.beginPath()
      c.moveTo(fx - 18, 16); c.lineTo(fx + 18 * (is34 ? 0.85 : 1), 16)
      c.moveTo(fx - 18, 22); c.lineTo(fx + 18 * (is34 ? 0.85 : 1), 22)
      c.moveTo(fx - 16, 28); c.lineTo(fx + 16 * (is34 ? 0.85 : 1), 28)
      c.stroke()
    }, INK, 1.9)
  } else {
    // 克制精致的手绘鼻线（避免粗三角！）
    g.strokeStyle = INK; g.lineWidth = 2.0
    g.beginPath()
    g.moveTo(fx + 1, 3)
    g.quadraticCurveTo(fx + (is34 ? 8 : 5.5), 11, fx + 0.5, 13.5)
    g.stroke()
    mouthPainter(g, fx, 24, expr, { infected, scaleX: is34 ? 0.86 : 1 })
  }

  // 感染青绿血管纹
  if (infected > 0.25) {
    g.strokeStyle = `rgba(118,255,98,${0.82 * infected})`; g.lineWidth = 1.8
    g.beginPath()
    g.moveTo(fx - 16, 36); g.lineTo(fx - 10, 24); g.lineTo(fx - 14, 17)
    g.moveTo(fx + 16, 35); g.lineTo(fx + 10, 24); g.lineTo(fx + 15, 18)
    g.stroke()
  }

  // 经典冷汗水滴 (#a8e8ff)
  if (expr === 'shock' || expr === 'dread' || expr === 'panic') {
    fillRimStroke(g, (c) => {
      const sx = 24 + fx * 0.25
      c.moveTo(sx, -24); c.quadraticCurveTo(sx + 6.5, -13, sx, -8)
      c.quadraticCurveTo(sx - 6.5, -13, sx, -24); c.closePath()
    }, '#a8e8ff', (c) => {
      c.fillStyle = '#ffffff'
      c.beginPath(); c.arc(22.5 + fx * 0.25, -14, 1.6, 0, Math.PI * 2); c.fill()
    }, INK, 1.6)
  }

  g.restore()
}

export function buildHeadAtlas(spec, exprList) {
  const c = document.createElement('canvas')
  c.width = HEAD_W * SS * SLOTS.length
  c.height = HEAD_H * SS * exprList.length
  const g = c.getContext('2d')
  exprList.forEach((ec, row) => {
    SLOTS.forEach((view, col) => {
      g.save()
      g.beginPath()
      g.rect(col * HEAD_W * SS, row * HEAD_H * SS, HEAD_W * SS, HEAD_H * SS)
      g.clip()
      g.translate(col * HEAD_W * SS, row * HEAD_H * SS)
      g.scale(SS, SS)
      drawHeadCell(g, HEAD_W, HEAD_H, view, {
        rx: spec.headRx ?? (spec.type === 'crowd' ? 35 : 37),
        ry: spec.headRy ?? (spec.type === 'crowd' ? 40 : 42),
        skin: ec.skin ?? spec.skin ?? spec.palette?.skin ?? '#ead6c2',
        hair: spec.hair ?? spec.palette?.hair ?? '#455463',
        hairStyle: spec.hairStyle ?? (spec.type === 'guard' ? 'guardCap' : 'messy'),
        expr: ec.face ?? ec.expr,
        pupilScale: ec.pupilScale,
        glasses: spec.glasses ?? false,
        mask: spec.mask ?? false,
        mouthPainter: spec.mouthPainter,
        infected: ec.infected ?? 0,
        capAccent: spec.capAccent ?? null,
        rimColor: spec.rimColor ?? 'rgba(150,255,95,0.4)',
        isTired: ec.isTired ?? spec.isTired ?? false,
        uniBrow: spec.uniBrow ?? false,
        beard: spec.beard ?? false,
        blush: spec.blush ?? false
      })
      g.restore()
    })
  })
  return {
    tex: setupAtlasTex(c, SLOTS.length, exprList.length),
    cols: SLOTS.length,
    rows: exprList.length,
    exprMap: Object.fromEntries(exprList.map((e, i) => [e.expr, i]))
  }
}

/* ============================================================================
 * 精致有机肢体纹理（锥形裤腿 + 真实方向鞋靴 / 锥形衣袖 + 拇指手掌）
 * ============================================================================ */

export function buildLegTex({ color, shoeColor = '#2d2b2a', cuff = true, soleColor = '#d2d6d0' }) {
  const c = document.createElement('canvas')
  c.width = LEG_W * SS
  c.height = LEG_H * SS
  const g = c.getContext('2d')
  g.scale(SS, SS)
  g.lineJoin = 'round'; g.lineCap = 'round'
  const cx = LEG_W / 2

  // 锥形裤腿（大腿宽 -> 膝盖微收 -> 裤脚），顶部圆头伸入裤腰枢轴后方！
  fillRimStroke(g, (cc) => {
    cc.arc(cx, LEG_PIVOT_Y, 16, Math.PI, Math.PI * 2)
    cc.lineTo(cx + 14.5, 92)
    cc.lineTo(cx + 12.5, 152)
    cc.lineTo(cx - 12.5, 152)
    cc.lineTo(cx - 14.5, 92)
    cc.closePath()
  }, color, (cc) => {
    // 裤腿左侧赛璐璐阴影
    cc.fillStyle = 'rgba(18,22,28,0.22)'
    cc.fillRect(cx - 18, 0, 12, 160)
    // 膝盖微折痕
    cc.strokeStyle = 'rgba(26,24,22,0.22)'
    cc.lineWidth = 1.5
    cc.beginPath()
    cc.moveTo(cx - 8, 88); cc.quadraticCurveTo(cx, 92, cx + 8, 88)
    cc.moveTo(cx - 7, 138); cc.quadraticCurveTo(cx, 141, cx + 7, 138)
    cc.stroke()
    // 卷边裤脚
    if (cuff) {
      cc.fillStyle = shadeHex(color, 0.08)
      cc.fillRect(cx - 15, 142, 30, 11)
      cc.strokeStyle = 'rgba(26,24,22,0.28)'
      cc.beginPath(); cc.moveTo(cx - 14, 142); cc.lineTo(cx + 14, 142); cc.stroke()
    }
  }, INK, 2.2)

  // 真实方向感鞋靴（圆后跟 + 斜鞋背 + 胶底 + 鞋带点缀）
  fillRimStroke(g, (cc) => {
    cc.moveTo(cx - 14, 150)
    cc.lineTo(cx + 11, 150)
    cc.quadraticCurveTo(cx + 18, 154, cx + 27, 160)
    cc.quadraticCurveTo(cx + 30, 166, cx + 28, LEG_SOLE_Y)
    cc.lineTo(cx - 14, LEG_SOLE_Y)
    cc.quadraticCurveTo(cx - 17, 162, cx - 14, 150)
    cc.closePath()
  }, shoeColor, (cc) => {
    // 鞋底胶边
    cc.fillStyle = soleColor
    cc.fillRect(cx - 18, LEG_SOLE_Y - 5, 52, 6)
    cc.strokeStyle = INK; cc.lineWidth = 1.4
    cc.beginPath(); cc.moveTo(cx - 16, LEG_SOLE_Y - 5); cc.lineTo(cx + 30, LEG_SOLE_Y - 5); cc.stroke()
    // 鞋头高光
    cc.fillStyle = 'rgba(255,255,255,0.16)'
    cc.beginPath(); cc.ellipse(cx + 16, 161, 7, 3, 0.25, 0, Math.PI * 2); cc.fill()
    // 鞋带线
    cc.strokeStyle = 'rgba(235,238,236,0.55)'; cc.lineWidth = 1.3
    cc.beginPath()
    cc.moveTo(cx + 6, 154); cc.lineTo(cx + 13, 156)
    cc.moveTo(cx + 11, 157); cc.lineTo(cx + 18, 159)
    cc.stroke()
  }, INK, 2.2)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.generateMipmaps = false
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  return tex
}

export function buildArmTex({ color, skinColor = '#e8d5c2', band = null, prop = null }) {
  const c = document.createElement('canvas')
  c.width = ARM_W * SS
  c.height = ARM_H * SS
  const g = c.getContext('2d')
  g.scale(SS, SS)
  g.lineJoin = 'round'; g.lineCap = 'round'
  const cx = ARM_W / 2

  // 带拇指的圆润手掌（先画手腕末端再被袖口覆盖）
  fillRimStroke(g, (cc) => {
    cc.moveTo(cx - 8, 118)
    cc.lineTo(cx + 8, 118)
    cc.quadraticCurveTo(cx + 13, 126, cx + 11, 141)
    cc.quadraticCurveTo(cx + 5, 149, cx - 3, 146)
    // 大拇指曲线
    cc.quadraticCurveTo(cx - 11, 143, cx - 12, 134)
    cc.quadraticCurveTo(cx - 12, 126, cx - 8, 118)
    cc.closePath()
  }, skinColor, (cc) => {
    cc.fillStyle = 'rgba(90,56,42,0.16)'
    cc.fillRect(cx - 14, 116, 10, 34)
  }, INK, 2.0)

  // 断裂白色 07 号手环（男主标志细节）
  if (band) {
    fillRimStroke(g, (cc) => cc.roundRect(cx - 11, 115, 22, 9, 3), band, null, INK, 1.8)
    g.strokeStyle = '#d9483b'; g.lineWidth = 1.6
    g.beginPath(); g.moveTo(cx - 6, 119.5); g.lineTo(cx + 2, 119.5); g.stroke()
  }

  // 自然圆肩 + 微弯锥形袖管
  fillRimStroke(g, (cc) => {
    cc.arc(cx, ARM_PIVOT_Y, 13.5, Math.PI, Math.PI * 2)
    cc.quadraticCurveTo(cx + 14.5, 68, cx + 11.5, 116)
    cc.lineTo(cx - 11.5, 116)
    cc.quadraticCurveTo(cx - 14.5, 68, cx - 13.5, ARM_PIVOT_Y)
    cc.closePath()
  }, color, (cc) => {
    cc.fillStyle = 'rgba(18,24,30,0.18)'
    cc.fillRect(cx - 16, 0, 10, 122)
    // 肘部微褶皱
    cc.strokeStyle = 'rgba(26,24,22,0.22)'
    cc.lineWidth = 1.4
    cc.beginPath()
    cc.moveTo(cx - 7, 68); cc.quadraticCurveTo(cx, 72, cx + 6, 67)
    cc.stroke()
    // 袖口滚边
    cc.fillStyle = shadeHex(color, -0.1)
    cc.fillRect(cx - 13, 106, 26, 10)
    cc.strokeStyle = 'rgba(26,24,22,0.22)'
    cc.beginPath(); cc.moveTo(cx - 12, 106); cc.lineTo(cx + 12, 106); cc.stroke()
  }, INK, 2.2)

  // 值守员登记板道具
  if (prop === 'clipboard') {
    g.save()
    g.translate(cx + 2, 134)
    g.rotate(-0.18)
    fillRimStroke(g, (cc) => cc.roundRect(-18, -22, 36, 46, 4), '#7d6242', null, INK, 2.0)
    fillRimStroke(g, (cc) => cc.roundRect(-14, -15, 28, 35, 2), '#f2efe4', (cc) => {
      cc.strokeStyle = '#9aa3a0'; cc.lineWidth = 1.2
      for (const ly of [-6, 0, 6, 12]) { cc.beginPath(); cc.moveTo(-10, ly); cc.lineTo(10, ly); cc.stroke() }
    }, INK, 1.2)
    fillRimStroke(g, (cc) => cc.roundRect(-8, -25, 16, 8, 2), '#b8c0c4', null, INK, 1.4)
    g.restore()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.generateMipmaps = false
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  return tex
}

/** 向后兼容别名 */
export function buildLimbTex(opts) {
  if (opts.prop || opts.band || (opts.endH && opts.endH >= 24 && opts.endW <= 30)) {
    return buildArmTex({ color: opts.color, skinColor: opts.endColor, band: opts.band, prop: opts.prop })
  }
  return buildLegTex({ color: opts.color, shoeColor: opts.endColor })
}

export function buildTorsoAtlas(spec, drawBodyFn) {
  const c = document.createElement('canvas')
  c.width = TORSO_W * SS * SLOTS.length
  c.height = TORSO_H * SS
  const g = c.getContext('2d')
  SLOTS.forEach((view, col) => {
    g.save()
    g.beginPath()
    g.rect(col * TORSO_W * SS, 0, TORSO_W * SS, TORSO_H * SS)
    g.clip()
    g.translate(col * TORSO_W * SS, 0)
    g.scale(SS, SS)
    g.translate(TORSO_OX, TORSO_OY)
    g.lineJoin = 'round'; g.lineCap = 'round'
    drawBodyFn(g, view, spec)
    g.restore()
  })
  return setupAtlasTex(c, SLOTS.length, 1)
}

/* ============================================================================
 * 3D 手持道具
 * ============================================================================ */

export function makePropPipeMesh() {
  const g = new THREE.Group()
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.92, 0.022),
    new THREE.MeshStandardMaterial({ color: '#aebdc7', roughness: 0.38, metalness: 0.72, envMapIntensity: 0.15 })
  )
  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.18, 0.026),
    new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.85, metalness: 0.1, envMapIntensity: 0.05 })
  )
  bar.position.set(0.02, -0.34, 0.02)
  bar.rotation.z = 1.25
  grip.position.set(0.02, -0.34, 0.021)
  grip.rotation.z = 1.25
  g.add(bar, grip)
  g.visible = false
  return g
}

export function makePropCardMesh() {
  const c = document.createElement('canvas'); c.width = 96; c.height = 64
  const g = c.getContext('2d')
  fillRimStroke(g, (cc) => cc.roundRect(4, 4, 88, 56, 8), '#9c2a2e', null, INK, 4)
  g.fillStyle = '#f2e4cc'; g.fillRect(14, 16, 68, 12)
  g.fillStyle = '#f2c14e'; g.fillRect(14, 38, 28, 12)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.16), makeMat(tex, new THREE.Color('#ffffff')))
  m.position.set(0.04, -0.46, 0.03); m.visible = false
  return m
}

export function makePropBatonMesh() {
  const g = new THREE.Group()
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.34, 0.02), new THREE.MeshStandardMaterial({ color: '#c4453c', roughness: 0.45, metalness: 0.1, envMapIntensity: 0.05 }))
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.14, 0.024), new THREE.MeshStandardMaterial({ color: '#22262b', roughness: 0.85, metalness: 0.15, envMapIntensity: 0.05 }))
  tip.position.set(0, -0.58, 0.02)
  handle.position.set(0, -0.36, 0.022)
  g.add(tip, handle)
  return g
}

export function makePropCaneMesh() {
  const g = new THREE.Group()
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.72, 0.018), new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.82, metalness: 0.05, envMapIntensity: 0.05 }))
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.018), new THREE.MeshStandardMaterial({ color: '#422c1b', roughness: 0.82, metalness: 0.05, envMapIntensity: 0.05 }))
  shaft.position.set(0.04, -0.78, 0.015)
  hook.position.set(0.0, -0.44, 0.016)
  g.add(shaft, hook)
  return g
}

/* ============================================================================
 * 通用无缝 8 方向骨骼装配器
 * ============================================================================ */

export function assembleActor(spec, { shadowTex, drawTorsoFn, sittingTex = null, customProps = {} }) {
  const H = spec.height
  const P = P_FACTOR * H
  const tint = new THREE.Color(spec.tint ?? '#ffffff')
  const root = new THREE.Group()
  root.position.set(spec.position[0], 0, spec.position[2])
  const rig = new THREE.Group()
  root.add(rig)

  const shadowW = spec.kind === 'sitting' ? H * 0.92 : H * 0.56
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowW, H * 0.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(spec.position[0], 0.012, spec.position[2])

  let worldYaw = spec.worldYaw ?? 0
  let lastIdx = -1
  let currentExpr = spec.exprList?.[0]?.expr ?? 'neutral'
  let parts = null

  if (sittingTex) {
    const sitH = H * 1.0
    const sitW = sitH * 0.92
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sitW, sitH), makeMat(sittingTex, tint))
    mesh.position.y = sitH / 2 - 0.01
    mesh.receiveShadow = true
    rig.add(mesh)
  } else {
    const exprList = spec.exprList ?? [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    const headAtlas = buildHeadAtlas(spec, exprList)
    const torsoTex = buildTorsoAtlas(spec, drawTorsoFn)

    const legColor = spec.legColor ?? spec.palette?.secondary ?? '#466996'
    const armColor = spec.armColor ?? spec.palette?.primary ?? '#7d9ab0'
    const skinColor = spec.skin ?? spec.palette?.skin ?? '#ead6c2'
    const shoeColor = spec.shoeColor ?? '#2d2b2a'
    const soleColor = spec.soleColor ?? '#c8ccc6'

    const legTexL = buildLegTex({ color: legColor, shoeColor, soleColor, cuff: spec.cuff ?? true })
    const legTexR = buildLegTex({ color: legColor, shoeColor, soleColor, cuff: spec.cuff ?? true })
    const armTexL = buildArmTex({ color: armColor, skinColor: spec.gloveColor ?? skinColor })
    const armTexR = buildArmTex({
      color: spec.armRColor ?? armColor,
      skinColor: spec.gloveColor ?? skinColor,
      band: spec.wristBand ?? null,
      prop: spec.armRProp ?? null
    })

    // 严格等比统一世界尺寸（零拉伸、零空隙！）
    const legGeo = new THREE.PlaneGeometry(LEG_W * P, LEG_H * P)
    legGeo.translate(0, (LEG_PIVOT_Y - LEG_H / 2) * P, 0)

    const armGeo = new THREE.PlaneGeometry(ARM_W * P, ARM_H * P)
    armGeo.translate(0, (ARM_PIVOT_Y - ARM_H / 2) * P, 0)

    const torsoGeo = new THREE.PlaneGeometry(TORSO_W * P, TORSO_H * P)
    torsoGeo.translate(0, (TORSO_OY - TORSO_H / 2) * P, 0)

    const headGeo = new THREE.PlaneGeometry(HEAD_W * P, HEAD_H * P)
    headGeo.translate(0, (152 - HEAD_H / 2) * P, 0)

    const hipY = (LEG_SOLE_Y - LEG_PIVOT_Y) * P // 精确等于 150 * P，确保鞋底 y = 0！
    const shoulderY = 132 * P
    const headBaseY = 146 * P

    const torsoPivot = new THREE.Group()
    torsoPivot.position.set(0, hipY, 0)
    rig.add(torsoPivot)

    const build = spec.build ?? 1.0
    const legSpacing = 19 * P * Math.min(1.18, Math.max(0.88, build))
    const armSpacing = 40 * P * Math.min(1.22, Math.max(0.88, build))

    const legL = new THREE.Mesh(legGeo, makeMat(legTexL, tint))
    legL.position.set(-legSpacing, hipY, -0.015)
    legL.receiveShadow = true
    const legR = new THREE.Mesh(legGeo, makeMat(legTexR, tint))
    legR.position.set(legSpacing, hipY, -0.008)
    legR.receiveShadow = true
    rig.add(legL, legR)

    const torso = new THREE.Mesh(torsoGeo, makeMat(torsoTex, tint))
    torso.receiveShadow = true
    const armL = new THREE.Mesh(armGeo, makeMat(armTexL, tint))
    armL.position.set(-armSpacing, shoulderY, -0.022)
    armL.receiveShadow = true
    const armR = new THREE.Mesh(armGeo, makeMat(armTexR, tint))
    armR.position.set(armSpacing, shoulderY, 0.020)
    armR.receiveShadow = true
    // 颈柱底端 tuck 在衣领后层，零悬浮！
    const head = new THREE.Mesh(headGeo, makeMat(headAtlas.tex, tint))
    head.position.set(0, headBaseY, -0.003)
    head.receiveShadow = true

    torsoPivot.add(torso, armL, armR, head)

    if (customProps.pipe) armR.add(customProps.pipe)
    if (customProps.card) armL.add(customProps.card)
    if (customProps.baton) armR.add(customProps.baton)
    if (customProps.cane) armR.add(customProps.cane)

    parts = {
      torsoPivot, torso, torsoTex, legL, legR, armL, armR, head, headAtlas,
      propPipe: customProps.pipe ?? null,
      propCard: customProps.card ?? null,
      propBaton: customProps.baton ?? null,
      propCane: customProps.cane ?? null,
      H, P, hipY, headBaseY, legSpacing, armSpacing, _lastSlot: 0
    }
  }

  const updateJointSpacing = (slot) => {
    if (!parts) return
    const sf = slot === 2 ? 0.14 : slot === 1 || slot === 3 ? 0.58 : 1.0
    parts.legL.position.x = -parts.legSpacing * sf
    parts.legR.position.x = parts.legSpacing * sf
    parts.armL.position.x = -parts.armSpacing * sf
    parts.armR.position.x = parts.armSpacing * sf
    // 侧面/背面时微调手臂遮挡顺序
    if (slot === 2) {
      parts.armL.position.z = -0.024
      parts.armR.position.z = 0.022
    } else {
      parts.armL.position.z = -0.022
      parts.armR.position.z = 0.020
    }
  }

  const actor = {
    id: spec.id,
    name: spec.name,
    spec,
    mesh: root,
    shadow,
    parts,
    get worldYaw() { return worldYaw },
    setWorldYaw(yaw) { worldYaw = yaw },
    setPosition(x, y, z) {
      root.position.set(x, y, z)
      shadow.position.set(x, 0.012, z)
      const s = Math.max(0.45, 1 - y * 0.35)
      shadow.scale.set(s, s, 1)
    },
    setPose(pose = {}) {
      if (pose.worldYaw !== undefined) worldYaw = pose.worldYaw
      if (!parts) {
        rig.position.y = (pose.bob ?? 0) * 0.0022
        rig.rotation.z = pose.tilt ?? 0
        return
      }
      const {
        bob = 0, tilt = 0, crouch = 0,
        legLRot = 0, legRRot = 0,
        armLRot = 0.1, armRRot = -0.1,
        headRot = 0, headY = 0,
        expression, holdPipe = false, holdCard = false
      } = pose
      const drop = crouch * 0.095 * parts.H
      parts.torsoPivot.position.y = parts.hipY - drop + bob * 0.002
      parts.torsoPivot.rotation.z = tilt
      parts.legL.position.y = parts.hipY - drop * 0.45
      parts.legR.position.y = parts.hipY - drop * 0.45
      parts.legL.rotation.z = legLRot
      parts.legR.rotation.z = legRRot
      parts.armL.rotation.z = armLRot
      parts.armR.rotation.z = armRRot
      parts.head.rotation.z = headRot
      parts.head.position.y = parts.headBaseY + headY
      if (parts.propPipe) parts.propPipe.visible = !!holdPipe
      if (parts.propCard) parts.propCard.visible = !!holdCard
      if (expression && parts.headAtlas.exprMap[expression] !== undefined && expression !== currentExpr) {
        currentExpr = expression
        setAtlasCell(
          parts.headAtlas.tex,
          parts._lastSlot ?? 0,
          parts.headAtlas.exprMap[currentExpr],
          parts.headAtlas.cols,
          parts.headAtlas.rows
        )
      }
    },
    updateTurnaround(camera) {
      if (!camera) return
      const dx = camera.position.x - root.position.x
      const dz = camera.position.z - root.position.z
      const camYaw = Math.atan2(dx, dz)
      root.rotation.y = camYaw
      const rel = normalizeAngle(camYaw - worldYaw)
      const next = angleToDirSpec(rel)
      if (next.idx !== lastIdx) {
        if (lastIdx !== -1) {
          const prevCenter = lastIdx * (Math.PI / 4)
          if (Math.abs(normalizeAngle(rel - prevCenter)) < Math.PI / 8 + 0.06) return
        }
        lastIdx = next.idx
        rig.scale.x = next.flip ? -1 : 1
        if (sittingTex) {
          setAtlasCell(sittingTex, next.slot, 0, SLOTS.length, 1)
        } else if (parts) {
          parts._lastSlot = next.slot
          setAtlasCell(parts.torsoTex, next.slot, 0, SLOTS.length, 1)
          setAtlasCell(
            parts.headAtlas.tex,
            next.slot,
            parts.headAtlas.exprMap[currentExpr] ?? 0,
            parts.headAtlas.cols,
            parts.headAtlas.rows
          )
          updateJointSpacing(next.slot)
        }
      }
    },
    faceCamera(camera) { this.updateTurnaround(camera) }
  }

  return actor
}
