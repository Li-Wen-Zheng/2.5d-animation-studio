import {DEFAULT_SUBTITLES, DEFAULT_FX_EVENTS} from './shots.js'
import {ramp} from './performance.js'

function subtitle(g,line,f,w,h) {
  const text=line.text, key=line.highlightWord
  const i=key?text.indexOf(key):-1
  const parts=i<0?[text]:[text.slice(0,i),key,text.slice(i+key.length)]
  g.font='600 34px "Microsoft YaHei",sans-serif'
  g.textBaseline='middle'
  g.lineJoin='round'
  g.lineWidth=4
  g.strokeStyle='rgba(6,10,12,.72)'
  g.shadowColor='#060709'
  g.shadowBlur=7
  g.globalAlpha=ramp(f,line.start-1,line.start+2)*(1-ramp(f,line.end-2,line.end+1))
  let x=(w-g.measureText(text).width)*.5
  for(const [n,part] of parts.entries()){
    g.fillStyle=n===1?line.accent:'#f6f3ea'
    g.strokeText(part,x,h-86)
    g.fillText(part,x,h-86)
    x+=g.measureText(part).width
  }
}
export function drawEffects(g,f,w,h,{layers={},fxEvents=DEFAULT_FX_EVENTS,subtitles=DEFAULT_SUBTITLES,freeCam=false}={}) {
  const active=id=>fxEvents.find(e=>e.id===id&&e.enabled!==false&&f>=e.start&&f<=e.end)
  if(freeCam)return
  g.save()
  if(active('black')){
    g.fillStyle='#000'
    g.fillRect(0,0,w,h)
    g.restore()
    return
  }
  if(layers.vignette!==false){
    const shade=g.createRadialGradient(.5*w,.45*h,.18*w,.5*w,.45*h,.61*w)
    shade.addColorStop(0,'rgba(3,8,12,0)')
    shade.addColorStop(1,'rgba(2,5,9,.56)')
    g.fillStyle=shade;g.fillRect(0,0,w,h)
  }
  if(layers.vfx!==false) {
    const hit=active('impact')??active('block')
    if(hit) {
      const age=f-hit.start
      const power=(1-ramp(f,hit.start,hit.end))**2
      g.fillStyle='rgba(215,234,227,'+(.12*power)+')'
      g.fillRect(0,0,w,h)
      if(hit.id==='impact') {
        g.fillStyle='rgba(253,238,211,'+(.67*power)+')'
        for(let k=0;k<34;k++){
          const u=k*2.39996, speed=(k%9+2)*2
          const x=.72*w+Math.cos(u)*(45+age*speed), y=.5*h+Math.sin(u)*(65+age*speed)+age*age*.84
          g.beginPath();g.ellipse(x,y,1+k%3,1.25,u,0,Math.PI*2);g.fill()
        }
      }
    }
  }
  if(layers.letterbox!==false) {
    g.fillStyle='#040506'
    g.fillRect(0,0,w,42);g.fillRect(0,h-42,w,42)
  }
  if(layers.subtitles!==false) {
    const line=subtitles.find(l=>f>=l.start&&f<=l.end)
    if(line)subtitle(g,line,f,w,h)
  }
  g.restore()
}
