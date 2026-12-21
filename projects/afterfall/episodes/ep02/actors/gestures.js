import * as THREE from 'three'
import { keys, beat, ramp, taps, answer } from '../performance.js'
import { INK, setupAtlasTex, makeMat, shadeHex } from '../../ep01/actors/core.js'

const V=(x,y,z)=>new THREE.Vector3(x,y,z)
function paper(w,h,draw) {
  const c=document.createElement('canvas')
  c.width=w*3; c.height=h*3
  const g=c.getContext('2d')
  g.scale(3,3); g.lineJoin='round'; g.lineCap='round'
  g.strokeStyle=INK; g.lineWidth=2
  draw(g)
  return setupAtlasTex(c,1,1)
}
function paintArm(color,band,raised=false) {
  return paper(48,112,g=>{
    g.beginPath()
    g.moveTo(6,23);g.bezierCurveTo(6,-2,42,-2,42,23)
    g.lineTo(39,95);g.quadraticCurveTo(24,102,9,95);g.closePath()
    g.fillStyle=color;g.fill();g.stroke()
    g.fillStyle=shadeHex(color,-.19)
    g.beginPath();g.moveTo(7,18);g.lineTo(13,26);g.lineTo(17,96);g.lineTo(10,94);g.fill()
    g.strokeStyle='#15161766';g.lineWidth=1.6
    for(const y of [64,72,84]) {
      g.beginPath();g.moveTo(10,y);g.quadraticCurveTo(18,y+5,33,y-3);g.stroke()
    }
    if(band) {
      g.fillStyle='#faf9ed';g.strokeStyle=INK;g.lineWidth=1.35
      g.beginPath();g.roundRect(7,79,34,15,2);g.fill();g.stroke()
      g.fillStyle='#a52922';g.font='bold 13px monospace';g.textAlign='center'
      g.save();g.translate(24,86.5);if(raised)g.rotate(Math.PI)
      g.fillText('07',0,4.5);g.restore()
      g.beginPath();g.moveTo(35,79);g.lineTo(32,85);g.lineTo(37,88);g.lineTo(34,94);g.stroke()
    }
  })
}
function paintFist(color) {
  return paper(78,78,g=>{
    const draw=(x,y,w,h,r,fill)=>{
      g.fillStyle=fill;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();g.stroke()
    }
    draw(14,20,48,45,16,shadeHex(color,-.17))
    for(let i=3;i>=0;i--) {
      const x=15+i*11,y=13+Math.abs(i-1)*3
      draw(x,y,14,33-i*1.4,6,color)
      g.strokeStyle='#42271d70';g.lineWidth=1.4
      g.beginPath();g.moveTo(x+3,y+13);g.lineTo(x+9,y+12);g.stroke()
      g.strokeStyle=INK;g.lineWidth=2
    }
    g.translate(30,44);g.rotate(-.39)
    draw(-19,-7,35,16,7,color)
    g.strokeStyle='#35211d80';g.lineWidth=1.3
    g.beginPath();g.roundRect(4,-5,9,9,3);g.stroke()
  })
}
function paintOpenHand(color) {
  return paper(78,78,g=>{
    g.fillStyle=color
    g.beginPath()
    g.moveTo(27,73)
    g.quadraticCurveTo(20,60,9,47)
    g.bezierCurveTo(4,38,12,35,22,47)
    for(const [x,y] of [[20,14],[31,7],[42,10],[53,19]]){
      g.lineTo(x,y)
      g.bezierCurveTo(x,y-7,x+10,y-7,x+10,y)
      g.lineTo(x+12,38)
    }
    g.quadraticCurveTo(67,53,57,73)
    g.closePath()
    g.fill();g.stroke()
    g.strokeStyle='#754e42aa';g.lineWidth=1.45
    for(const [x,y] of [[24,25],[35,21],[46,23],[57,30]]){
      g.beginPath();g.moveTo(x,y);g.lineTo(x+4,y+1);g.stroke()
    }
    g.beginPath();g.moveTo(23,47);g.quadraticCurveTo(28,51,28,57);g.stroke()
  })
}
function paintCard() {
  return paper(324,202,g=>{
    g.fillStyle='#72242a';g.lineWidth=5;g.beginPath();g.roundRect(4,4,316,194,15);g.fill();g.stroke()
    g.fillStyle='#ae4141';g.fillRect(14,16,296,5)
    g.font='bold 17px monospace';g.fillStyle='#f4cd9c';g.fillText('B-07     /     ACCESS     007',24,44)
    g.translate(157,112);g.rotate(-.026)
    g.fillStyle='#edd6ac';g.fillRect(-136,-55,277,119)
    g.fillStyle='#8c2721';g.font='bold 19px "KaiTi", serif';g.fillText('如果你忘了自己是谁',-114,-22)
    g.font='bold 24px "KaiTi", serif';g.fillText('别相信防空洞里的',-115,11)
    g.font='bold 29px "KaiTi", serif';g.fillText('任何人',-98,45)
    g.strokeStyle='#a23526';g.lineWidth=2.3;g.beginPath();g.moveTo(-112,54);g.lineTo(-7,46);g.stroke()
  })
}
function mesh(parent,w,h,map) {
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),makeMat(map,0xffffff))
  m.receiveShadow=true; parent.add(m)
  return m
}
function makeGesture(cast,a,side) {
  const color=a.spec.armColor??a.spec.palette?.primary
  const group=new THREE.Group()
  cast.group.add(group)
  const baton=a.id==='guard_b' && side==='R'
  const fore=mesh(group,.16,1,paintArm(color,a.id==='hero'&&side==='R'))
  const upper=mesh(group,.17,1,paintArm(color,false))
  const hand=mesh(group,.132,.132,paintFist(a.id==='infected'?'#91a68d':a.spec.skin))
  const card=a.id==='hero'&&side==='L'?mesh(group,.257,.16,paintCard()):null
  const rod=baton?mesh(group,.078,.62,paper(36,266,g=>{
    g.fillStyle='#252a32';g.beginPath();g.roundRect(7,5,22,254,8);g.fill();g.stroke()
    g.fillStyle='#df5040';g.fillRect(9,7,18,173)
    g.fillStyle='#ff9f77';g.fillRect(11,10,4,165)
    g.fillStyle='#18171b';g.fillRect(2,179,32,9)
    g.fillStyle='#f8dcc4';g.fillRect(9,22,18,5)
  })):null
  const band=a.id==='hero'&&side==='R'?[fore.material.map,paintArm(color,true,true)]:null
  const touch=band?[hand.material.map,paintOpenHand(a.spec.skin)]:null
  return {a,side,group,fore,upper,hand,card,rod,band,touch,original:a.parts['arm'+side]}
}

// 肩、肘、腕在世界空间解算。袖片沿骨段朝向相机，手与道具始终跟随腕点。
function segment(m,a,b,eye) {
  const axis=a.clone().sub(b), d=axis.length()
  axis.normalize()
  m.position.lerpVectors(a,b,.49)
  const normal=eye.clone().sub(m.position).normalize()
  const right=axis.clone().cross(normal).normalize()
  const front=right.clone().cross(axis)
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,axis,front))
  m.scale.y=d*1.49+.022
}
function place(r,camera,point,f,angle=0) {
  r.group.visible=!!point && r.a.mesh.visible
  r.original.visible=!point
  if (!point)return
  const shoulder=r.original.getWorldPosition(new THREE.Vector3())
  if(r.a.id==='hero' && f>=1200 && r.side==='L'){
    shoulder.addScaledVector(camera.position.clone().sub(shoulder).normalize(),.048)
  }
  const dir=point.clone().sub(shoulder)
  const length=dir.length()
  dir.normalize()
  const pole=V(0,-1,0).addScaledVector(camera.position.clone().sub(point).normalize(),.37)
  pole.addScaledVector(dir,-pole.dot(dir)).normalize()
  const bone=.154*r.a.spec.height
  const elbow=shoulder.clone().lerp(point,.52).addScaledVector(pole,Math.sqrt(Math.max(.0003,bone*bone-length*length*.25)))
  const wrist=point.clone().lerp(elbow,Math.min(.29,.035/Math.max(.01,point.distanceTo(elbow))))
  segment(r.upper,shoulder,elbow,camera.position)
  segment(r.fore,elbow,wrist,camera.position)
  if(r.band)r.fore.material.map=r.band[Number(wrist.y>elbow.y)]
  const hand=r.hand
  hand.quaternion.copy(camera.quaternion)
  hand.position.copy(point)
  hand.rotateZ(angle)
  if(r.touch) {
    const touching=f>=1199
    hand.material.map=r.touch[Number(touching)]
    if(touching){
      hand.rotateZ(.82)
      hand.position.addScaledVector(camera.position.clone().sub(point).normalize(),.046)
    }
  }
  if(r.card) {
    r.card.visible=f<33
    r.card.position.copy(point).add(V(.129,.052,-.016))
    r.card.quaternion.copy(camera.quaternion)
    r.card.rotateZ(-.085-.3*ramp(f,19,33))
    r.card.rotateY(-1.52*ramp(f,21,33))
  }
  if(r.rod) {
    const [swing]=keys(f,[[0,-2.96],[595,-2.96],[654,-.12],[662,.14],[676,-1.29],[681,-1.18],[706,-1.31],[774,-1.93],[803,-2.22],[920,-2.22],[963,-2.96]])
    r.rod.quaternion.copy(camera.quaternion)
    r.rod.rotateZ(swing)
    r.rod.position.copy(point).add(V(0,.187,-.013).applyQuaternion(r.rod.quaternion))
  }
}
function setup(cast) {
  const rigs={}
  for(const id of ['hero','guard_b','crowd_3','infected']){
    for(const side of ['L','R']){
      rigs[id+side]=makeGesture(cast,cast.byId[id],side)
    }
  }
  return rigs
}
export function clearHands(cast) {
  if(!cast.gestures)return
  for(const r of Object.values(cast.gestures)) {
    r.group.visible=false
    r.original.visible=true
  }
}
export function positionHands(f,cast,camera,refs) {
  cast.gestures??=setup(cast)
  const rigs=cast.gestures
  const hero=cast.byId.hero.mesh.position, girl=cast.byId.crowd_3.mesh.position
  const guard=cast.byId.guard_b.mesh.position
  const reach=beat(f,answer)
  const [gx,gy,gz]=keys(f,[[0,.09,.69,.04],[88,.1,.69,.04],[104,.06,1.29,.096],[109,.095,1.18,.12],[124,.06,1,.12],
    [214,.06,1,.12],[229,.12,1.09,.11],[361,.12,1.09,.11],[395,.346,1.29,0],[434,.346,1.29,0],[465,.18,.84,.06],[605,.16,.87,.1],[644,.16,1.08,.18],[723,.12,1.03,.16],[900,.09,1,.12],[968,.15,.72,.07]])
  const hand=girl.clone().add(V(gx,gy+beat(f,taps)*.02,gz))
  if(f>=395 && f<=434)hand.x=mixKnock(hand.x,refs.knockPost.x-.046,reach)
  const impact=ramp(f,626,638)
  const jolt=refs.deflection??0
  const tremble=.007*Math.sin(f*.82)*impact
  const fatherKnock=beat(f,taps)
  const [fx,fy]=keys(f,[[0,3.03,1.24],[38,3.03,1.24],[68,3,1.24],[390,3,1.24],[434,3,1.24],[479,3.23,.86],[623,3.22,.87],[638,2.93,1.29],[948,2.93,1.29],[990,3.15,1.04]])
  const press=f<36?Math.max(0,Math.sin(f*.7))*.14:fatherKnock*.074
  const [bx,by,bz]=keys(f,[[0,.19,.74,.13],[604,.19,.74,.13],[654,.12,1.68,.24],[661,.10,1.76,.26],[676,.405,1.44,.34],[682,.38,1.48,.32],[709,.40,1.41,.33],[766,.33,1.26,.28],[914,.33,1.26,.28],[956,.19,.76,.17]])
  const grip=guard.clone().add(V(bx,by,bz))
  const [rx,ry,rz]=keys(f,[[0,.2,.765,.11],[615,.2,.765,.11],[651,.24,1.07,-.2],[676,-.09,1.374,-.35],[709,-.09,1.374,-.35],[760,.11,.96,.11],[914,.17,1.08,.15],[943,.16,1.28,.21],[983,.17,.93,.15],[1096,-.31,1.24,-.09],[1116,-.31,1.24,-.09],[1197,-.18,.84,-.05],[1219,.006,1.095,-.17]])
  const block=hero.clone().add(V(rx,ry,rz))
  block.lerp(grip.clone().add(V(-.051,-.056,.06)),ramp(f,666,676)*(1-ramp(f,688,712)))
  const left=hero.clone().add(V(...keys(f,[[0,-.18,1.13,.27],[14,-.18,1.13,.27],[33,-.14,.85,.13],[46,-.18,.79,.11],[617,-.18,.79,.11],[645,-.022,1.09,-.08],[666,-.45,1.08,.19],[693,-.45,1.08,.19],[742,-.19,.8,.13],[953,-.19,.8,.13],[1080,.15,.77,-.14]])))
  left.lerp(girl.clone().add(V(.08,1.08,.056)),ramp(f,618,634)*(1-ramp(f,661,675)))
  const guardStop=ramp(f,139,165)*(1-ramp(f,309,361))
  const hands={
    heroL:left,heroR:block,
    guard_bR:grip,
    guard_bL:guard.clone().add(V(-.15+.43*guardStop,.77+.38*guardStop,.13+.37*guardStop)),
    crowd_3R:hand,crowd_3L:null,
    infectedL:V(fx-press-jolt+tremble,fy+tremble,-2.85),
    infectedR:V(3.16-.194*impact-jolt,.88+.31*impact-tremble,-3.22)
  }
  // 转到反向侧脸时图集会镜像。按肩膀与手的相对位置分配袖片，双臂不交叉。
  const span=rigs.infectedL.original.getWorldPosition(V()).sub(rigs.infectedR.original.getWorldPosition(V()))
  const screenRight=V(1,0,0).applyQuaternion(camera.quaternion)
  // 侧向同框时，两只手在画面上几乎重合。锁定近侧肩膀，避免指尖颤抖导致两臂交换。
  const lateral=hands.infectedL.clone().sub(hands.infectedR).dot(screenRight)
  const order=f>=804 && f<912 ? -1 : Math.sign(lateral)
  if(span.dot(screenRight)*order<0){
    const left=hands.infectedL
    hands.infectedL=hands.infectedR
    hands.infectedR=left
  }
  for(const [id,r] of Object.entries(rigs)) {
    place(r,camera,hands[id],f,id==='crowd_3R'?-.32-reach*.81:id.startsWith('infected')?.23:0)
  }
}
function mixKnock(a,b,t){return a+(b-a)*t}
