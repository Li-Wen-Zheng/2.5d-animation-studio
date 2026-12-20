import {
  SLOTS, INK, SS, fillRimStroke, drawStyledTorso, drawHipPelvis, drawSkirt,
  drawPocket, shadeHex, setupAtlasTex, assembleActor
} from './core.js'

/** 2× 超采样精绘坐姿避难者（告别方块乐高墩！曲膝/抱头/自然鞋靴/层次发型） */
function buildSittingAtlas(spec) {
  const CW = 240; const CH = 260
  const c = document.createElement('canvas')
  c.width = CW * SS * SLOTS.length
  c.height = CH * SS
  const g = c.getContext('2d')

  const cMain = spec.palette.primary
  const cPants = spec.palette.secondary
  const cAccent = spec.palette.accent ?? null
  const skin = spec.palette.skin ?? '#eed4be'
  const hair = spec.palette.hair ?? '#3a3430'
  const shoeCol = '#2a2826'

  SLOTS.forEach((view, col) => {
    const isSide = view === 'side'
    const is34 = view === 'front34' || view === 'back34'
    const isBack = view === 'back' || view === 'back34'
    const wScale = isSide ? 0.78 : is34 ? 0.92 : 1.0
    const bw = 46 * (spec.build ?? 1) * wScale

    g.save()
    g.beginPath(); g.rect(col * CW * SS, 0, CW * SS, CH * SS); g.clip()
    g.translate(col * CW * SS, 0)
    g.scale(SS, SS)
    g.translate(CW / 2, CH - 6)
    g.lineJoin = 'round'; g.lineCap = 'round'

    // 1. 臀部与曲腿抱膝轮廓（自然折叠，不再是扁方块！）
    const drawLegsAndShoes = () => {
      if (isSide) {
        // 侧面清晰屈膝轮廓
        fillRimStroke(g, (cc) => {
          cc.moveTo(-bw * 0.7, -48)
          cc.quadraticCurveTo(bw * 0.9, -98, bw * 1.15, -62)
          cc.quadraticCurveTo(bw * 1.35, -26, bw * 0.92, -8)
          cc.lineTo(-bw * 0.75, -8)
          cc.quadraticCurveTo(-bw * 0.95, -24, -bw * 0.7, -48)
          cc.closePath()
        }, cPants, (cc) => {
          cc.fillStyle = 'rgba(18,22,28,0.22)'; cc.fillRect(-bw, -100, bw * 0.9, 100)
          cc.strokeStyle = 'rgba(26,24,22,0.28)'; cc.lineWidth = 1.6
          cc.beginPath(); cc.moveTo(-10, -32); cc.quadraticCurveTo(22, -46, 38, -28); cc.stroke()
        }, INK, 2.2)
        // 侧面贴地运动鞋
        fillRimStroke(g, (cc) => {
          cc.moveTo(bw * 0.56, -24); cc.lineTo(bw * 0.94, -24)
          cc.quadraticCurveTo(bw * 1.36, -14, bw * 1.38, -2)
          cc.lineTo(bw * 0.54, -2); cc.closePath()
        }, shoeCol, (cc) => {
          cc.fillStyle = '#c8ccc6'; cc.fillRect(bw * 0.5, -7, bw * 1.0, 6)
        }, INK, 2.1)
      } else {
        // 正/斜/背 双膝并拢或微开自然曲膝
        fillRimStroke(g, (cc) => {
          cc.moveTo(-bw * 1.05, -26)
          cc.quadraticCurveTo(-bw * 1.02, -92, -bw * 0.42, -96)
          cc.quadraticCurveTo(0, -82, bw * 0.42, -96)
          cc.quadraticCurveTo(bw * 1.02, -92, bw * 1.05, -26)
          cc.quadraticCurveTo(bw * 0.98, -6, 0, -6)
          cc.quadraticCurveTo(-bw * 0.98, -6, -bw * 1.05, -26)
          cc.closePath()
        }, cPants, (cc) => {
          cc.fillStyle = 'rgba(18,22,28,0.22)'; cc.fillRect(-bw * 1.1, -100, bw * 0.72, 100)
          // 中缝折痕体现双腿
          cc.strokeStyle = 'rgba(26,24,22,0.38)'; cc.lineWidth = 2.0
          cc.beginPath(); cc.moveTo(0, -84); cc.lineTo(0, -10); cc.stroke()
        }, INK, 2.2)
        // 两只贴地圆润运动鞋
        for (const s of [-1, 1]) {
          const sx = s * (bw * 0.52)
          fillRimStroke(g, (cc) => {
            cc.moveTo(sx - 15, -20); cc.lineTo(sx + 15, -20)
            cc.quadraticCurveTo(sx + 19, -10, sx + 17, -1)
            cc.lineTo(sx - 17, -1); cc.quadraticCurveTo(sx - 19, -10, sx - 15, -20)
            cc.closePath()
          }, shoeCol, (cc) => {
            cc.fillStyle = '#c8ccc6'; cc.fillRect(sx - 19, -6, 38, 6)
          }, INK, 2.1)
        }
      }
    }

    // 2. 躯干微前倾（真实疲惫坐姿）
    const hxShift = isSide ? -8 : 0
    g.save()
    g.translate(hxShift, -54)
    if (isSide) g.rotate(0.12)
    drawStyledTorso(g, bw * 0.96, -104, 14, cMain, {
      waistPinch: 0.96, hipFlare: 1.06, shoulderDrop: 12,
      ribHem: true, rim: 'rgba(155,255,95,0.18)'
    })
    if (cAccent && !isBack) {
      fillRimStroke(g, (cc) => cc.roundRect(-bw * 0.56, -108, bw * 1.12, 16, 7), cAccent, null, INK, 1.9)
    }
    g.restore()

    // 抱膝时腿放在躯干前面
    drawLegsAndShoes()

    // 3. 头部（轻微低垂疲惫）
    const headX = isSide ? 4 : is34 ? 4 : 0
    const headY = -182
    g.save()
    g.translate(headX, headY)
    if (isSide) g.rotate(0.1)

    // 长发后层
    if (spec.hairStyle === 'long') {
      fillRimStroke(g, (cc) => {
        cc.moveTo(-38, -28); cc.quadraticCurveTo(-48, 20, -34, 62)
        cc.quadraticCurveTo(0, 70, 34, 62); cc.quadraticCurveTo(48, 20, 38, -28); cc.closePath()
      }, shadeHex(hair, -0.14), null, INK, 2.1)
    }

    // 脸颊与后脑
    fillRimStroke(g, (cc) => cc.ellipse(0, 0, isSide ? 32 : 34, 38, 0, 0, Math.PI * 2), skin, (cc) => {
      cc.fillStyle = 'rgba(72,56,42,0.14)'
      cc.beginPath(); cc.ellipse(-18, 4, 24, 42, 0, 0, Math.PI * 2); cc.fill()
    }, INK, 2.2)

    if (isBack) {
      fillRimStroke(g, (cc) => {
        if (spec.hairStyle === 'beanie') cc.ellipse(0, -10, 37, 30, 0, Math.PI * 0.88, Math.PI * 2.12)
        else cc.ellipse(0, -2, 36, 38, 0, 0, Math.PI * 2)
      }, hair, null, INK, 2.2)
    } else {
      // 头发/毛线帽
      if (spec.hairStyle === 'beanie') {
        fillRimStroke(g, (cc) => cc.ellipse(0, -16, 37, 27, 0, Math.PI, Math.PI * 2), hair, (cc) => {
          cc.strokeStyle = 'rgba(0,0,0,0.16)'; cc.lineWidth = 1.6
          for (const lx of [-20, -8, 4, 16]) { cc.beginPath(); cc.moveTo(lx, -44); cc.lineTo(lx, -16); cc.stroke() }
        }, INK, 2.2)
        fillRimStroke(g, (cc) => cc.roundRect(-38, -22, 76, 14, 6), shadeHex(hair, -0.12), null, INK, 2.0)
      } else {
        fillRimStroke(g, (cc) => {
          cc.moveTo(-36, 4); cc.quadraticCurveTo(-39, -42, 0, -42)
          cc.quadraticCurveTo(39, -42, 36, 4)
          cc.lineTo(28, -14); cc.quadraticCurveTo(4, -10, -28, -14); cc.closePath()
        }, hair, null, INK, 2.2)
      }
      // 疲惫大眼睛（与站立角色画风统一！）
      const exList = isSide ? [13] : [-12, 12]
      for (const ex of exList) {
        fillRimStroke(g, (cc) => cc.ellipse(ex, -1, 8.2, 8.4, 0, 0, Math.PI * 2), '#ffffff', (cc) => {
          cc.fillStyle = shadeHex(skin, -0.06)
          cc.fillRect(ex - 9, -11, 18, 6.5)
        }, INK, 1.9)
        g.fillStyle = INK; g.beginPath(); g.arc(ex + (isSide ? 2 : 0), 1, 2.1, 0, Math.PI * 2); g.fill()
      }
      if (spec.mask) {
        fillRimStroke(g, (cc) => cc.roundRect(isSide ? -4 : -20, 9, isSide ? 32 : 40, 21, 7), '#e1e8ec', null, INK, 1.8)
      } else {
        g.strokeStyle = INK; g.lineWidth = 1.9
        g.beginPath(); g.moveTo(isSide ? 10 : -7, 20); g.quadraticCurveTo(isSide ? 16 : 0, 17, isSide ? 22 : 7, 20); g.stroke()
      }
    }
    g.restore()

    // 4. 自然弯曲手臂：抱头或环抱双膝
    if (spec.armPose === 'head' && !isBack) {
      for (const s of [-1, 1]) {
        if (isSide && s === -1) continue
        fillRimStroke(g, (cc) => {
          cc.moveTo(s * (bw * 0.78), -136)
          cc.quadraticCurveTo(s * (bw * 1.15), -162, s * 30, -196)
          cc.lineTo(s * 18, -186)
          cc.quadraticCurveTo(s * (bw * 0.85), -150, s * (bw * 0.52), -122)
          cc.closePath()
        }, cMain, null, INK, 2.1)
        // 手掌扶额
        fillRimStroke(g, (cc) => cc.ellipse(s * 24, -194, 8, 9, s * -0.4, 0, Math.PI * 2), skin, null, INK, 1.8)
      }
    } else if (!isBack) {
      // 环抱双膝手臂
      if (isSide) {
        fillRimStroke(g, (cc) => {
          cc.moveTo(-4, -124); cc.quadraticCurveTo(18, -86, 48, -74)
          cc.lineTo(44, -60); cc.quadraticCurveTo(6, -74, -18, -112); cc.closePath()
        }, cMain, null, INK, 2.1)
        fillRimStroke(g, (cc) => cc.ellipse(46, -67, 8, 7, 0.2, 0, Math.PI * 2), skin, null, INK, 1.8)
      } else {
        for (const s of [-1, 1]) {
          fillRimStroke(g, (cc) => {
            cc.moveTo(s * (bw * 0.88), -128)
            cc.quadraticCurveTo(s * (bw * 0.98), -82, s * 16, -74)
            cc.lineTo(s * 12, -58)
            cc.quadraticCurveTo(s * (bw * 0.76), -70, s * (bw * 0.68), -114)
            cc.closePath()
          }, cMain, null, INK, 2.1)
        }
        fillRimStroke(g, (cc) => cc.ellipse(0, -66, 13, 8, 0, 0, Math.PI * 2), skin, null, INK, 1.8)
      }
    }

    g.restore()
  })
  return setupAtlasTex(c, SLOTS.length, 1)
}

/** 普通市民/坐姿避难者类：拎包男、长发女职员、捂头青年、抱膝女生、抱膝大叔 */
export function createCitizenActors(shadowTex) {
  const standingSpecs = [
    {
      id: 'crowd_5', name: '拎包男市民', type: 'crowd', kind: 'citizen',
      position: [-2.25, 0, -7.75], worldYaw: 2.8, height: 1.78, build: 1.12,
      hair: '#3e423e', hairStyle: 'cap', beard: true,
      skin: '#e6ccb2', legColor: '#3f5f86', shoeColor: '#2c2926', soleColor: '#56544e',
      armColor: '#6d8774',
      palette: { primary: '#6d8774', secondary: '#3f5f86', skin: '#e6ccb2', hair: '#3e423e' },
      tint: '#c8d0ce',
      exprList: [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    },
    {
      id: 'crowd_12', name: '长发女职员', type: 'crowd', kind: 'citizen', outfit: 'skirt',
      position: [2.62, 0, -6.2], worldYaw: -2.45, height: 1.74, build: 0.87,
      hair: '#3a2c2c', hairStyle: 'long', mask: true, blush: true,
      skin: '#f0d8c4', legColor: '#404c54', shoeColor: '#272323', soleColor: '#4a4545',
      armColor: '#759a9c',
      palette: { primary: '#759a9c', secondary: '#404c54', accent: '#c97b58', skin: '#f0d8c4', hair: '#3a2c2c' },
      tint: '#cfd8d6',
      exprList: [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    }
  ]

  const sittingSpecs = [
    {
      id: 'crowd_0', name: '捂头青年（坐）', type: 'crowd', kind: 'sitting',
      position: [-3.55, 0, 0.35], worldYaw: 0.9, height: 1.08, build: 0.96, hairStyle: 'beanie', armPose: 'head',
      tint: '#d9dfdb', palette: { primary: '#8a6d4f', secondary: '#3f5f86', accent: '#c9a646', hair: '#456452', skin: '#f0d5be' }
    },
    {
      id: 'crowd_6', name: '抱膝女生（坐）', type: 'crowd', kind: 'sitting',
      position: [-3.9, 0, -4.1], worldYaw: 0.8, height: 1.02, build: 0.88, hairStyle: 'long', mask: true,
      tint: '#cfd8d6', palette: { primary: '#6c7c98', secondary: '#394050', accent: '#c4b18e', hair: '#4a3530', skin: '#f0d8c6' }
    },
    {
      id: 'crowd_10', name: '抱膝大叔（坐）', type: 'crowd', kind: 'sitting',
      position: [2.88, 0, 0.25], worldYaw: -0.55, height: 1.1, build: 1.08, hairStyle: 'buzz',
      tint: '#d6dcd9', palette: { primary: '#698070', secondary: '#635430', hair: '#3c3a36', skin: '#e6c8ae' }
    }
  ]

  const standing = standingSpecs.map((spec) => {
    const drawTorso = (g, view) => {
      const isSide = view === 'side'
      const is34 = view === 'front34' || view === 'back34'
      const isBack = view === 'back' || view === 'back34'
      const wScale = isSide ? 0.68 : is34 ? 0.88 : 1.0
      const tw = 44 * spec.build * wScale
      const fx = is34 ? 5 : 0

      if (spec.outfit === 'skirt') {
        drawSkirt(g, tw, -8, 54, spec.palette.secondary, isBack)
      } else {
        drawHipPelvis(g, tw, -8, 22, spec.legColor, { belt: true, beltColor: '#2d261e', isSide, isBack })
      }
      drawStyledTorso(g, tw, -150, 6, spec.palette.primary, {
        waistPinch: spec.outfit === 'skirt' ? 0.84 : 0.94,
        belly: spec.id === 'crowd_5' ? 5 * wScale : 0,
        ribHem: spec.outfit !== 'skirt',
        rim: 'rgba(155,255,95,0.18)',
        seamX: spec.id === 'crowd_5' && !isBack && !isSide ? fx : null
      })

      if (spec.id === 'crowd_5' && !isBack && !isSide) {
        // 斜挎帆布包背带与口袋
        g.strokeStyle = '#473c2f'; g.lineWidth = 5
        g.beginPath(); g.moveTo(-tw * 0.56, -148); g.lineTo(tw * 0.66, -10); g.stroke()
        drawPocket(g, fx - tw * 0.68, -42, 18, 22, shadeHex(spec.palette.primary, -0.06))
        drawPocket(g, fx + tw * 0.28, -42, 18, 22, shadeHex(spec.palette.primary, -0.06))
      }
      if (spec.palette.accent && !isBack) {
        fillRimStroke(g, (c) => c.roundRect(fx - 22, -154, 44, 15, 7), spec.palette.accent, null, INK, 1.8)
        if (!isSide) {
          fillRimStroke(g, (c) => c.roundRect(fx + 6, -140, 11, 34, 4), spec.palette.accent, null, INK, 1.6)
        }
      }
    }
    return assembleActor(spec, { shadowTex, drawTorsoFn: drawTorso })
  })

  const sitting = sittingSpecs.map((spec) => assembleActor(spec, {
    shadowTex,
    sittingTex: buildSittingAtlas(spec)
  }))

  return [...standing, ...sitting]
}
