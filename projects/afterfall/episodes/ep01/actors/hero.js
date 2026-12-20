import {
  INK, fillRimStroke, drawStyledTorso, drawHipPelvis, drawPocket,
  drawBackpackBody, drawBackpackStraps, assembleActor,
  makePropPipeMesh, makePropCardMesh, shadeHex
} from './core.js'

/** 主角类：失忆男主（暂代号 07）— 利落连帽夹克 + 暖橙围巾 + 07 手环 + 清晰剪影 */
export function createHeroActors(shadowTex) {
  const spec = {
    id: 'hero',
    name: '失忆男主（07）',
    type: 'hero',
    position: [-0.95, 0, 2.35],
    worldYaw: 0.0,
    height: 1.82,
    build: 1.0,
    tint: '#ffffff',
    skin: '#ead7c3',
    hair: '#6e94aa', // 冷青灰质感短发，在昏暗防空洞里视觉焦点突出
    hairStyle: 'messy',
    isTired: true,
    legColor: '#3f5f86', // 经典牛仔蓝工装裤
    shoeColor: '#2d2c2b',
    soleColor: '#d0d4ce',
    armColor: '#e4eaec',
    armRColor: '#d8e0e3',
    wristBand: '#f5f6f2',
    rimColor: 'rgba(155,255,95,0.48)',
    exprList: [
      { expr: 'confused' },
      { expr: 'alert' },
      { expr: 'shock' },
      { expr: 'fierce' },
      { expr: 'dread' },
      { expr: 'blink' }
    ]
  }

  const drawTorso = (g, view) => {
    const isSide = view === 'side'
    const is34 = view === 'front34' || view === 'back34'
    const isBack = view === 'back' || view === 'back34'
    const wScale = isSide ? 0.66 : is34 ? 0.88 : 1.0
    const tw = 45 * wScale
    const fx = is34 ? 6 : 0

    // 背后战术小背包（侧/背可见主体）
    if (isSide) {
      drawBackpackBody(g, -tw - 22, -138, 28, 92, '#47555e', '#697a85')
    } else if (isBack) {
      drawBackpackBody(g, -tw * 0.72, -138, tw * 1.44, 96, '#47555e', '#697a85')
    }

    // 臀部裤头 + 战术腰带（无缝衔接双腿枢轴！）
    drawHipPelvis(g, tw, -8, 22, '#3f5f86', { belt: true, beltColor: '#2a241d', buckleColor: '#c9a64c', isSide, isBack })

    // 夹克衣身（微收腰宽肩剪影 + 赛璐璐阴影 + 边缘光）
    drawStyledTorso(g, tw, -152, 10, '#e6ecee', {
      waistPinch: 0.89,
      hipFlare: 0.99,
      shoulderDrop: 10,
      rim: 'rgba(155,255,95,0.32)',
      shadowColor: 'rgba(34,48,58,0.17)',
      ribHem: true
    })

    // 背包背带
    if (!isBack) {
      drawBackpackStraps(g, tw, -152, '#3f4c54', isSide, is34)
    }

    // 浅青内搭 + 敞开式翻领（正/斜前/侧）
    if (!isBack) {
      const zx = isSide ? tw - 9 : fx
      const zw = isSide ? 11 : 22 * wScale
      fillRimStroke(g, (c) => {
        c.moveTo(zx - zw / 2, -148)
        c.lineTo(zx + zw / 2, -148)
        c.lineTo(zx + zw * 0.42, 10)
        c.lineTo(zx - zw * 0.42, 10)
        c.closePath()
      }, '#9cd5df', (c) => {
        c.fillStyle = 'rgba(28,62,72,0.14)'; c.fillRect(zx - zw / 2, -150, zw * 0.42, 165)
      }, INK, 1.9)

      // 夹克翻领折边
      if (!isSide) {
        for (const s of [-1, 1]) {
          fillRimStroke(g, (c) => {
            c.moveTo(fx + s * (zw / 2), -148)
            c.lineTo(fx + s * (zw / 2 + 12 * wScale), -146)
            c.lineTo(fx + s * (zw / 2 + 10 * wScale), -114)
            c.lineTo(fx + s * (zw / 2 - 1), -102)
            c.closePath()
          }, '#f2f6f7', null, INK, 1.8)
        }
        // 胸袋与下口袋
        drawPocket(g, fx - tw * 0.72, -104, tw * 0.34, 24, shadeHex('#e6ecee', -0.04))
        drawPocket(g, fx + tw * 0.38, -42, tw * 0.38, 28, shadeHex('#e6ecee', -0.04))
        drawPocket(g, fx - tw * 0.76, -42, tw * 0.38, 28, shadeHex('#e6ecee', -0.04))
        // 左肩小号灰尘污迹/编号 patch
        fillRimStroke(g, (c) => c.roundRect(fx + tw * 0.36, -104, 18, 13, 2), '#e88236', null, INK, 1.3)
        g.fillStyle = '#fff5e6'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'
        g.fillText('07', fx + tw * 0.36 + 9, -94)
      }
    } else {
      // 背面中缝 & 折痕
      g.strokeStyle = 'rgba(26,24,22,0.45)'; g.lineWidth = 1.6
      g.beginPath(); g.moveTo(0, -148); g.lineTo(0, 6); g.stroke()
    }

    // 暖橙色围巾（主角最强辨识度视觉锚点，紧贴领口包住颈底！）
    fillRimStroke(g, (c) => {
      c.moveTo(-tw * 0.62, -158)
      c.quadraticCurveTo(0, -162, tw * 0.62, -158)
      c.quadraticCurveTo(tw * 0.66, -144, tw * 0.56, -134)
      c.quadraticCurveTo(0, -128, -tw * 0.56, -134)
      c.quadraticCurveTo(-tw * 0.66, -144, -tw * 0.62, -158)
      c.closePath()
    }, '#eb8534', (c) => {
      c.fillStyle = 'rgba(120,42,10,0.22)'; c.fillRect(-tw, -140, tw * 2, 16)
      c.strokeStyle = 'rgba(255,220,175,0.45)'; c.lineWidth = 1.8
      c.beginPath(); c.moveTo(-tw * 0.42, -150); c.quadraticCurveTo(0, -154, tw * 0.42, -150); c.stroke()
    }, INK, 2.2)

    // 飘逸围巾垂尾
    if (!isBack && !isSide) {
      fillRimStroke(g, (c) => {
        c.moveTo(fx + 10 * wScale, -135)
        c.quadraticCurveTo(fx + 28 * wScale, -110, fx + 22 * wScale, -76)
        c.lineTo(fx + 9 * wScale, -82)
        c.quadraticCurveTo(fx + 12 * wScale, -112, fx + 1, -134)
        c.closePath()
      }, '#eb8534', (c) => {
        c.fillStyle = 'rgba(120,42,10,0.2)'; c.fillRect(fx, -138, 12, 65)
      }, INK, 2.0)
    }
  }

  const actor = assembleActor(spec, {
    shadowTex,
    drawTorsoFn: drawTorso,
    customProps: { pipe: makePropPipeMesh(), card: makePropCardMesh() }
  })
  actor.setPose({ expression: 'confused' })
  return [actor]
}
