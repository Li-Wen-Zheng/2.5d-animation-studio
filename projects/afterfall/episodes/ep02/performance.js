import * as THREE from 'three'
import {voiceFrames} from './assets/voice-frames.js'
export const mix=(a,b,t)=>a+(b-a)*t
export function ramp(f,a,b) {
  const t=THREE.MathUtils.clamp((f-a)/(b-a),0,1)
  return t*t*(3-2*t)
}
export function keys(f,list) {
  let p=list[0]
  for (const n of list.slice(1)) {
    if(f<=n[0]) return p.slice(1).map((v,i)=>mix(v,n[i+1],ramp(f,p[0],n[0])))
    p=n
  }
  return p.slice(1)
}
export const taps=[48,57,78,234,243,264]
export const answer=[404,413]
export function beat(f,hits) {
  return hits.reduce((v,t)=>Math.max(v,ramp(f,t-5,t)*(1-ramp(f,t,t+4))),0)
}

// 音节起点与收口帧。每个音节可有多个口型，按重读与停顿控制下颌。
const phrases={
  crowd_3:[
    [117,138,'MAA'],[276,304,'UO MA A E A'],[309,342,'FA AO E UO MA'],
    [346,381,'EU OU M AO ME'],[530,560,'UO AO EA EA'],[565,599,'A EU UE UO'],
    [822,834,'ME'],[835,863,'AE AO']
  ],
  guard_b:[[145,171,'ME U A'],[174,226,'A EA EA E E OU E U O AE E']],
  infected:[[752,772,'EE ME'],[778,801,'UA EA'],[822,834,'ME'],[835,865,'AE AO']],
  hero:[[973,1009,'UE AO E ME E'],[1021,1092,'UO A ME E MU U EA E E']],
  guard_a:[[1113,1122,'E'],[1131,1144,'UO EA'],[1148,1164,'EU AE E'],[1166,1198,'E EI UO ME A E E']]
}
const strength=[.88,.63,1,.77,.81,.69]
export function mouthAt(id,f) {
  for(const [a,b,pattern] of phrases[id]??[]) {
    if(f<a || f>b) continue
    const syllables=pattern.split(' ')
    const phase=(f-a)/(b-a+1)*syllables.length
    const idx=Math.floor(phase), u=phase-idx, syllable=syllables[idx]
    const letter=syllable[Math.floor(u*syllable.length)]
    const label=letter==='I'?'E':letter
    const emphasis=strength[idx%strength.length]*(id==='infected' ? .81:1)
    const release=1-ramp(f,b-2,b)
    const jaw=(.28+.72*Math.sin(u*Math.PI)**.76)*emphasis*release
    return {label,jaw:label==='M'?0:jaw}
  }
  return {label:'M',jaw:0}
}
const path={
  hero:[[0,.15,-1.65],[51,.15,-1.65],[115,.31,-2.60],[185,.55,-2.77],[338,.92,-2.88],[426,1.20,-2.97],[560,1.22,-2.98],[624,1.62,-3.05],[643,1.82,-3.12],[653,2.01,-3.12],[675,1.95,-3.05],[706,1.95,-3.05],[765,1.42,-3.07],[912,1.38,-3.23],[972,1.28,-3.38],[1103,-1.57,-5.42]],
  crowd_3:[[0,1.01,-3.52],[55,1.01,-3.52],[103,1.84,-3.39],[136,1.98,-3.39],[289,1.98,-3.39],[361,2.04,-3.39],[395,2.36,-3.4],[634,2.36,-3.4],[660,1.46,-2.84],[716,1.46,-2.84],[828,2.075,-3.25],[913,2.075,-3.25],[950,1.77,-3.46]],
  infected:[[0,3.36,-3.03],[444,3.36,-3.03],[502,3.37,-3.07],[623,3.37,-3.07],[630,3.42,-3.08],[638,3.09,-3.07],[643,3.16,-3.07],[665,3.11,-3.07],[712,3.11,-3.07],[760,3.335,-3.08],[802,3.40,-3.08],[931,3.40,-3.08],[980,3.48,-3.06]],
  guard_b:[[0,.66,-5.67],[102,.66,-5.67],[159,1.4,-4.19],[391,1.4,-4.19],[470,1.49,-4.18],[600,1.49,-4.18],[635,1.10,-3.94],[653,1.14,-3.89],[674,1.49,-3.82],[685,1.49,-3.82],[737,1.32,-4.12],[804,.98,-4.12],[910,.98,-4.12],[975,.75,-5.26],[1050,.98,-5.96]],
  guard_a:[[0,-2.54,-6.01]]
}
const angles={
  hero:[[0,0],[30,.1],[63,1.24],[610,1.24],[646,1.38],[675,2.07],[714,2.07],[754,1.26],[918,1.26],[957,-.68],[979,-1.03],[1028,-1.93],[1085,-2.20],[1200,-2.35]],
  crowd_3:[[0,.79],[90,1.26],[143,1.09],[171,-.28],[246,.66],[302,1.05],[430,1.45],[520,1.13],[624,1.13],[658,.78],[780,1.23],[850,1.41]],
  infected:[[0,-1.38],[514,-1.49],[637,-1.21],[762,-1.29],[833,-1.49]],
  guard_b:[[0,.53],[130,.63],[234,.79],[510,.94],[653,.78],[697,.55],[915,.42],[958,-1.14],[993,-1.74]],
  guard_a:[[0,.48],[1057,.48],[1095,.80],[1114,.92],[1160,1.02]]
}
const blinks={hero:[32,89,202,486,713,948,1031,1177],guard_a:[249,627,980,1110,1151],guard_b:[96,169,311,484,689,843,943],crowd_3:[54,156,233,304,371,450,567,641,747,891,972]}
const moods={
  hero:f=>f<50?'dread':f<626?'alert':f<712?'fierce':f<969?'confused':f<1115?'alert':f<1250?'dread':f<1253?'shock1.32':f<1256?'shock1':f<1259?'shock0.76':'shock0.58',
  guard_a:f=>f<1115?'suspicious':'neutral',
  guard_b:f=>f<616?'suspicious':f<741?'panic':'neutral',
  infected:f=>f<441||f>=628&&f<746?'rage':'dread',
  crowd_3:f=>f<100?'panic':f<624?'dread':f<738?'panic':f>=890&&f<905?'sad':'dread'
}
function prepareTear(actor) {
  const head=actor.parts.head
  const drop=new THREE.Mesh(new THREE.SphereGeometry(.0108,10,12),new THREE.MeshBasicMaterial({color:'#bdeafa'}))
  const glint=new THREE.Mesh(new THREE.SphereGeometry(.003,8,6),new THREE.MeshBasicMaterial({color:'#ffffff'}))
  glint.position.set(-.002,.002,.007)
  drop.add(glint)
  head.add(drop)
  return drop
}
// 成片只从当前角色的干声曲线取样。预览动作保留已审阅的台词节奏。
export function spokenMouth(id,f){
  const key=voiceFrames[id]?.[f]
  return key ? {label:key[0],jaw:Number(key.slice(1))/12} : {label:'M',jaw:0}
}
export function perform(f,cast,tear,recorded=false) {
  for(const [id,stops] of Object.entries(path)) {
    const actor=cast.byId[id]
    const [x,z]=keys(f,stops)
    const [nx,nz]=keys(f+1,stops)
    const speed=Math.min(1,Math.hypot(nx-x,nz-z)*24/.89)
    const phase=f*.31+z*2
    const step=Math.sin(phase)*speed
    const mouth=recorded ? spokenMouth(id,f) : mouthAt(id,f)
    const talking=mouth.jaw>.03
    const blink=blinks[id]?.some(t=>f>=t && f<t+3)
    const father=id==='infected', girl=id==='crowd_3', hero=id==='hero'
    const struggle=father ? ramp(f,612,638)*(1-ramp(f,706,776)) : 0
    const hang=father?ramp(f,444,482)*(1-ramp(f,612,635)):0
    const recoiling=girl?ramp(f,624,643)*(1-ramp(f,650,694)):0
    const tension=father ? .022+.081*struggle : girl ? .021 : .013
    const breath=Math.sin(f*.136+x)
    const headRot=tension*Math.sin(f*(father ? .31:.094)) +
      (talking ? .032*Math.sin(f*.37)-mouth.jaw*.055 : 0)+
      (girl ? .11*ramp(f,98,136)-.16*ramp(f,316,378)+recoiling*.19+.09*ramp(f,734,820):0)+
      (hero?-.12*(1-ramp(f,18,49))+.09*ramp(f,966,988)-.15*ramp(f,1110,1125):0)+
      (id==='guard_a'?-.13*(1-ramp(f,1106,1117)):0)+hang*.25
    actor.setPosition(x,0,z)
    actor.setPose({
      expression:blink?'blink':moods[id](f),worldYaw:keys(f,angles[id])[0],mouth,masked:girl && f<107,
      legLRot:step*.34,legRRot:-step*.34,armLRot:-.11-step*.22,armRRot:.11+step*.22,
      tilt:-step*.033+struggle*.126+recoiling*.17+(hero ? .08*beat(f,[676]):0),
      bob:2.1*breath+Math.abs(step)*4+struggle*2*Math.sin(f*1.4),
      headRot,headY:-.035*hang-.005*mouth.jaw+(id==='guard_a'?-.027*(1-ramp(f,1103,1115)):0),
      crouch:hang*.39+struggle*.27+recoiling*.32+(hero ? .22*ramp(f,627,652)*(1-ramp(f,684,720)):0)
    })
    if(girl){
      actor.drop??=prepareTear(actor)
      const t=ramp(f,862,936)
      actor.drop.visible=!!tear
      actor.drop.position.set(-.024-.016*t,.181-.105*t,.008)
      actor.drop.scale.setScalar(.1+1.05*ramp(f,833,865))
      actor.drop.scale.y*=1.46
    }
  }
  for(const a of cast.actors) {
    if(path[a.id])continue
    const [x,y,z]=a.spec.position
    const i=Number(a.id.split('_')[1])
    const k=a.spec.kind==='sitting'?0:ramp(f,37+i,81+i)
    a.setPosition(x-(x<0 ? .27:.09)*k,y,z-.25*k)
    a.setPose({bob:Math.sin(f*.13+i)*1.8,tilt:Math.sin(f*.07+i)*.018,
      armLRot:-.07,armRRot:.1,expression:f>39+i?'panic':'neutral'})
  }
}
