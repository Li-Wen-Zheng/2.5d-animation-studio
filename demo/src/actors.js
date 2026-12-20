import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mix} from './motion.js'

export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=V(0,1,0),rad=Math.PI/180,ink=0x182037,ivory=0xfff2d6
const ramp=new T.DataTexture(new Uint8Array([52,110,225,255]),4,1,T.RedFormat)
ramp.magFilter=ramp.minFilter=T.NearestFilter;ramp.needsUpdate=true
const materials=new Map()
function toon(color){
 if(!materials.has(color))materials.set(color,new T.MeshToonMaterial({color,gradientMap:ramp}))
 return materials.get(color)
}
function object(parent,geometry,color,at=[0,0,0],line=.012){
 const m=new T.Mesh(geometry,color.isMaterial?color:toon(color))
 m.position.set(...at);parent.add(m)
 if(line){
   const outline=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x13192d,side:T.BackSide}))
   geometry.computeBoundingBox()
   const s=geometry.boundingBox.getSize(V())
   outline.scale.set(1+2*line/s.x,1+2*line/s.y,1+2*line/s.z)
   m.add(outline)
 }
 return m
}
function box(parent,dims,at,color,r=.04,w=.01){
 return object(parent,new RoundedBoxGeometry(...dims,2,r),color,at,w)
}
function sphere(parent,r,at,color,w=.01){
 return object(parent,new T.SphereGeometry(r,18,12),color,at,w)
}
function section(parent,y,length,r1,r2,c,w=.009){
 return object(parent,new T.CylinderGeometry(r1,r2,length,16),c,[0,y,0],w)
}
function bone(parent,name){
 const b=new T.Bone();b.name=name;parent.add(b);return b
}
// 在角色局部坐标里解算两段骨骼，极向量确定肘、膝朝向。
export function solve(start,end,pole,l1,l2,lock=false){
 const axis=end.clone().sub(start),distance=axis.length()
 if(distance<1e-6)axis.set(0,-1,0)
 axis.normalize()
 const d=T.MathUtils.clamp(distance,Math.abs(l1-l2)+.001,l1+l2-.001)
 const x=(l1*l1-l2*l2+d*d)/(2*d)
 const plane=pole.clone().addScaledVector(axis,-axis.dot(pole))
 if(plane.lengthSq()<1e-7)plane.crossVectors(axis,Math.abs(axis.y)<.9?up:V(1))
 const mid=start.clone().addScaledVector(axis,x).addScaledVector(plane.normalize(),Math.sqrt(Math.max(0,l1*l1-x*x)))
 const target=start.clone().addScaledVector(axis,d)
 if(lock&&distance>d){mid.addScaledVector(axis,(distance-d)/2);target.copy(end)}
 return [mid,target]
}
function segment(b,p,q,len){
 const vec=q.clone().sub(p)
 b.position.copy(p)
 b.scale.y=vec.length()/len
 b.quaternion.setFromUnitVectors(up,vec.normalize())
}
function makeFace(head,color){
 const c=document.createElement('canvas');c.width=384;c.height=144
 const g=c.getContext('2d'),map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshBasicMaterial({map})
 const visor=object(head,new T.CylinderGeometry(.303,.303,.185,48,1,true,.22,Math.PI-.44),mat,[0,0,0],0)
 visor.scale.z=.965
 return p=>{
   g.fillStyle='#111c33';g.fillRect(0,0,384,144)
   g.fillStyle='#263450';g.beginPath();g.moveTo(0,0);g.lineTo(384,0);g.lineTo(384,18);g.lineTo(0,42);g.fill()
   g.fillStyle=color;g.shadowColor=color;g.shadowBlur=12
   for(const s of [-1,1]){
     g.save();g.translate(192+s*62+p.look*48,74)
     g.rotate(-s*p.mood*.33);g.scale(1,Math.max(.09,1-p.blink))
     g.beginPath();g.roundRect(-16,-27,32,55,13);g.fill()
     g.restore()
   }
   g.shadowBlur=0;g.fillStyle='#ffffff44';g.fillRect(18,12,75,5)
   map.needsUpdate=true
 }
}
export function robot(scene,i){
 const root=new T.Group();scene.add(root);root.position.x=i?.9:-.9;root.scale.x=i?-1:1
 const color=i?0x15b9b7:0xf55329,detail=i?0x8afae6:0xffc34d,trim=i?0x12657b:0xa3292a
 const pelvis=bone(root,'pelvis'),chest=bone(root,'chest'),head=bone(root,'head')
 box(pelvis,[.33,.225,.44],[0,0,0],ink,.1)
 box(pelvis,[.36,.083,.465],[0,.065,0],trim)
 box(pelvis,[.085,.085,.16],[.172,.065,0],detail,.02)
 section(chest,-.28,.23,.165,.145,ink)
 for(let n=0;n<3;n++)section(chest,-.215-n*.066,.033,.168,.168,0x384254,.004)
 box(chest,[.405,.355,.515],[0,-.092,0],color,.125)
 box(chest,[.115,.21,.365],[.157,-.095,0],ivory,.055)
 box(chest,[.08,.074,.18],[.203,-.085,0],trim,.022,.004)
 section(chest,.112,.14,.145,.169,ink)
 section(chest,.087,.105,.238,.213,detail)
 // 围巾末端跟随胸腔，使用绝对时间采样保证倒放一致
 const tails=[0,1].map(j=>{
   const pivot=bone(chest,'scarf'+j);pivot.position.set(-.14,.10,j?.08:-.06)
   box(pivot,[.43-j*.12,.098,.045],[-.2+j*.055,0,0],j?trim:detail,.02,.006)
   return pivot
 })
 box(head,[.486,.47,.513],[0,0,0],i?ivory:color,.158)
 const band=section(head,0,.212,.297,.297,ink,.003);band.scale.z=.957
 box(head,[.393,.1,.105],[-.025,.207,0],i?color:ivory,.045,.008)
 box(head,[.24,.064,.195],[.115,-.19,0],i?color:ivory,.032,.006)
 for(const s of [-1,1]){
   const ear=bone(head,'receiver');ear.position.set(-.075,.003,s*.254);ear.rotation.x=s*Math.PI/2
   section(ear,0,.079,.122,.122,ink)
   section(ear,.044,.042,.094,.094,color,.006)
   section(ear,.069,.018,.045,.045,detail,.004)
 }
 const aerial=bone(head,'aerial');aerial.position.set(-.158,.16,-.11);aerial.rotation.z=i?.33:.53
 section(aerial,.09,.165,.014,.018,ink,.004);sphere(aerial,.037,[0,.175,0],detail,.006)
 const face=makeFace(head,i?'#7bfff1':'#ffce66')
 const limbs=[1,-1].map(s=>{
   const [u,v,g,t,k,foot]=['upperArm','forearm','hand','thigh','shin','shoe'].map(n=>bone(root,n+s))
   sphere(u,.119,[0,0,0],color)
   section(u,.21,.255,.071,.091,ink);section(u,.115,.145,.105,.117,color)
   sphere(v,.091,[0,0,0],ink)
   section(v,.195,.246,.112,.09,i?ivory:color);section(v,.29,.057,.116,.114,trim)
   section(v,.337,.051,.1,.1,detail,.005)
   const glove=box(g,[.254,.25,.248],[0,0,0],color,.092)
   box(g,[.143,.114,.11],[.036,-.062,-s*.088],trim)
   const palm=box(g,[.18,.1,.2],[.0,0,0],ivory,.041)
   const fingers=Array.from({length:4},(_,n)=>box(g,[.135,.054,.041],[.129,.02,(n-1.5)*.05],ivory,.019,.004))
   section(t,.247,.43,.097,.134,ink)
   section(t,.19,.22,.121,.137,trim)
   section(t,.28,.064,.125,.125,color,.006)
   sphere(k,.109,[0,0,0],ink)
   section(k,.265,.335,.1,.128,i?ivory:color)
   section(k,.15,.085,.13,.136,trim)
   section(k,.423,.1,.09,.093,ink)
   box(foot,[.399,.164,.224],[.074,-.021,0],color,.066)
   box(foot,[.422,.067,.245],[.075,-.088,0],ink,.027,.005)
   box(foot,[.168,.081,.222],[.187,-.02,0],ivory,.035,.006)
   return {u,v,g,t,k,foot,glove,palm,fingers,s}
 })
 const joints={}
 function apply(p){
   const hip=V(p.root,.945+p.height,0),lean=T.MathUtils.clamp(p.lean,-.43,.45)
   const top=hip.clone().add(V(lean,Math.sqrt(.49**2-lean**2),0))
   const angle=Math.asin(lean/.49),twist=Math.asin(T.MathUtils.clamp(p.turn/.245,-.93,.93))
   pelvis.position.copy(hip);pelvis.rotation.y=twist*.45
   chest.position.copy(top);chest.rotation.set(0,twist,-angle,'ZYX')
   head.position.copy(top).add(V(.045+lean*.28,.326-.06*Math.abs(angle),.017))
   head.rotation.set(.06*p.look,-.70+p.look*.6,p.head-angle*.29,'YZX');face(p)
   tails.forEach((t,j)=>t.rotation.z=.35+j*.37+p.sway*(j+1)-p.heel*3.4-p.kick*.6)
   joints.hip=hip;joints.top=top;joints.head=head.position
   for(const {u,v,g,t,k,foot,s,glove,palm,fingers} of limbs){
     const near=s===1
     const shoulder=top.clone().add(V(0,-.025,.267*s).applyQuaternion(chest.quaternion))
     const desired=top.clone().add(V(...(near?p.near:p.far)))
     const [elbow,hand]=solve(shoulder,desired,V(-.4,-1,.69*s),.39,.43)
     segment(u,shoulder,elbow,.39);segment(v,elbow,hand,.43);g.position.copy(hand)
     const spread=near&&p.open>.25
     glove.visible=!spread;palm.visible=spread;fingers.forEach(obj=>obj.visible=spread)
     g.rotation.z=spread?.23:Math.atan2(hand.y-elbow.y,hand.x-elbow.x)
     const socket=hip.clone().add(V(0,-.015,.136*s).applyQuaternion(pelvis.quaternion))
     // 近侧腿抬起、折膝再伸展；支撑脚在换步时先移到重心下。
     const kick=p.kick,extend=Math.max(0,(kick-.55)/.45)
     const lift=near?p.lift:p.heel
     const boot=near?V(p.wide+p.step+.13*kick+.655*extend,.13+lift+1.165*kick**.85,.19-.065*kick):
        V(-p.wide+p.support+lift*.5,.13+lift+p.supportLift,-.19+.175*p.support)
     const [knee,ankle]=solve(socket,boot,V(1,near?kick*.97:0,s*.28),.505,.535,true)
     segment(t,socket,knee,.505);segment(k,knee,ankle,.535)
     foot.position.copy(ankle);foot.rotation.set(0,near?-.09:.16,near?kick*1.32:-p.heel*3.5)
     joints[s]={shoulder,elbow,hand,socket,knee,ankle}
   }
   root.updateMatrixWorld(true)
 }
 return {apply,root,joints,point:v=>v.clone().applyMatrix4(root.matrixWorld)}
}
