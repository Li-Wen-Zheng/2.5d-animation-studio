import {
  INK, fillRimStroke, drawStyledTorso, drawHipPelvis, drawPocket,
  assembleActor, makePropBatonMesh
} from './core.js'

/** 值守员/安保类：B-07 防空洞执勤员（A 登记员 / B 门卫）— 挺括战术背心、反光条、肩章与工牌 */
export function createGuardActors(shadowTex) {
  const specs = [
    {
      id: 'guard_a', name: '值守员 A（登记）', type: 'guard', variant: 'a',
      position: [-2.75, 0, -5.6], worldYaw: 0.55, height: 1.84, build: 1.04, tint: '#edf2f0',
      skin: '#e0c7b0', hair: '#2f3840', hairStyle: 'guardCap', capAccent: '#e2c44a',
      isTired: true, uniBrow: false,
      legColor: '#2f3d4a', shoeColor: '#1f2326', soleColor: '#484d52',
      armColor: '#42596c', gloveColor: '#293038',
      armRProp: 'clipboard',
      exprList: [{ expr: 'neutral' }, { expr: 'suspicious' }, { expr: 'panic' }, { expr: 'blink' }]
    },
    {
      id: 'guard_b', name: '值守员 B（门卫）', type: 'guard', variant: 'b',
      position: [1.35, 0, -9.8], worldYaw: -0.45, height: 1.86, build: 1.08, tint: '#e4ebe8',
      skin: '#ddc0a8', hair: '#2c343b', hairStyle: 'guardCap', capAccent: '#ea594a',
      isTired: false, beard: true,
      legColor: '#2a3642', shoeColor: '#1c2024', soleColor: '#444a4e',
      armColor: '#3a4e60', gloveColor: '#252b32',
      exprList: [{ expr: 'neutral' }, { expr: 'suspicious' }, { expr: 'panic' }, { expr: 'blink' }]
    }
  ]

  return specs.map((spec) => {
    const drawTorso = (g, view) => {
      const isSide = view === 'side'
      const is34 = view === 'front34' || view === 'back34'
      const isBack = view === 'back' || view === 'back34'
      const wScale = isSide ? 0.68 : is34 ? 0.89 : 1.0
      const tw = 48 * wScale
      const uniform = spec.variant === 'a' ? '#42596c' : '#3a4e60'
      const vest = spec.variant === 'a' ? '#2c3944' : '#26323d'
      const accent = spec.variant === 'a' ? '#e5c64b' : '#ea594a'
      const fx = is34 ? 5 : 0

      // 臀部裤头 + 执勤武装腰带
      drawHipPelvis(g, tw, -8, 22, spec.legColor, {
        belt: true, beltColor: '#231f1b', buckleColor: '#d9c04e', isSide, isBack
      })
      // 制服外套
      drawStyledTorso(g, tw, -152, 8, uniform, {
        waistPinch: 0.91, hipFlare: 0.98, shoulderDrop: 9,
        rim: 'rgba(150,255,95,0.22)'
      })
      // 战术背心叠层
      fillRimStroke(g, (c) => {
        c.roundRect(-tw * 0.86, -138, tw * 1.72, 114, 10)
      }, vest, (c) => {
        c.fillStyle = 'rgba(10,14,18,0.24)'
        c.fillRect(-tw, -140, tw * 0.68, 120)
      }, INK, 1.9)

      // 高可视反光胸带
      fillRimStroke(g, (c) => c.rect(-tw * 0.86, -100, tw * 1.72, 11), accent, null, INK, 1.5)
      if (!isBack && !isSide) {
        fillRimStroke(g, (c) => c.rect(fx - 5, -138, 10, 114), accent, null, INK, 1.5)
        // 衬衣硬领 + 领带
        fillRimStroke(g, (c) => {
          c.moveTo(fx - 13, -152); c.lineTo(fx, -134); c.lineTo(fx + 13, -152); c.closePath()
        }, '#cfd8de', null, INK, 1.6)
        // 对讲机 / 执勤胸牌
        drawPocket(g, fx - tw * 0.72, -128, tw * 0.42, 20, '#364652')
        drawPocket(g, fx + tw * 0.3, -128, tw * 0.42, 20, '#364652')
        // 执勤肩章
        for (const s of [-1, 1]) {
          fillRimStroke(g, (c) => c.roundRect(s * tw * 0.64 - 8, -150, 16, 7, 2), accent, null, INK, 1.3)
        }
        // 胸前金属徽章
        fillRimStroke(g, (c) => c.arc(fx + tw * 0.5, -118, 5, 0, Math.PI * 2), '#e8cd56', null, INK, 1.2)
      }
      // 武装带工具包
      if (!isSide) {
        fillRimStroke(g, (c) => c.roundRect(-tw * 0.74, -8, 16, 20, 3), '#2b251f', null, INK, 1.5)
        fillRimStroke(g, (c) => c.roundRect(tw * 0.46, -8, 16, 20, 3), '#2b251f', null, INK, 1.5)
      }
      // 立领保护颈底
      fillRimStroke(g, (c) => c.roundRect(-tw * 0.44, -156, tw * 0.88, 14, 5), uniform, null, INK, 2.0)
    }

    return assembleActor(spec, {
      shadowTex,
      drawTorsoFn: drawTorso,
      customProps: spec.variant === 'b' ? { baton: makePropBatonMesh() } : {}
    })
  })
}
