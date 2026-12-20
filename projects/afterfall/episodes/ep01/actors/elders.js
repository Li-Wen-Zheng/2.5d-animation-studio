import {
  INK, fillRimStroke, drawStyledTorso, drawHipPelvis, drawSkirt,
  drawPocket, shadeHex, makePropCaneMesh, assembleActor
} from './core.js'

/** 老年人类：拄拐老人（真木拐杖 + 羊毛开衫 + 围巾）、盘发老太太（暖色披肩 + 百褶长裙） */
export function createElderActors(shadowTex) {
  const specs = [
    {
      id: 'crowd_4', name: '拄拐老人', type: 'crowd', kind: 'elder', outfit: 'coat',
      position: [-3.85, 0, 3.6], worldYaw: 1.15, height: 1.66, build: 0.96,
      hair: '#bcc3c7', hairStyle: 'bald', glasses: true, isTired: true,
      skin: '#e0c6b0', legColor: '#544a3f', shoeColor: '#2d2823', soleColor: '#524c44',
      armColor: '#867b68',
      palette: { primary: '#867b68', secondary: '#544a3f', skin: '#e0c6b0', hair: '#bcc3c7' },
      tint: '#dcded9',
      exprList: [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    },
    {
      id: 'crowd_14', name: '老太太（盘发）', type: 'crowd', kind: 'elder', outfit: 'skirt',
      position: [3.4, 0, -10.1], worldYaw: -2.9, height: 1.62, build: 0.94,
      hair: '#c0c7ca', hairStyle: 'bun', isTired: true,
      skin: '#e2c8b2', legColor: '#4e4549', shoeColor: '#2a2526', soleColor: '#4e4848',
      armColor: '#88686c',
      palette: { primary: '#88686c', secondary: '#4e4549', skin: '#e2c8b2', hair: '#c0c7ca' },
      tint: '#c0c8c7',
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

      drawStyledTorso(g, tw, -150, spec.outfit === 'coat' ? 28 : 4, spec.palette.primary, {
        waistPinch: 0.96, hipFlare: 1.04, shoulderDrop: 15, belly: 3 * wScale,
        rim: 'rgba(155,255,95,0.16)',
        seamX: !isBack && !isSide ? fx : null
      })

      if (!isBack && !isSide) {
        if (spec.outfit === 'coat') {
          // 老人保暖毛呢围巾 + 木质纽扣
          fillRimStroke(g, (c) => c.roundRect(fx - 26, -156, 52, 20, 8), '#6b5344', null, INK, 1.9)
          fillRimStroke(g, (c) => c.roundRect(fx + 6, -142, 13, 38, 4), '#6b5344', null, INK, 1.7)
          g.fillStyle = '#382c22'
          for (const by of [-94, -68, -42, -16]) {
            g.beginPath(); g.arc(fx + 7, by, 3.2, 0, Math.PI * 2); g.fill()
          }
          drawPocket(g, fx - tw * 0.72, -32, 20, 22, shadeHex(spec.palette.primary, -0.06))
        } else {
          // 老太太针织披肩 + 小纽扣
          fillRimStroke(g, (c) => {
            c.moveTo(-tw * 0.92, -150); c.lineTo(tw * 0.92, -150)
            c.quadraticCurveTo(tw * 0.85, -104, fx, -92)
            c.quadraticCurveTo(-tw * 0.85, -104, -tw * 0.92, -150)
            c.closePath()
          }, '#a68d88', (c) => {
            c.strokeStyle = 'rgba(255,240,235,0.32)'; c.lineWidth = 1.6
            c.beginPath(); c.moveTo(-tw * 0.7, -110); c.quadraticCurveTo(0, -98, tw * 0.7, -110); c.stroke()
          }, INK, 1.9)
        }
      }
    }
    return assembleActor(spec, {
      shadowTex,
      drawTorsoFn: drawTorso,
      customProps: spec.id === 'crowd_4' ? { cane: makePropCaneMesh() } : {}
    })
  })
}
