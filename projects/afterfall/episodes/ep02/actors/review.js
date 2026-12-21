import { lipShapes } from './speech.js'

export const reviewCamera = { position:[.58,1.65,1.52], target:[.97,1.04,-3.34] }
const expressions = {
  confused:'疑惑', alert:'警觉', shock:'惊讶', fierce:'咬紧', dread:'不安',
  neutral:'平静', suspicious:'怀疑', panic:'惊恐', sad:'闭眼', blink:'眨眼',
  'shock1.32':'惊醒', 'shock1':'瞪大', 'shock0.76':'收瞳', 'shock0.58':'惊惧',
  rage:'失控', twitch:'异变', human:'原貌'
}

// 仅供检查静态造型。没有对白时间轴，不写入导演镜头。
export function mountReview({host,setOrbitPose,requestRedraw}, speakers) {
  host.innerHTML = `
    <div class="sec-title">人物与口型 <span class="head-meta">CAST</span></div>
    <div class="preset-grid" id="reviewCast"></div>
    <div class="sec-title" style="margin:9px 0 5px"><span id="reviewName"></span>
      <select class="sel-in" id="reviewEmotion" aria-label="表情" style="width:75px"></select>
    </div>
    <div class="preset-grid-3" id="reviewLips"></div>
    <label style="display:flex;gap:6px;align-items:center;margin-top:6px;font-size:11px">开合
      <input aria-label="开合程度" id="reviewJaw" type="range" min="0" max="12" step="1" style="min-width:0;flex:1;accent-color:#ddd">
      <output id="reviewAmount" style="min-width:32px;text-align:right"></output>
    </label>
    <button class="btn" id="reviewMask" style="width:100%;margin-top:5px"></button>`
  const el=id=>host.querySelector('#'+id)
  const states = speakers.map(actor=>({actor,label:'M',jaw:0,masked:false}))
  const castButtons=[], lipButtons=[]
  let current = states[1]
  const button = (parent,text,action)=>{
    const b=document.createElement('button')
    b.className='btn'
    b.textContent=text
    b.onclick=action
    el(parent).append(b)
    return b
  }
  const update = ()=>{
    const { actor, label, jaw, masked }=current
    actor.setMask(masked)
    actor.setMouth(label,jaw/12)
    el('reviewName').textContent=actor.name
    el('reviewJaw').value=jaw
    el('reviewAmount').textContent=Math.round(jaw/12*100)+'%'
    el('reviewMask').hidden=actor.id!=='crowd_3'
    el('reviewMask').textContent=masked?'拉下口罩':'戴上口罩'
    for (const b of lipButtons) b.classList.toggle('active',b.dataset.lip===label)
    for (const b of castButtons) b.classList.toggle('active',b.textContent===actor.name)
    requestRedraw()
  }
  const select = state=>{
    current=state
    const { actor }=state
    const list = el('reviewEmotion')
    list.replaceChildren()
    for (const key of Object.keys(actor.parts.headAtlas.exprMap)) {
      list.add(new Option(expressions[key]??key,key))
    }
    list.value=actor.reviewPose.expression
    update()
  }
  for (const state of states) {
    const a=state.actor
    castButtons.push(button('reviewCast',a.name,()=>{
      select(state)
      const [x,,z]=a.spec.position, y=a.spec.height*.82
      const yaw = a.id==='infected' ? -.55 : a.id==='crowd_3' ? .27 : a.worldYaw
      setOrbitPose([x+Math.sin(yaw)*1.07,y+.035,z+Math.cos(yaw)*1.07],[x,y,z])
      requestRedraw()
    }))
  }
  button('reviewCast','全员',()=>{
    setOrbitPose(reviewCamera.position,reviewCamera.target)
    requestRedraw()
  })
  for(const [label,info] of Object.entries(lipShapes)) {
    const b=button('reviewLips',info.label,()=>{
      current.masked=false
      current.label=label
      current.jaw=label==='M' ? 0 : current.jaw || 10
      update()
    })
    b.dataset.lip=label
    lipButtons.push(b)
  }
  el('reviewEmotion').onchange=e=>{
    current.actor.reviewPose.expression=e.target.value
    requestRedraw()
  }
  el('reviewMask').onclick=()=>{current.masked=!current.masked; update()}
  el('reviewJaw').oninput=e=>{
    current.masked=false
    current.jaw=Number(e.target.value)
    if (current.label==='M' && current.jaw) current.label='A'
    update()
  }
  select(current)
}
