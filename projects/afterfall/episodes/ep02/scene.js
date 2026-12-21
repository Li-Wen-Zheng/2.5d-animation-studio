import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildScene as buildShelter } from '../ep01/scene.js'
import { getDefaultLightActors } from '/shared/studio/lights.js'

// EP02《敲门声》沿用上一集的建筑和道具，每次只修改当前场景实例。
const steel = (color, roughness = .53, metalness = .42) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness })
function put(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
function box(parent, material, x, y, z, w, h, d) {
  return put(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z)
}
function texture(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  let seed = 207
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  paint(canvas.getContext('2d'), rand)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}
function plate(parent, map, x, y, z, w, h, yaw = 0) {
  const material = new THREE.MeshStandardMaterial({ map, roughness: .84, alphaTest: .35 })
  const plane = put(parent, new THREE.PlaneGeometry(w,h), material, x,y,z)
  plane.rotation.y = yaw
  plane.castShadow = false
  return plane
}

function oldPaint() {
  const mat = steel('#ffffff', .65, .38)
  mat.map = texture(128, 1024, (c, rand) => {
    c.fillStyle = '#47535a'
    c.fillRect(0,0,128,1024)
    for (let i=0; i<6000; i++) {
      c.fillStyle = rand() < .5 ? '#b5c9c813' : '#14100d22'
      c.fillRect(rand()*128, rand()*1024, rand()*4, rand()*19)
    }
    for (let i=0; i<300; i++) {
      const x = rand()<.65 ? (rand()<.5 ? 0:128) : rand()*128
      const y = rand()*1024
      for (let k=0;k<11;k++) {
        c.fillStyle = ['#452d24','#8d5334','#c37b43','#303639'][k%4]
        c.fillRect(x+rand()*11-6, y+rand()*19, rand()*4, rand()*5)
      }
    }
    for (const x of [1,125]) {
      c.fillStyle='#b2bec48f'
      c.fillRect(x,0,1.5,1024)
    }
  })
  return mat
}

// 菱形钢丝合并为单个几何体。网面中央向外鼓起，边缘仍固定在框架上。
function weave(panel, dent) {
  const {width:w, height:h} = panel.geometry.parameters
  const wires = []
  const pitch = .15
  for (const slope of [-1, 1]) {
    for (let b=-Math.floor((w+h)/2/pitch)*pitch; b<(w+h)/2; b+=pitch) {
      const l = Math.max(-w/2, -h/2 - slope*b)
      const r = Math.min(w/2, h/2 - slope*b)
      if (r-l<.006) continue
      const count = Math.max(2, Math.ceil((r-l)/.0375))
      const points = []
      for (let j=0; j<=count; j++) {
        const x = l+(r-l)*j/count, y = slope*x+b
        const impact = Math.exp(-10*((x+.22)**2 + (y-.08)**2))
        const edge = Math.min(1, (w/2-Math.abs(x))*5, (h/2-Math.abs(y))*5)
        const z = -.003*slope*Math.cos(2*Math.PI*x/pitch) - dent*impact*edge
        points.push(new THREE.Vector3(x,y,z))
      }
      wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), count, .0034, 5, false))
    }
  }
  panel.geometry.dispose()
  panel.geometry = mergeGeometries(wires)
  for (const geo of wires) geo.dispose()
  panel.material = steel('#98a4a4',.44,.62)
  panel.receiveShadow = true
  panel.castShadow = true
}

function isolation(refs) {
  const door = refs.cageDoor, cage = door.parent
  door.rotation.y = 0
  const paint = oldPaint(), dark = steel('#263035'), zinc = steel('#a8b1b0',.33,.73)
  const grille = door.children.find(m=>m.geometry?.type==='PlaneGeometry')
  refs.grille = grille
  const oldWire = grille.material
  cage.traverse(m=>{
    if (m.material === oldWire) weave(m, m===grille ? .115 : 0)
    if (m.geometry?.type==='BoxGeometry' && m.geometry.parameters.height>2) m.material=paint
  })
  oldWire.map.dispose()
  oldWire.dispose()

  // 固定立柱、门闩和门轴。敲击点在门闩上方，给人物的手留出净空。
  const x=2.9
  for (const z of [-1.2,-3.4,-5.2]) {
    box(cage,dark,x,.036,z,.25,.072,.25)
    for (const a of [-.09,.09]) for (const b of [-.09,.09])
      put(cage,new THREE.CylinderGeometry(.017,.017,.014,6),zinc,x+a,.079,z+b)
    for (const y of [.18,2.34]) box(cage,zinc,x,y,z,.121,.04,.124)
  }
  for (const y of [.085,2.398]) box(door, dark,0,y,-1.08,.055,.067,2.13)
  for (const y of [.36,2.04]) {
    box(door,paint,-.049,y,-.153,.03,.095,.27)
    put(door,new THREE.CylinderGeometry(.034,.034,.19,14),zinc,-.074,y,-.059)
  }
  box(cage, dark, 2.82,.96,-3.35,.06,.19,.43)
  for (const z of [-3.49,-3.31,-3.21]) {
    box(cage, paint,2.755,.98,z,.083,.105,.058)
    for (const y of [.89,1.03])
      put(cage,new THREE.CylinderGeometry(.014,.014,.018,6),zinc,2.784,y,z).rotation.z=Math.PI/2
  }
  put(cage,new THREE.CylinderGeometry(.025,.025,.49,16),zinc,2.736,.98,-3.385).rotation.x=Math.PI/2
  put(cage,new THREE.TorusGeometry(.041,.009,8,24),zinc,2.71,.947,-3.40).rotation.y=Math.PI/2
  box(cage,steel('#b38237'),2.705,.889,-3.4,.049,.083,.114)
  box(cage,dark,2.679,.891,-3.4,.005,.032,.01)
  refs.knockPost = new THREE.Vector3(2.845,1.29,-3.4)
  const scuff = texture(128,330,(c,rand)=>{
    for(let i=0;i<340;i++) {
      c.fillStyle=rand()<.5?'#abb7b6':'#6b797c'
      c.fillRect(25+rand()*65,50+(rand()+rand())*110,2+rand()*10,rand()*4)
    }
  })
  plate(cage,scuff,2.844,1.29,-3.4,.105,.31,-Math.PI/2)
  // 悬挂式工作灯。
  const bulb = new THREE.MeshStandardMaterial({color:'#edffff',emissive:'#c4eeff',emissiveIntensity:3})
  box(cage, dark,3.02,2.88,-3.19,.32,.095,2.26)
  for (const z of [-4.18,-2.20]) box(cage,dark,3.02,4.16,z,.022,2.52,.022)
  for (const dx of [-.063,.063]) box(cage,bulb,3.02+dx,2.816,-3.19,.046,.042,2.11)
  for(let i=0;i<9;i++) box(cage,zinc,3.02,2.788,-4.21+i*.255,.298,.011,.014)
  const sign=texture(800,160,(c,rand)=>{
    c.fillStyle='#572222'; c.fillRect(0,0,800,160)
    c.strokeStyle='#ebc69f'; c.lineWidth=4; c.strokeRect(9,9,782,142)
    c.fillStyle='#f8dfb6'; c.font='bold 75px "Microsoft YaHei", sans-serif'
    c.textAlign='center'; c.fillText('隔 离 区   /   禁 止 入 内',400,105)
    c.fillStyle='#2d1b15aa'
    for(let i=0;i<650;i++) c.fillRect(rand()*800,rand()*160,rand()*6,rand()*3)
  })
  plate(cage,sign,2.842,2.325,-4.31,1.46,.292,-Math.PI/2)
  for (const z of [-4.94,-3.68]) box(cage,dark,2.875,2.4,z,.043,.29,.04)
  refs.alarmButtonMat.emissive.set('#ff3221')
  refs.alarmButtonMat.emissiveIntensity=1.7
}

function registry(scene) {
  const desk = scene.children.find(o=>o.isGroup && o.position.x===-3.85 && o.position.z===-7.2)
  const ink=steel('#25262a'), metal=steel('#899696'), folder=steel('#997449',.96,0)
  const form = texture(512,704,(c,rand)=>{
    c.fillStyle='#dccda9';c.fillRect(0,0,512,704)
    c.fillStyle='#343337'; c.font='bold 32px "Microsoft YaHei"'
    c.fillText('B-07   避难人员登记表',33,85)
    c.font='18px "Microsoft YaHei"'
    c.fillText('编号       姓名          登记时间       备注          经办人',32,132)
    c.strokeStyle='#524f47'
    for(let i=0;i<15;i++) c.strokeRect(26,104+i*37,459,37)
    for(const x of [92,175,293,380]) c.fillRect(x,104,1,555)
    for(let i=0;i<8;i++) {
      const y=166+37*i
      c.fillText(String(i+1).padStart(3,'0'),37,y)
      c.fillText('06 : '+(31+i*2),197,y)
      c.strokeStyle='#253d53';c.lineWidth=2
      for (const start of [106,396]) {
        c.beginPath(); c.moveTo(start,y)
        for(let k=0;k<15;k++) c.lineTo(start+rand()*54,y+rand()*21-15)
        c.stroke()
      }
    }
    c.translate(390,523);c.rotate(-.21);c.strokeStyle=c.fillStyle='#a4382f'
    c.lineWidth=5;c.strokeRect(-65,-33,130,66)
    c.font='bold 36px sans-serif';c.fillText('已登记',-55,13)
  })
  const sheet=(parent,x,y,z,angle)=>{
    const p=plate(parent,form,x,y,z,.228,.315)
    p.rotation.set(-Math.PI/2,angle,0,'YXZ')
    p.material.side=THREE.DoubleSide
    return p
  }
  sheet(desk,.35,1.051,.1,.25)
  box(desk,metal,.31,1.058,-.046,.104,.012,.034).rotation.y=.25
  box(desk,folder,-.075,1.041,.005,.35,.02,.418).rotation.y=-.14
  for(let i=0;i<3;i++) sheet(desk,-.085+i*.018,1.052+i*.002,.043,.09-i*.27)
  for(const [x,z,r] of [[-2.79,-6.13,.3],[-3.29,-6.52,-.7],[1.68,-.57,.58],[.66,-.08,-.29]])
    sheet(scene,x,.006,z,r)
  // 台灯灯罩、拉链和灯泡。保留原有灯座与对讲机。
  const shade=desk.children.find(o=>o.geometry?.type==='ConeGeometry')
  shade.geometry.dispose()
  shade.geometry=new THREE.CylinderGeometry(.055,.17,.168,28,1,true)
  shade.material.side=THREE.DoubleSide
  put(desk,new THREE.CylinderGeometry(.12,.136,.027,24),ink,.75,1.044,-.18)
  put(desk,new THREE.SphereGeometry(.049,16,12),new THREE.MeshBasicMaterial({color:'#ffedbe'}),.75,1.31,-.18)
  put(desk,new THREE.CylinderGeometry(.003,.003,.13,6),metal,.85,1.24,-.14)
  put(desk,new THREE.SphereGeometry(.011,10,8),folder,.85,1.175,-.14)
  for(let i=0;i<6;i++) box(desk,ink,-.61,1.09+i*.02,.014,.15,.009,.01)
  for (const x of [-.46,-.425]) put(desk,new THREE.CylinderGeometry(.015,.015,.024,10),metal,x,1.123,.021).rotation.x=Math.PI/2
  box(desk,new THREE.MeshBasicMaterial({color:'#ea5535'}),-.44,1.18,.014,.035,.012,.008)
  const pen=put(desk,new THREE.CylinderGeometry(.006,.006,.153,8),ink,.55,1.037,.174)
  pen.rotation.set(Math.PI/2,.09,.42)
  const tag=texture(600,140,c=>{
    c.fillStyle='#12262d';c.fillRect(0,0,600,140)
    c.strokeStyle=c.fillStyle='#e4ddc3';c.lineWidth=4;c.strokeRect(8,8,584,124)
    c.font='bold 65px "Microsoft YaHei"';c.fillText('B-07   值 守 登 记',31,92)
  })
  plate(desk,tag,0,.71,.413,1.28,.30)
}

function aftermath(scene,refs) {
  refs.metalPipe.position.set(.62,.04,-1.85)
  refs.metalPipe.rotation.set(Math.PI/2,.35,0)
  // 脚架的一端和护栏上缘同时触地，避免倾倒后穿入地面。
  const rail=refs.barricade
  rail.rotation.set(-Math.PI+Math.atan2(1.05-.06,.34-.035),-.38,0,'YXZ')
  rail.position.set(1.59,0,-1.90)
  rail.position.y = .003-new THREE.Box3().setFromObject(rail).min.y
  const cap=steel('#345465'), metal=steel('#82918a',.32,.52)
  for(const [x,z,a] of [[1.79,-.88,.32],[2.25,-.69,-.46],[.05,-2.42,.82]]) {
    const can=new THREE.Group()
    can.position.set(x,.064,z)
    can.rotation.y=a
    scene.add(can)
    for(const [p,r,h,m] of [[0,.061,.19,cap],[-.094,.064,.012,metal],[.094,.064,.012,metal],[.031,.062,.024,metal]])
      put(can,new THREE.CylinderGeometry(r,r,h,20),m,p,0,0).rotation.z=Math.PI/2
  }
  const stains=texture(1024,1024,(c,rand)=>{
    for(let i=0;i<450;i++){
      c.fillStyle='rgba(29,19,10,'+(.035+rand()*.16)+')'
      c.beginPath();c.ellipse(512+(rand()+rand()-1)*480,512+(rand()+rand()-1)*460,2+rand()**4*36,rand()*8,-.45,0,Math.PI*2);c.fill()
    }
    c.strokeStyle='#171b1c6b'
    for(let i=0;i<16;i++){
      c.lineWidth=rand()*2
      c.beginPath();c.moveTo(232+rand()*36,852+rand()*24);c.lineTo(602+rand()*91,395+rand()*27);c.stroke()
    }
  })
  const mark=plate(scene,stains,1.85,.004,-1.91,3.57,3.24)
  mark.rotation.x=-Math.PI/2
  Object.assign(mark.material,{transparent:true,alphaTest:0,depthWrite:false})
  const cracks=texture(1024,1024,(c,rand)=>{
    function branch(x,y,dir,length,width) {
      for(let i=0;i<length;i++){
        const a=dir+(rand()-.5)*1.85
        const nx=x+Math.cos(a)*13,ny=y+Math.sin(a)*13
        c.lineWidth=width*(1-i/length)+.7
        c.strokeStyle='#181d1c';c.beginPath();c.moveTo(x,y);c.lineTo(nx,ny);c.stroke()
        if(width>1.8 && rand()<.12) branch(x,y,dir+(rand()>.5?1:-1),12,width*.45)
        x=nx;y=ny
      }
    }
    branch(424,0,1.25,74,5)
    branch(585,416,2.5,37,3)
  })
  plate(scene,cracks,5.691,1.77,-3.05,2.7,2.74,-Math.PI/2)
  plate(scene,cracks,-5.69,1.82,-6.13,1.93,2.55,Math.PI/2)
}

function practicalLights(refs) {
  const lights = getDefaultLightActors()
  const change=(id, props)=>Object.assign(lights.find(s=>s.id===id),props)
  change('point_cage',{pos:[4.98,1.55,-3.86],intensity:5.6,distance:4.8,bounceStrength:.18})
  change('point_desk',{pos:[-3.1,1.26,-7.38],intensity:.72,distance:2.2,bounceStrength:.17})
  change('sky_main',{intensity:.39,envIntensity:.24,groundColor:'#3c4146'})
  change('point_door',{color:'#a3dc8b',intensity:31})
  change('spot_hero',{castShadow:false,intensity:27})
  change('spot_ceil_front',{intensity:43})
  lights.push({
    id:'spot_grid', type:'spot', name:'隔离区工作灯', enabled:true, color:'#d0edff',
    pos:[2.64,2.76,-3.18], target:[2.22,0,-2.85], angle:64, penumbra:.81,
    intensity:21, decay:2, distance:6.6, castShadow:true, bounceStrength:.31
  },{
    id:'spot_registry',type:'spot',name:'登记台暖光',enabled:true,color:'#ffd295',
    pos:[-4.15,3.04,-6.72],target:[-3.72,1,-7.17],angle:52,penumbra:.93,
    intensity:6.4,distance:5,decay:2,castShadow:false,bounceStrength:.23
  },{
    id:'point_register_fill',type:'point',name:'登记台反射光',enabled:true,color:'#f6cd90',
    pos:[-4.05,1.79,-5.76],intensity:3.25,distance:4,decay:2,castShadow:false,bounceStrength:.16
  },{
    id:'point_alarm',type:'point',name:'隔离区警示灯',enabled:true,color:'#ff4933',
    pos:[3.72,2.86,-.64],intensity:2.4,distance:3.35,decay:2,castShadow:false,bounceStrength:.1
  })
  for (const {tubeMat} of refs.ceilingLights) {
    tubeMat.emissive.set('#d7f6fa')
    tubeMat.emissiveIntensity=1.65
  }
  refs.radMist.visible=true
  refs.radMist.material.opacity=.68
  refs.outsideFog.visible=true
  refs.outsideFog.material.opacity=.64
  refs.beaconMat.emissive.set('#ff2518')
  refs.beaconMat.emissiveIntensity=2.7
  return lights
}

export function buildScene(scene) {
  const bundle = buildShelter(scene)
  const { refs } = bundle
  isolation(refs)
  registry(scene)
  aftermath(scene,refs)
  bundle.lightSpecs = practicalLights(refs)
  bundle.views = [
    {label:'大厅全景',position:[-.46,2.18,6.95],target:[.23,1.50,-6.7]},
    {label:'隔离铁网',position:[-1.11,1.75,-.32],target:[2.9,1.32,-3.19]},
    {label:'敲击立柱',position:[1.66,1.43,-2.81],target:[2.88,1.185,-3.27]},
    {label:'值守登记台',position:[-2.65,2.03,-5.48],target:[-3.76,1.01,-7.22]},
    {label:'气密门',position:[-.32,1.55,-3.92],target:[.0,2.17,-12.82]}
  ]
  bundle.defaultCamera=bundle.views[0]
  return bundle
}
