import {
  INK, fillRimStroke, drawStyledTorso, drawHipPelvis, drawPocket, assembleActor
} from './core.js'

/** 感染者/丧尸类：初变异灰衣男子 — 破损夹克、渗血/辐射绿污渍、微佝偻肩线 */
export function createInfectedActors(shadowTex) {
  const spec = {
    id: 'infected', name: '初变异感染者', type: 'infected',
    position: [2.08, 0, -3.4], worldYaw: -1.35, height: 1.8, build: 0.96, tint: '#edf5ec',
    skin: '#9bb29f', hair: '#323a38', hairStyle: 'messy',
    isTired: true, beard: true,
    legColor: '#5c4e2e', // 灰褐卡其裤
    shoeColor: '#252622', soleColor: '#5a5f54',
    armColor: '#6f7e72',
    rimColor: 'rgba(145,255,95,0.68)',
    exprList: [
      { expr: 'human', skin: '#dccbb8', infected: 0 },
      { expr: 'twitch', skin: '#a6bba6', infected: 0.5 },
      { expr: 'rage', skin: '#8ba48c', infected: 0.96 }
    ]
  }

  const drawTorso = (g, view) => {
    const isSide = view === 'side'
    const is34 = view === 'front34' || view === 'back34'
    const isBack = view === 'back' || view === 'back34'
    const wScale = isSide ? 0.66 : is34 ? 0.87 : 1.0
    const tw = 44 * wScale
    const fx = is34 ? 5 : 0

    // 臀部裤头 + 松垮皮带
    drawHipPelvis(g, tw, -8, 22, '#5c4e2e', { belt: true, beltColor: '#2a221c', buckleColor: '#8d8366', isSide, isBack })

    // 破损灰绿夹克
    drawStyledTorso(g, tw, -150, 12, '#738578', {
      waistPinch: 0.85, hipFlare: 0.95, shoulderDrop: 16,
      shadowColor: 'rgba(22,34,24,0.25)',
      rim: 'rgba(165,255,90,0.48)'
    })

    // 破损撕裂下摆齿口 & 辐射污渍
    g.save()
    g.fillStyle = 'rgba(62,126,56,0.46)'
    g.beginPath(); g.ellipse(-10 * wScale, -76, 17 * wScale, 28, 0.28, 0, Math.PI * 2); g.fill()
    g.fillStyle = 'rgba(130,255,95,0.28)'
    g.beginPath(); g.ellipse(8 * wScale, -108, 9 * wScale, 16, -0.35, 0, Math.PI * 2); g.fill()
    g.restore()

    if (!isBack && !isSide) {
      // 敞开内衬汗衫（沾污暗色）
      fillRimStroke(g, (c) => {
        c.moveTo(fx - 13, -148); c.lineTo(fx + 13, -148); c.lineTo(fx + 9, 8); c.lineTo(fx - 9, 8); c.closePath()
      }, '#4c564f', null, INK, 1.8)
      // 胸口裂口与幽绿血管
      g.strokeStyle = 'rgba(128,255,92,0.82)'; g.lineWidth = 1.9
      g.beginPath()
      g.moveTo(fx - 4, -146); g.lineTo(fx - 12, -126); g.lineTo(fx - 6, -110)
      g.moveTo(fx + 5, -144); g.lineTo(fx + 14, -120)
      g.stroke()
      drawPocket(g, fx - tw * 0.72, -98, 16, 18, '#65756a')
      drawPocket(g, fx + tw * 0.34, -44, 18, 22, '#65756a')
    }
    // 歪斜旧衣领
    fillRimStroke(g, (c) => c.roundRect(-tw * 0.48, -154, tw * 0.96, 14, 5), '#5f7064', null, INK, 2.0)
  }

  const actor = assembleActor(spec, { shadowTex, drawTorsoFn: drawTorso })
  actor.setPose({ expression: 'rage' }) // characters 阶段预览异变外观；animation 阶段从 human 开始
  return [actor]
}
