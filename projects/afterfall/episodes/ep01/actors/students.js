import {
  INK, fillRimStroke, drawStyledTorso, drawHipPelvis,
  drawBackpackBody, drawBackpackStraps, shadeHex, assembleActor
} from './core.js'

/** 学生类：高中/大学生避难者 — 宽松连帽卫衣、袋鼠兜、抽绳、精致双肩包 */
export function createStudentActors(shadowTex) {
  const specs = [
    {
      id: 'crowd_3', name: '女学生（马尾）', type: 'crowd', kind: 'student',
      position: [-2.35, 0, -0.5], worldYaw: 2.35, height: 1.64, build: 0.88,
      hair: '#4a352a', hairStyle: 'ponytail', mask: true, blush: true,
      skin: '#f2d5be', legColor: '#3f5f86', shoeColor: '#e0e5e2', soleColor: '#485058',
      armColor: '#e5d85c',
      palette: { primary: '#e5d85c', secondary: '#3f5f86', skin: '#f2d5be', hair: '#4a352a' },
      tint: '#dce0da',
      exprList: [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    },
    {
      id: 'crowd_11', name: '卫衣男学生', type: 'crowd', kind: 'student',
      position: [2.52, 0, 2.75], worldYaw: -1.65, height: 1.72, build: 0.94,
      hair: '#394654', hairStyle: 'cap',
      skin: '#eed1ba', legColor: '#3b5370', shoeColor: '#d8dedb', soleColor: '#3e444a',
      armColor: '#668f7e',
      palette: { primary: '#668f7e', secondary: '#3b5370', skin: '#eed1ba', hair: '#394654' },
      tint: '#dae0dc',
      exprList: [{ expr: 'neutral' }, { expr: 'panic' }, { expr: 'blink' }]
    }
  ]

  return specs.map((spec) => {
    const drawTorso = (g, view) => {
      const isSide = view === 'side'
      const is34 = view === 'front34' || view === 'back34'
      const isBack = view === 'back' || view === 'back34'
      const wScale = isSide ? 0.66 : is34 ? 0.88 : 1.0
      const tw = 44 * spec.build * wScale
      const fx = is34 ? 5 : 0
      const bagColor = spec.id === 'crowd_3' ? '#586773' : '#4a5459'
      const bagAcc = spec.id === 'crowd_3' ? '#7b8e9c' : '#6f7d84'

      // 背包主体（侧/背可见）
      if (isSide) {
        drawBackpackBody(g, -tw - 20, -134, 26, 88, bagColor, bagAcc)
      } else if (isBack) {
        drawBackpackBody(g, -tw * 0.72, -134, tw * 1.44, 92, bagColor, bagAcc)
      }

      // 臀部牛仔裤头（无缝衔接双腿）
      drawHipPelvis(g, tw, -8, 22, spec.legColor, { belt: false, isSide, isBack })

      // 宽松卫衣（微收下摆螺纹）
      drawStyledTorso(g, tw, -150, 8, spec.palette.primary, {
        waistPinch: 0.94, hipFlare: 0.96, shoulderDrop: 12,
        ribHem: true, rim: 'rgba(155,255,95,0.2)'
      })

      if (!isBack) {
        drawBackpackStraps(g, tw, -150, bagColor, isSide, is34)
        // 连帽领圈与抽绳
        fillRimStroke(g, (c) => {
          c.ellipse(fx, -149, tw * 0.56, 11, 0, 0, Math.PI * 2)
        }, shadeHex(spec.palette.primary, -0.06), null, INK, 1.9)
        if (!isSide) {
          g.strokeStyle = '#f2efe6'; g.lineWidth = 2.0
          g.beginPath()
          g.moveTo(fx - 7, -140); g.lineTo(fx - 8, -112)
          g.moveTo(fx + 7, -140); g.lineTo(fx + 8, -115)
          g.stroke()
          // 袋鼠前兜
          fillRimStroke(g, (c) => {
            c.moveTo(fx - tw * 0.56, -54)
            c.lineTo(fx + tw * 0.56, -54)
            c.lineTo(fx + tw * 0.68, -16)
            c.lineTo(fx - tw * 0.68, -16)
            c.closePath()
          }, shadeHex(spec.palette.primary, -0.07), null, INK, 1.7)
          // 卫衣胸前简约印花小徽标
          if (spec.id === 'crowd_11') {
            fillRimStroke(g, (c) => c.roundRect(fx - 12, -104, 24, 16, 4), '#d8e2dc', null, INK, 1.3)
            g.fillStyle = '#384654'; g.fillRect(fx - 7, -98, 14, 4)
          }
        }
      } else {
        // 背面连帽兜折线
        fillRimStroke(g, (c) => {
          c.moveTo(-tw * 0.62, -152)
          c.quadraticCurveTo(0, -116, tw * 0.62, -152)
          c.closePath()
        }, shadeHex(spec.palette.primary, -0.08), null, INK, 1.8)
      }
    }
    return assembleActor(spec, { shadowTex, drawTorsoFn: drawTorso })
  })
}
