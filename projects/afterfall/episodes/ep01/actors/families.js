import {
  INK, fillRimStroke, drawStyledTorso, drawHipPelvis, drawSkirt,
  shadeHex, assembleActor
} from './core.js'

/** 家庭/妇幼类：怀抱小孩的母亲们 — 柔和呢子大衣/百褶长裙 + 细腻襁褓婴儿 */
export function createFamilyActors(shadowTex) {
  const specs = [
    {
      id: 'crowd_1', name: '抱孩母亲', type: 'crowd', kind: 'mother_child', outfit: 'coat',
      position: [-3.25, 0, -1.55], worldYaw: 1.45, height: 1.72, build: 0.92,
      hair: '#423333', hairStyle: 'bun', mask: true, blush: true,
      skin: '#f0d6c2', legColor: '#424f5e', shoeColor: '#2c2726', soleColor: '#524e4a',
      armColor: '#96686c',
      palette: { primary: '#96686c', secondary: '#424f5e', skin: '#f0d6c2', hair: '#423333' },
      tint: '#d8dedb',
      exprList: [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    },
    {
      id: 'crowd_9', name: '长裙抱孩母亲', type: 'crowd', kind: 'mother_child', outfit: 'skirt',
      position: [3.65, 0, 3.35], worldYaw: -1.4, height: 1.7, build: 0.9,
      hair: '#5a3b2c', hairStyle: 'bob', blush: true,
      skin: '#f2d9c4', legColor: '#564552', shoeColor: '#2e2728', soleColor: '#524c4c',
      armColor: '#a08568',
      palette: { primary: '#a08568', secondary: '#564552', skin: '#f2d9c4', hair: '#5a3b2c' },
      tint: '#dfe2de',
      exprList: [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    }
  ]

  return specs.map((spec) => {
    const drawTorso = (g, view) => {
      const isSide = view === 'side'
      const is34 = view === 'front34' || view === 'back34'
      const isBack = view === 'back' || view === 'back34'
      const wScale = isSide ? 0.68 : is34 ? 0.88 : 1.0
      const tw = 44 * spec.build * wScale
      const fx = is34 ? 5 : 0

      if (spec.outfit === 'skirt') {
        drawSkirt(g, tw, -8, 56, spec.palette.secondary, isBack)
      } else {
        drawHipPelvis(g, tw, -8, 22, spec.legColor, { belt: false, isSide, isBack })
      }

      drawStyledTorso(g, tw, -150, spec.outfit === 'coat' ? 32 : 4, spec.palette.primary, {
        waistPinch: 0.86, hipFlare: 1.04, shoulderDrop: 13,
        rim: 'rgba(155,255,95,0.18)',
        seamX: spec.outfit === 'coat' && !isBack && !isSide ? fx : null
      })

      // 领口柔和围领
      if (!isBack && !isSide) {
        fillRimStroke(g, (c) => c.roundRect(fx - 20, -154, 40, 14, 6), shadeHex(spec.palette.primary, 0.14), null, INK, 1.7)
      }

      // 怀抱襁褓中的小孩（细致小被褥、小脸、黑豆眼与小毛帽！）
      if (!isBack) {
        const bx = isSide ? 16 : fx + 4
        const by = -96
        // 包被身体
        fillRimStroke(g, (c) => {
          c.ellipse(bx, by + 18, 26, 30, -0.25, 0, Math.PI * 2)
        }, spec.id === 'crowd_1' ? '#7a9682' : '#8598a6', (c) => {
          c.fillStyle = 'rgba(20,28,24,0.18)'; c.fillRect(bx - 30, by + 10, 22, 46)
          c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 1.6
          c.beginPath(); c.moveTo(bx - 20, by + 8); c.quadraticCurveTo(bx, by + 22, bx + 20, by + 6); c.stroke()
        }, INK, 2.0)
        // 小孩圆脸
        fillRimStroke(g, (c) => c.arc(bx + 6, by - 14, 15, 0, Math.PI * 2), '#f4d9c4', (c) => {
          c.fillStyle = 'rgba(230,130,120,0.22)'
          c.beginPath(); c.arc(bx + 1, by - 10, 3.2, 0, Math.PI * 2); c.arc(bx + 12, by - 10, 3.2, 0, Math.PI * 2); c.fill()
        }, INK, 1.9)
        // 小毛帽
        fillRimStroke(g, (c) => c.ellipse(bx + 6, by - 21, 16, 10, -0.1, Math.PI, Math.PI * 2), '#d8be8a', null, INK, 1.8)
        fillRimStroke(g, (c) => c.arc(bx + 2, by - 31, 4.5, 0, Math.PI * 2), '#e8d4a6', null, INK, 1.5)
        // 乖巧闭眼/睁眼
        g.fillStyle = INK
        g.beginPath(); g.arc(bx + 3, by - 14, 1.7, 0, Math.PI * 2); g.arc(bx + 11, by - 14, 1.7, 0, Math.PI * 2); g.fill()
        // 母亲轻托包被的小手
        fillRimStroke(g, (c) => c.ellipse(bx - 14, by + 24, 9, 6.5, 0.3, 0, Math.PI * 2), spec.skin, null, INK, 1.7)
      }
    }
    return assembleActor(spec, { shadowTex, drawTorsoFn: drawTorso })
  })
}
