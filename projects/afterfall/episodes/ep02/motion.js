import * as THREE from 'three'
import { createCameraTrack } from '../../../../shared/studio/camera.js'
import * as shots from './shots.js'
import { perform, ramp, beat, taps } from './performance.js'
import { positionHands, clearHands } from './actors/gestures.js'
export * from './shots.js'
export { installLens } from './lens.js'
export { drawEffects } from './overlays.js'
export const {getDefaultStudioData,setActiveShots,getActiveShots,findShotAtFrame,evaluateDirectorCamera,sampleCameraCurve} =
  createCameraTrack(shots.timeline,shots)

function eventAt(events,id,f){
  return events.find(e=>e.id===id && e.enabled!==false && f>=e.start && f<=e.end)
}
function flexGrid(refs,push) {
  const panel=refs.grille
  if (!panel || refs.deflection===push)return
  const attr=panel.geometry.attributes.position
  if (!refs.wireBase) {
    refs.wireBase=attr.array.slice()
    refs.weights=new Float32Array(attr.count)
    for(let i=0;i<attr.count;i++) {
      const x=attr.getX(i), y=attr.getY(i)
      refs.weights[i]=Math.exp(-6*((x-.75)**2+(y-.03)**2))*Math.min(1,Math.max(0,(1.075-Math.abs(x))*5))
    }
  }
  for(let i=0;i<attr.count;i++)attr.setZ(i,refs.wireBase[i*3+2]-push*refs.weights[i])
  attr.needsUpdate=true
  refs.deflection=push
}
function director(f,camera,ev,events,lens) {
  const s=ev.shot, id=s?.id
  const t=ev.eased, bow=Math.sin(t*Math.PI)
  const position=new THREE.Vector3(...ev.pos)
  if(s?.arc)position.addScaledVector(new THREE.Vector3(...s.arc),bow)
  const target=new THREE.Vector3(...ev.target)
  let roll=(s?.roll??0)*bow
  let fov=ev.fov,focus=position.distanceTo(target)
  const shock=eventAt(events,'impact',f)??eventAt(events,'block',f)
  const effect=shock?(1-ramp(f,shock.start,shock.end)):0
  if(id==='4A')fov+=7*ramp(f,629,640)-5*ramp(f,642,659)
  if(id==='4B')fov-=5*ramp(f,665,676)*(1-ramp(f,681,707))
  if(id==='5B')target.y+=.04*bow
  if(id==='2B')focus=THREE.MathUtils.lerp(.61,1.35,ramp(f,230,251))
  if(id==='3B')focus=THREE.MathUtils.lerp(.86,position.distanceTo(target),ramp(f,444,463))
  if(id==='6B')fov-=4*ramp(f,1240,1277)
  const amp=ev.shakeAmp*(shock?1:0)
  position.x+=amp*Math.sin(f*2.93)
  position.y+=amp*.57*Math.cos(f*1.74)
  roll+=effect*Math.cos(f*1.83)*1.85
  camera.position.copy(position)
  camera.fov=fov
  camera.updateProjectionMatrix()
  camera.lookAt(target)
  camera.rotateZ(THREE.MathUtils.degToRad(roll))
  camera.updateMatrixWorld()
  if(lens) {
    lens.enabled=true
    lens.uniforms.focus.value=focus
    lens.uniforms.radius.value=['1B','4A','5A'].includes(id)?1.8:id==='4D'?4.5:id==='4C'?12:7.3
  }
  return { target:target.toArray() }
}
function lightForActors(sceneBundle,camera,ev) {
  // 低强度反射补光，位置随主光轴偏移，近景保持眼白和眉毛的明暗层次。
  const r=sceneBundle.refs
  if(!r.faceBounce) {
    r.faceBounce=new THREE.PointLight('#f6e7d1',0,2.65,1)
    sceneBundle.floor.parent.add(r.faceBounce)
  }
  const stageLit=sceneBundle.lightManager.getTotalEnergy()>0
  r.faceBounce.visible=stageLit
  const target=new THREE.Vector3(...ev.target)
  const toCamera=camera.position.clone().sub(target).normalize()
  r.faceBounce.position.copy(target).addScaledVector(toCamera,1.05)
  r.faceBounce.position.y+=.45
  r.faceBounce.position.x-=.29
  r.faceBounce.intensity=['1C','2C','3C','3A'].includes(ev.shot?.id) ? .38 : .91
}
export function sampleMotion(frame,cast,camera,{useDirectorCamera=true,sceneBundle,studioShots,lens,stage,options={}}={}) {
  const events=options.fxEvents??shots.DEFAULT_FX_EVENTS
  const block=eventAt(events,'block',frame)
  const f=block && frame<block.start+3 ? block.start : frame
  const ev=evaluateDirectorCamera(f,studioShots??getActiveShots())
  if(lens)lens.enabled=false
  const view=useDirectorCamera ? director(f,camera,ev,events,lens) : null
  cast.poseFrame=f
  perform(f,cast,eventAt(events,'tear',f),stage==='final')
  if(sceneBundle){
    const dt=f-638
    const pressure=dt<0 ? .024*beat(f,taps) : .039*(1-ramp(f,716,761))+.132*Math.cos(dt*.85)*Math.exp(-dt/6)
    flexGrid(sceneBundle.refs,pressure)
    const pulse=.72+.28*Math.cos(f*.12)
    sceneBundle.lightManager?.applyPulseMod({beaconPulse:pulse+(dt>=0?Math.exp(-dt/11)*.82:0)})
    sceneBundle.refs.beaconMat.emissiveIntensity=pulse*3
    sceneBundle.refs.radMist.material.opacity=.61+.14*Math.sin(f*.043)
    lightForActors(sceneBundle,camera,ev)
  }
  return view
}
export function poseHands(frame,cast,camera,bundle) {
  positionHands(cast.poseFrame??frame,cast,camera,bundle.refs)
}
export function resetStage(cast,bundle,lens) {
  if(lens)lens.enabled=false
  if(cast.poseFrame==null)return
  clearHands(cast)
  for(const actor of cast.actors) {
    if(actor.drop)actor.drop.visible=false
    actor.setWorldYaw(actor.reviewYaw??actor.spec.worldYaw)
    actor.setMask?.(false)
    actor.setMouth?.('M',0)
  }
  cast.poseFrame=null
  flexGrid(bundle.refs,0)
  if(bundle.refs.faceBounce)bundle.refs.faceBounce.visible=false
  bundle.refs.beaconMat.emissiveIntensity=2.7
  bundle.refs.radMist.material.opacity=.68
  bundle.lightManager.applyPulseMod()
}
