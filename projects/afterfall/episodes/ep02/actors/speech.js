import * as THREE from 'three'
import {
  INK, SS, HEAD_OY, buildHeadAtlas, setupAtlasTex, setAtlasCell, makeMat
} from '../../ep01/actors/core.js'

// 每一行是一种唇形的一档开合。正面、斜前、侧面各绘一格，左右共用。
export const lipShapes = {
  M: { label: '闭唇', width: .93, round: 0 },
  A: { label: '张口', width: 1, round: .12 },
  E: { label: '展唇', width: 1.24, round: 0 },
  O: { label: '圆唇', width: .76, round: .81 },
  U: { label: '收唇', width: .57, round: 1 },
  F: { label: '齿唇', width: .97, round: 0 }
}
const steps = 12
const labels = Object.keys(lipShapes)
const rows = 1 + (labels.length-1)*steps
const width = 48, height = 36
const origins = [[0,24],[8.5,24],[16.6,22]]
const sizes = [1,.84,.57]

function loweredMask(g,x) {
  const side = x === 20
  const center = side ? 7 : x*.6
  const w = side ? 14 : 21
  g.save()
  g.strokeStyle = '#c8d6d9'
  g.lineWidth = 1.7
  g.beginPath()
  g.moveTo(side ? -11 : -32,6)
  g.quadraticCurveTo(center-w-5,26,center-w,39)
  if (!side) {
    g.moveTo(32,6)
    g.quadraticCurveTo(center+w+4,25,center+w,39)
  }
  g.stroke()
  g.translate(center,38)
  g.beginPath()
  g.moveTo(-w,-3)
  g.quadraticCurveTo(0,6,w,-3)
  g.lineTo(w-3,8)
  g.quadraticCurveTo(1,16,-w+3,8)
  g.closePath()
  g.fillStyle='#d7e3e9'
  g.fill()
  g.strokeStyle=INK
  g.lineWidth=1.7
  g.stroke()
  g.strokeStyle='#8ba4ae'
  g.lineWidth=1
  for (const y of [1.5,5]) {
    g.beginPath()
    g.moveTo(-w+4,y)
    g.quadraticCurveTo(0,y+6,w-4,y)
    g.stroke()
  }
  g.restore()
}

// 造型差异保留到无声和发音状态。外唇、口腔、上下牙及舌面分层裁切。
function paint(g, id, label, amount, view) {
  const sick = id==='infected', girl = id==='crowd_3'
  const { width: spread, round } = lipShapes[label]
  const jaw = amount * ({E:.58,F:.25,U:.61}[label] ?? 1)
  const w = (girl ? 10.6 : sick ? 12.8 : 11.7) * spread
  const h = (girl ? 12.6 : 14.1)*jaw
  const skew = (id==='guard_a' ? -1.4 : sick ? 1.4 : girl ? .3 : -.45)
  g.scale(sizes[view],view===2 ? .85 : 1)
  g.lineJoin='round'
  g.lineCap='round'
  g.strokeStyle=INK
  g.lineWidth=view===2 ? 2.4 : 1.95
  g.beginPath()
  if (label==='M') {
    g.moveTo(-w*.9,1.1)
    g.bezierCurveTo(-w*.35,girl ? -1.6 : 0,w*.44,-.7,w*.9,1+skew)
    g.stroke()
    g.strokeStyle='rgba(92,49,40,.46)'
    g.lineWidth=1.2
    g.beginPath(); g.moveTo(-3,4.5); g.lineTo(3,4.2); g.stroke()
    return
  }
  if (round>.5) {
    g.ellipse(0,h*.36,w*(.48+.23*jaw),2.1+h*.56,skew*.04,0,Math.PI*2)
  } else {
    const corner = (girl || sick) ? 3.2*jaw : 0
    g.moveTo(-w,corner-.25)
    g.bezierCurveTo(-w*.55,-1.1-jaw*3,w*.62,-2.3-jaw*1.7,w,corner+skew-.38)
    g.bezierCurveTo(w*.96,h*.78+1.2,w*.48,h+.88,0,h+.86)
    g.bezierCurveTo(-w*.61,h+.94,-w*.98,h*.5+.8,-w,corner-.25)
    g.closePath()
  }
  g.lineWidth *= 1.55
  g.stroke()
  g.fillStyle=sick?'#381e26':'#631d28'
  g.fill()
  g.save()
  g.clip()
  if (jaw>.22) {
    g.fillStyle=sick?'#984c54':'#df6b72'
    g.beginPath()
    g.ellipse(-w*.1,h*.99,w*.76,h*.43,-.1,0,2*Math.PI)
    g.fill()
    g.fillStyle='#ffa5a0'
    g.beginPath(); g.ellipse(-w*.35,h*.72,1.9,.67,-.2,0,Math.PI*2); g.fill()
  }
  if (!round || (round<.5 && jaw>.16)) {
    g.fillStyle=sick?'#d4d8bc':'#fff7e9'
    const bottom=label==='F' ? 1.8 : Math.min(1.7,h*.25-.25)
    g.beginPath()
    g.moveTo(-w,-8);g.lineTo(w,-8);g.lineTo(w,bottom-.85)
    g.quadraticCurveTo(0,bottom+1,-w,bottom-.85)
    g.fill()
    if (sick) {
      g.fillStyle='#514a33'
      for(const x of [-6,-1.5,4.2]) g.fillRect(x,bottom-2.5,.82,3)
    }
    if (jaw>.69 || (label==='E' && jaw>.28)) {
      g.fillStyle=sick?'#bdc4aa':'#efe7d9'
      g.beginPath();g.ellipse(0,h+1.8,w*.84,3.3,0,0,2*Math.PI);g.fill()
    }
  }
  g.restore()
}

function makeLipAtlas(id) {
  const c=document.createElement('canvas')
  c.width=width*3*SS
  c.height=height*rows*SS
  const g=c.getContext('2d')
  for(let row=0;row<rows;row++) {
    const label=row===0?'M':labels[1+Math.floor((row-1)/steps)]
    const amount=row===0?0:((row-1)%steps+1)/steps
    for(let col=0;col<3;col++) {
      g.save()
      g.scale(SS,SS)
      g.translate((col+.5)*width,row*height+12)
      paint(g,id,label,amount,col)
      g.restore()
    }
  }
  return setupAtlasTex(c,3,rows)
}

export function attachSpeech(actor) {
  const {head,headAtlas,P} = actor.parts
  const girl = actor.id==='crowd_3'
  const original = headAtlas.tex
  const spec = {...actor.spec, mask:false, mouthPainter:girl ? loweredMask : ()=>{}}
  const exprList = [...spec.exprList]
  if (girl) exprList.push({expr:'dread'},{expr:'sad'})
  if (actor.id==='infected') exprList.push({expr:'dread',skin:'#91a58f',infected:.78})
  if (actor.id==='hero') {
    for (const pupilScale of [1.32,1,.76,.58]) {
      exprList.push({expr:'shock'+pupilScale,face:'shock',isTired:false,pupilScale})
    }
  }
  const face = buildHeadAtlas(spec,exprList)
  const covered = girl ? buildHeadAtlas(actor.spec,exprList) : null
  Object.assign(headAtlas,face)
  head.material.map=face.tex
  original.dispose()
  const atlas = makeLipAtlas(actor.id)
  const lips = new THREE.Mesh(new THREE.PlaneGeometry(width*P,height*P),makeMat(atlas,head.material.color))
  lips.receiveShadow=true
  head.add(lips)
  let row=0, masked=false, expression=spec.exprList[0].expr
  const sync = () => {
    const col=actor.parts._lastSlot
    lips.visible=col<=2 && !masked
    if (masked) {
      setAtlasCell(covered.tex,col,covered.exprMap[expression]??0,covered.cols,covered.rows)
      return
    }
    if (!lips.visible) return
    const [x,y]=origins[col]
    // 头部网格的颈部枢轴位于原画第 152 行，口型中心下移 6 个绘图单位。
    lips.position.set(x*P,(152-HEAD_OY-y-6)*P,.001)
    setAtlasCell(atlas,col,row,3,rows)
  }
  actor.setMouth = (label='M',amount=0) => {
    const index=labels.indexOf(label)
    row=index<=0 || amount<.06 ? 0 : (index-1)*steps + Math.max(1,Math.min(steps,Math.round(amount*steps)))
    sync()
  }
  actor.setMask = on => {
    masked=girl && on
    head.material.map=masked?covered.tex:face.tex
    sync()
  }
  const setPose=actor.setPose.bind(actor)
  actor.setPose = (pose={}) => {
    if (pose.expression) expression=pose.expression
    setPose(pose)
    if (pose.mouth) actor.setMouth(pose.mouth.label,pose.mouth.jaw)
    if (pose.masked!==undefined) actor.setMask(pose.masked)
    sync()
  }
  const turn=actor.updateTurnaround.bind(actor)
  actor.updateTurnaround = camera => { turn(camera); sync() }
  sync()
}
