import {
  INK, fillRimStroke, drawStyledTorso, drawHipPelvis, drawPocket,
  shadeHex, assembleActor
} from './core.js'

/** 上班族/工人类：衬衫领带工牌、针织毛衣微胖工友、工装风衣男 */
export function createWorkerActors(shadowTex) {
  const specs = [
    {
      id: 'crowd_2', name: '戴眼镜上班族', type: 'crowd', kind: 'worker',
      position: [-2.65, 0, -3.15], worldYaw: 0.35, height: 1.8, build: 1.04,
      hair: '#3a3430', hairStyle: 'buzz', glasses: true, isTired: true,
      skin: '#e8d0b8', legColor: '#3f474f', shoeColor: '#272422', soleColor: '#484846',
      armColor: '#8ba4ad',
      palette: { primary: '#8ba4ad', secondary: '#3f474f', accent: '#9c3e3c', skin: '#e8d0b8', hair: '#3a3430' },
      tint: '#d4dddb',
      exprList: [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    },
    {
      id: 'crowd_8', name: '看手机上班族', type: 'crowd', kind: 'worker',
      position: [3.2, 0, 1.45], worldYaw: -0.75, height: 1.8, build: 0.99,
      hair: '#2f3238', hairStyle: 'short', glasses: true,
      skin: '#ecd4be', legColor: '#3a4959', shoeColor: '#252321', soleColor: '#4c4c4a',
      armColor: '#7e99a0',
      palette: { primary: '#7e99a0', secondary: '#3a4959', accent: '#c9a042', skin: '#ecd4be', hair: '#2f3238' },
      tint: '#d8dfdd',
      exprList: [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    },
    {
      id: 'crowd_13', name: '微胖毛衣工友', type: 'crowd', kind: 'sweater',
      position: [3.65, 0, -8.25], worldYaw: -1.5, height: 1.78, build: 1.18,
      hair: '#4a3d32', hairStyle: 'buzz', beard: true,
      skin: '#e2c4a8', legColor: '#665630', shoeColor: '#332c24', soleColor: '#5c5244',
      armColor: '#ad864e',
      palette: { primary: '#ad864e', secondary: '#665630', skin: '#e2c4a8', hair: '#4a3d32' },
      tint: '#c8d0cf',
      exprList: [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    },
    {
      id: 'crowd_7', name: '高个工装大衣男', type: 'crowd', kind: 'coat', outfit: 'coat',
      position: [-2.95, 0, -9.9], worldYaw: 2.95, height: 1.88, build: 1.02,
      hair: '#2e3338', hairStyle: 'short', isTired: true,
      skin: '#e6cdb4', legColor: '#373e45', shoeColor: '#232220', soleColor: '#444442',
      armColor: '#657568',
      palette: { primary: '#657568', secondary: '#373e45', skin: '#e6cdb4', hair: '#2e3338' },
      tint: '#c2ccca',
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
      const isCoat = spec.outfit === 'coat'
      const isSweater = spec.kind === 'sweater'

      drawHipPelvis(g, tw, -8, 22, spec.legColor, {
        belt: !isCoat, beltColor: '#2c251d', buckleColor: '#b9b4a0', isSide, isBack
      })

      drawStyledTorso(g, tw, -152, isCoat ? 38 : 6, spec.palette.primary, {
        waistPinch: isSweater ? 1.04 : 0.9,
        hipFlare: isCoat ? 1.08 : 0.96,
        belly: isSweater ? 7 * wScale : 0,
        ribHem: isSweater,
        rim: 'rgba(145,255,95,0.18)',
        seamX: isCoat && !isBack && !isSide ? fx : null
      })

      if (spec.kind === 'worker' && !isBack && !isSide) {
        // 白衬衫三角领 + 领带 + 胸袋工牌
        fillRimStroke(g, (c) => {
          c.moveTo(fx - 18, -150); c.lineTo(fx, -120); c.lineTo(fx + 18, -150); c.closePath()
        }, '#f2f4f2', null, INK, 1.7)
        fillRimStroke(g, (c) => {
          c.moveTo(fx - 4, -138); c.lineTo(fx + 4, -138); c.lineTo(fx + 6, -78); c.lineTo(fx, -68); c.lineTo(fx - 6, -78); c.closePath()
        }, spec.palette.accent ?? '#9c3e3c', null, INK, 1.5)
        // 工牌挂绳
        g.strokeStyle = '#32424f'; g.lineWidth = 1.6
        g.beginPath(); g.moveTo(fx - 12, -148); g.lineTo(fx + 16, -98); g.stroke()
        fillRimStroke(g, (c) => c.roundRect(fx + 10, -98, 16, 20, 2), '#e8ecef', null, INK, 1.3)
        g.fillStyle = '#4e738c'; g.fillRect(fx + 13, -94, 10, 6)
        // 胸袋
        drawPocket(g, fx - tw * 0.7, -104, 18, 20, shadeHex(spec.palette.primary, -0.05))
      } else if (isSweater && !isBack && !isSide) {
        // 温暖 V 领毛衣纹路与内搭白领
        fillRimStroke(g, (c) => {
          c.moveTo(fx - 16, -150); c.lineTo(fx, -122); c.lineTo(fx + 16, -150); c.closePath()
        }, '#e4dfd4', null, INK, 1.7)
        g.strokeStyle = 'rgba(60,42,20,0.22)'; g.lineWidth = 1.6
        for (const lx of [-24, -10, 10, 24]) {
          g.beginPath(); g.moveTo(lx, -134); g.lineTo(lx, -4); g.stroke()
        }
      } else if (isCoat && !isBack && !isSide) {
        // 长风衣双排扣 + 大口袋 + 领口翻领
        for (const s of [-1, 1]) {
          fillRimStroke(g, (c) => {
            c.moveTo(fx + s * 4, -148); c.lineTo(fx + s * 22, -146); c.lineTo(fx + s * 16, -110); c.lineTo(fx + s * 3, -102); c.closePath()
          }, shadeHex(spec.palette.primary, 0.06), null, INK, 1.7)
        }
        g.fillStyle = '#262420'
        for (const by of [-88, -62, -36, -10]) {
          g.beginPath(); g.arc(fx + 8, by, 3, 0, Math.PI * 2); g.fill()
        }
        drawPocket(g, fx - tw * 0.74, -22, 22, 24, shadeHex(spec.palette.primary, -0.06))
        drawPocket(g, fx + tw * 0.3, -22, 22, 24, shadeHex(spec.palette.primary, -0.06))
      }

      // 领口收边
      if (!isCoat && !isSide) {
        fillRimStroke(g, (c) => c.roundRect(-tw * 0.44, -155, tw * 0.88, 12, 4), shadeHex(spec.palette.primary, -0.08), null, INK, 1.7)
      }
    }
    return assembleActor(spec, { shadowTex, drawTorsoFn: drawTorso })
  })
}
