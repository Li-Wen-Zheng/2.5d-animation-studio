import * as THREE from 'three'
import {ramp} from './performance.js'

const cold=new THREE.Color('#c5e4e9'), tungsten=new THREE.Color('#ffddb1')
const windowAt=(f,a,b,c,d)=>ramp(f,a,b)*(1-ramp(f,c,d))

export function applyAtmosphere(scene,renderer,bundle,enabled) {
  const r=bundle.refs
  r.baseFog??=scene.fog?.clone()
  scene.fog=enabled ? new THREE.FogExp2('#18272c',.041) : r.baseFog
  if(r.faceBounce)r.faceBounce.color.set('#f6e7d1')
}

// 沿用原有光源，不改动工作台编辑的灯光参数。
export function lightFrame(f,{refs:r}){
  const memory=windowAt(f,264,322,433,505)
  const together=windowAt(f,734,823,909,962)
  const desk=windowAt(f,1015,1114,1198,1251)
  const warm=.12+.69*memory+.65*together+.8*desk
  r.faceBounce.color.copy(cold).lerp(tungsten,warm)
  r.faceBounce.intensity*=1+.31*together+.09*desk
  r.beaconMat.emissiveIntensity*=1-.56*windowAt(f,498,564,620,638)-.41*together
  r.radMist.material.opacity*=.83+.11*Math.sin(.017*f)
}

let grain
function grainTile(){
  if(grain)return grain
  grain=document.createElement('canvas')
  grain.width=grain.height=192
  const ctx=grain.getContext('2d'),img=ctx.createImageData(192,192)
  let seed=728
  for(let i=0;i<img.data.length;i+=4){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    img.data[i]=img.data[i+1]=img.data[i+2]=seed>>>24
    img.data[i+3]=255
  }
  ctx.putImageData(img,0,0)
  return grain
}

export function drawAtmosphereOverlay(ctx,w,h,f){
  if(f>=1284)return
  const t=f>=676 && f<679 ? 676 : f
  const warm=windowAt(t,772,831,915,970)+windowAt(t,1030,1100,1197,1257)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0,42,w,h-84)
  ctx.clip()
  const edge=ctx.createLinearGradient(0,0,w,h)
  edge.addColorStop(0,'rgba(74,166,194,.068)')
  edge.addColorStop(.53,'rgba(10,23,32,0)')
  edge.addColorStop(1,'rgba(255,182,108,'+(.023+.054*warm)+')')
  ctx.fillStyle=edge
  ctx.fillRect(0,0,w,h)
  ctx.translate(-(t*67%192),-(t*37%192))
  ctx.globalAlpha=.026
  ctx.globalCompositeOperation='soft-light'
  ctx.fillStyle=ctx.createPattern(grainTile(),'repeat')
  ctx.fillRect(0,0,w+192,h+192)
  ctx.restore()
}
