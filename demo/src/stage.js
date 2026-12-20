import * as T from 'three'
import {setupLayers} from './layers.js'
import {robot,V} from './actors.js'
import {motion,offsets,pulse,impacts} from './motion.js'
const tau=Math.PI*2
function paint(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 fn(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
function gradient(g,h,colors){
 const grad=g.createLinearGradient(0,0,0,h)
 colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));g.fillStyle=grad
}
function rooftop(scene){
 let seed=267
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 scene.background=paint(1280,720,(g,w,h)=>{
   gradient(g,h,['#64699c','#d4848a','#ffbe82','#ffdb96','#df8292']);g.fillRect(0,0,w,h)
   const glow=g.createRadialGradient(295,233,84,295,233,350)
   glow.addColorStop(0,'#ffeb9799');glow.addColorStop(1,'#ffb37900')
   g.fillStyle=glow;g.fillRect(0,0,w,h)
   g.fillStyle='#fff3bb';g.beginPath();g.arc(295,233,90,0,tau);g.fill()
   for(let i=0;i<48;i++){
     const x=rand()*w,y=rand()*355,l=30+rand()*240
     g.fillStyle=i%2?'#ffc28d4d':'#fff2b92c'
     g.beginPath();g.moveTo(x-l,y);g.lineTo(x,y-rand()*13);g.lineTo(x+l*.64,y);g.fill()
   }
   for(let i=0;i<15;i++){
     const x=730+rand()*365,y=50+rand()*117
     g.strokeStyle='#62466599';g.lineWidth=2;g.beginPath()
     g.moveTo(x-6,y-2);g.lineTo(x,y+1);g.lineTo(x+5,y-3);g.stroke()
   }
 })
 function mesh(geo,mat,x,y,z){
   const m=new T.Mesh(geo,new T.MeshBasicMaterial(mat));m.position.set(x,y,z);scene.add(m);return m
 }
 // 多层环形透明贴图使楼群在镜头平移时产生视差。
 for(let layer=0;layer<3;layer++){
   const r=33-8*layer,h=r*.68
   const map=paint(4096,512,(g,w,h)=>{
     const shade=['#ca7883','#825979','#424064'][layer]
     for(let x=0;x<w;){
       const size=20+rand()*74,top=70+layer*53+rand()*170
       g.fillStyle=shade;g.fillRect(x,top,size,h-top)
       g.fillRect(x+size*.17,top-14,size*.45,17)
       if(rand()>.58){g.fillRect(x+size*.4,top-65,2,62);g.fillStyle='#ffe69d';g.fillRect(x+size*.4-1,top-66,4,4)}
       g.fillStyle='#ffcd902e';g.fillRect(x,top,size*.24,h-top)
       for(let j=top+9;j<h;j+=12)for(let k=x+6;k<x+size-3;k+=9){
         if(rand()>.68){g.fillStyle=rand()>.58?'#ffd499a0':'#ffffff28';g.fillRect(k,j,5,4)}
       }
       x+=size+rand()*14
     }
   })
   map.wrapS=T.RepeatWrapping;map.repeat.x=2
   const city=mesh(new T.CylinderGeometry(r,r,h,128,1,true),{map,side:T.BackSide,transparent:true,depthWrite:false,opacity:.77+layer*.1},0,1-r*.095,0)
   city.rotation.y=layer*1.61;city.renderOrder=layer-6
 }
 const floor=paint(2048,2048,(g,w,h)=>{
   gradient(g,h,['#514768','#695972','#302e4c']);g.fillRect(0,0,w,h)
   g.lineWidth=3;g.strokeStyle='#332e4944'
   for(let j=0;j<=w;j+=128){g.beginPath();g.moveTo(j,0);g.lineTo(j,h);g.moveTo(0,j);g.lineTo(w,j);g.stroke()}
   g.translate(w/2,h/2)
   for(const [r,c,width] of [[542,'#f99562',13],[515,'#ffbe8a',3],[384,'#cab2ae55',4],[162,'#ffba8c99',6],[142,'#ffba8c99',2]]){
     g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.arc(0,0,r,0,tau);g.stroke()
   }
   for(let j=0;j<64;j++){g.rotate(tau/64);g.fillStyle='#fac69795';g.fillRect(-3,484,6,j%4?12:28)}
   for(let s of [-1,1]){g.fillStyle='#ffcdad76';g.fillRect(s*283,-95,7,190);g.fillRect(s*318,-50,5,100)}
   for(let j=0;j<3;j++){g.fillStyle='#ffc9a855';g.beginPath();g.moveTo(-74+j*56,-34);g.lineTo(-34+j*56,-34);g.lineTo(-63+j*56,34);g.lineTo(-103+j*56,34);g.fill()}
 })
 floor.anisotropy=4
 mesh(new T.PlaneGeometry(11,11),{map:floor},0,0,0).rotation.x=-Math.PI/2
 const beam=(x,y,z,w,h,d,color)=>mesh(new T.BoxGeometry(w,h,d),{color},x,y,z)
 for(const s of [-1,1]){
   for(const y of [.14,.45,.78]) {
     beam(0,y,s*4.4,10,.036,.057,0x37324b);beam(s*4.8,y,0,.046,.036,8.8,0x34314b)
   }
   for(let n=-4;n<=4;n++){beam(n,.4,s*4.4,.047,.8,.065,0x36324d);beam(s*4.8,.4,n,.062,.8,.052,0x36324d)}
   beam(s*3.85,1.31,-4.28,.085,2.62,.1,0x322c45)
   beam(s*3.85,2.54,-4.28,.111,.18,.13,0xffbc79)
   const banner=paint(160,480,(g,w,h)=>{
     g.fillStyle=s<0?'#bd483e':'#0e747f';g.fillRect(0,0,w,h)
     g.fillStyle='#ffefd1';g.font='bold 98px sans-serif';g.textAlign='center'
     g.fillText(s<0?'赤':'青',80,139);g.fillText(s<0?'焰':'岚',80,260)
     for(let j=0;j<3;j++)g.fillRect(36,335+25*j,88,9)
   })
   mesh(new T.PlaneGeometry(.46,1.38),{map:banner,side:T.DoubleSide},s*3.56,1.75,-4.28)
 }
 const hemi=new T.HemisphereLight(0xfff1e5,0xaca3f6,1.6)
 const sun=new T.DirectionalLight(0xffe6cb,2.25);sun.position.set(-3,6,4)
 const rim=new T.DirectionalLight(0xffc197,1.1);rim.position.set(0,3,-4)
 scene.add(hemi,sun,rim)
 const shadow=paint(128,128,g=>{
   const grad=g.createRadialGradient(64,64,0,64,64,63)
   grad.addColorStop(0,'#17152af5');grad.addColorStop(.58,'#1c1534b8');grad.addColorStop(1,'#23162e00');g.fillStyle=grad;g.fillRect(0,0,128,128)
 })
 return Array.from({length:6},(_,i)=>{
   const m=mesh(new T.PlaneGeometry(1,1),{map:shadow,transparent:true,depthWrite:false},0,.006+i*.001,0)
   m.rotation.x=-Math.PI/2;return m
 })
}
export function createStage(canvas){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false})
 renderer.setSize(1280,720,false)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,16/9,.04,75)
 const shadows=rooftop(scene),actors=[robot(scene,0),robot(scene,1)]
 const layers=setupLayers(scene,cam,actors)
 const ctx=canvas.getContext('2d',{alpha:false})
 const orbit={yaw:0,pitch:.13,distance:4.52}
 function project(v){
   const p=v.clone().project(cam)
   return [(p.x+1)*640,(1-p.y)*360]
 }
 function boneView(actor){
   const pos=v=>project(actor.point(v))
   function chain(...points){
     ctx.strokeStyle='#101427';ctx.lineWidth=7;ctx.beginPath()
     points.forEach(p=>ctx.lineTo(...pos(p)));ctx.stroke()
     ctx.lineWidth=3;ctx.strokeStyle='#aefce9';ctx.stroke()
     for(const p of points){ctx.fillStyle='#fffbd6';ctx.beginPath();ctx.arc(...pos(p),5,0,tau);ctx.fill()}
   }
   const j=actor.joints
   chain(j.hip,j.top,j.head)
   for(const s of [1,-1]){const q=j[s];chain(j.top,q.shoulder,q.elbow,q.hand);chain(j.hip,q.socket,q.knee,q.ankle)}
 }
 function draw(id,f,clip,view){
   const fight=id==='fight',settings=clip.settings
   const sample=(i,t)=>motion(id,i,t,offsets(clip.keys[i],t))
   const hit=fight?impacts.find(h=>f>=h&&f<h+8):undefined
   const delay=f-hit
   let x=0,y=1.02,yaw=0,pitch=.125,distance=4.52
   if(view.cam==='orbit')({yaw,pitch,distance}=orbit)
   if(view.cam==='a'||view.cam==='b'){
     const i=view.cam==='a'?0:1,pose=sample(i,f)
     x=(i?1:-1)*(.9-pose.root-pose.lean);y=1.54+pose.height;distance=1.96;yaw=i?-.73:.73;pitch=.03
   }
   if(view.cam==='auto'){
     if(fight){
       const push=pulse(f,12,24,39)+pulse(f,56,70,90)
       distance=4.52-.44*push
       yaw=.205*Math.sin(f/119*tau);pitch=.10+.06*Math.cos(f/119*tau)
       x=.18*pulse(f,11,25,38)-.21*pulse(f,61,70,84)
       y+=.025*push
     }else{
       const l=pulse(f,0,31,68),r=pulse(f,60,86,119)
       yaw=.5*(l-r);x=.85*(r-l);distance-=1.96*(l+r);y+=.45*l+.35*r
     }
     if(hit!==undefined){const d=(1-delay/8)**2*settings.shake/100;x+=.057*d*Math.sin(delay*2.1);y+=.036*d*Math.cos(delay*2.22)}
   }
   distance*=100/settings.zoom
   cam.position.set(x+Math.sin(yaw)*Math.cos(pitch)*distance,y+Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance)
   cam.lookAt(x,y,0);cam.updateMatrixWorld()
   let trail=[]
   if(view.fx&&fight&&settings.trails){
     const action=f>=19&&f<31?[0,1,'hand']:f>=47&&f<58?[0,-1,'hand']:f>=64&&f<78?[1,1,'ankle']:null
     if(action){
       const [i,s,j]=action,actor=actors[i]
       for(let d=5;d>=0;d--){
         actor.apply(sample(i,f-d*.65));trail.push(project(actor.point(actor.joints[s][j])))
       }
     }
   }
   actors.forEach((actor,i)=>{
     actor.apply(sample(i,f))
     const {joints,point}=actor
     const points=[joints.hip,joints[1].ankle,joints[-1].ankle]
     points.forEach((p,k)=>{
       const m=shadows[i*3+k],q=point(p)
       m.position.x=q.x;m.position.z=q.z
       m.scale.set(k?.67:1.8,k?.38:.74,1);m.material.opacity=k?Math.max(.04,1.12-q.y):.58
     })
   })
   layers.prepare(id,f)
   renderer.render(scene,cam)
   ctx.drawImage(renderer.domElement,0,0)
   ctx.save();ctx.lineCap='round';ctx.lineJoin='round'
   for(let j=1;j<trail.length;j++){
     ctx.strokeStyle=f<61?'#ffe0a3':'#b5fff9';ctx.globalAlpha=settings.trails/100*.09*j
     ctx.lineWidth=6*j;ctx.beginPath();ctx.moveTo(...trail[j-1]);ctx.lineTo(...trail[j]);ctx.stroke()
   }
   ctx.restore()
   if(view.fx&&hit!==undefined){
     const actor=actors[hit===24?0:1],other=actors[hit===24?1:0]
     const p=actor.point(actor.joints[1][hit===24?'hand':'ankle'])
     const q=other.point(other.joints[1].hand)
     if(p.distanceTo(q)<.52){
       const [cx,cy]=project(p.lerp(q,.5));ctx.save();ctx.translate(cx,cy)
       ctx.globalAlpha=1-delay/8;ctx.fillStyle=hit===24?'#fff8c8':'#cffffa'
       for(let n=0;n<13;n++){
         const length=(n%3===0?142:68)+delay*5,base=delay*16
         ctx.rotate(tau/13);ctx.beginPath();ctx.moveTo(base,-7);ctx.lineTo(length,3);ctx.lineTo(base,7);ctx.fill()
       }
       ctx.restore()
     }
   }
   layers.composite(ctx)
   if(view.rig)actors.forEach(boneView)
 }
 return {draw,orbit}
}
