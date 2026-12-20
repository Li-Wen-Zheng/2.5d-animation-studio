import {episode} from './slice/info.js'
export const fps=24, end=119
export const scenes={
  slice:episode,
  fight:{name:'天台对练',tracks:[
    [[0,'对峙'],[14,'抢攻'],[32,'闪避'],[54,'反击'],[78,'卸力'],[98,'复位']],
    [[0,'试探'],[14,'直拳'],[32,'收拳'],[47,'摆拳'],[65,'格挡'],[82,'后撤']],
    [[0,'戒备'],[17,'接拳'],[36,'下潜'],[55,'侧踢'],[76,'落地'],[98,'回防']]
  ]},
  acting:{name:'迟疑与致意',tracks:[
    [[0,'对视'],[21,'犹豫'],[48,'邀请'],[73,'回应'],[98,'收势']],
    [[0,'低头'],[21,'挠头'],[46,'摊手'],[74,'等候'],[95,'点头']],
    [[0,'观察'],[29,'侧头'],[53,'放下戒备'],[75,'鞠躬'],[98,'起身']]
  ]}
}
export const params=[
 ['x','前后位置',-30,30,'cm'],['y','重心高度',-20,12,'cm'],['lean','躯干前倾',-25,25,'°'],
 ['turn','转肩',-35,35,'°'],['near','近侧手高度',-65,44,'cm'],['far','远侧手高度',-65,44,'cm'],
 ['reach','近侧手前伸',-48,52,'cm'],['head','抬头',-38,38,'°'],['mood','眼神强度',-100,100,'%']
]
export const globals=[['zoom','画面缩放',75,155,'%',100],['shake','镜头震动',0,160,'%',65],['trails','动作拖尾',0,100,'%',70]]
export const zero=()=>Object.fromEntries(params.map(([k])=>[k,0]))
export const defaults=()=>Object.fromEntries(globals.map(([k,,,,,v])=>[k,v]))
export const blank=()=>({version:1,clips:Object.fromEntries(Object.keys(scenes).map(id=>[id,{keys:[{},{}],settings:defaults()}]))})
export function validate(data){
 const safe=blank()
 if(data?.version!==1)throw Error('工程版本不兼容')
 for(const [name,out] of Object.entries(safe.clips)){
   const input=data.clips[name]
   if(!input&&name==='slice')continue
   function read(set,spec){
     return Object.fromEntries(spec.map(([k,,lo,hi])=>{
       if(!Number.isFinite(set[k])||set[k]<lo||set[k]>hi)throw Error('参数超出范围')
       return [k,set[k]]
     }))
   }
   out.settings=read(input.settings,globals)
   for(let i=0;i<2;i++)for(const [f,key] of Object.entries(input.keys[i])){
     if(!Number.isInteger(+f)||String(+f)!==f||+f<0||+f>(scenes[name].end??end))throw Error('帧号无效')
     out.keys[i][f]=read(key,params)
   }
 }
 return safe
}
export const mix=(a,b,u)=>a+(b-a)*u
const smooth=u=>u*u*(3-2*u)
export function offsets(keys,f,limit=end){
 const base=zero()
 if(keys[f])return {...keys[f]}
 const frames=Object.keys(keys).map(Number)
 const a=Math.max(0,...frames.filter(t=>t<f)),b=Math.min(limit,...frames.filter(t=>t>f))
 const u=smooth((f-a)/(b-a||1))
 for(const k in base)base[k]=mix(keys[a]?.[k]??0,keys[b]?.[k]??0,u)
 return base
}
// 每条曲线单独采样，给视线、重心和手脚不同的时序。
function track(f,keys){
 if(f<=keys[0][0])return keys[0].slice(1)
 for(let i=1;i<keys.length;i++){
  const a=keys[i-1],b=keys[i]
  if(f<=b[0]){
    const u=(f-a[0])/(b[0]-a[0]),w=mix(u,smooth(u),.65)
    return a.slice(1).map((v,j)=>mix(v,b[j+1],w))
  }
 }
 return keys.at(-1).slice(1)
}
export const pulse=(f,a,b,c)=>track(f,[[a,0],[b,1],[c,0]])[0]
export const impacts=[24,70]
export function motion(id,i,frame,edit=zero()){
 const fight=id==='fight',a=i===0
 const f=fight?(frame===25?24:frame===71?70:frame):frame
 const curve=(...keys)=>track(f,keys), beat=(x,y,z)=>pulse(f,x,y,z)
 let root=0,height=0,lean=0,turn=0,head=0,mood=0,step=0,heel=0,kick=0,look=0,open=0
 let near,far
 if(fight&&a){
   // 位移、下沉、胸腔前倾、肩线扭转
   ;[root,height,lean,turn]=curve([0,0,0,.06,-.07],[8,.02,-.03,.09,-.05],[16,-.08,-.12,0,-.15],[20,.07,-.09,.04,-.11],[22,.14,-.05,.1,0],[24,.19,-.035,.16,.15],[26,.2,-.04,.16,.15],[31,.14,-.075,.13,.05],[39,.06,-.02,.06,-.08],[45,0,-.095,.04,.14],[50,.16,-.045,.18,-.14],[54,.22,-.07,.21,-.17],[60,.1,-.09,.1,-.04],[67,.065,-.06,.055,.08],[70,.04,-.065,.05,.09],[74,-.095,-.12,-.12,.03],[83,-.11,-.07,-.035,-.05],[99,-.02,-.03,.06,-.08],[119,0,0,.06,-.07])
   near=curve([0,.3,.12,.22],[16,.11,.02,.29],[21,.26,.08,.25],[23,.68,.105,.18],[24,.94,.10,.14],[26,.94,.10,.14],[32,.34,.13,.22],[44,.44,.1,.16],[51,.21,.11,.23],[62,.3,.12,.2],[68,.34,-.03,.14],[72,.34,-.03,.14],[76,.28,-.05,.17],[91,.24,.08,.24],[119,.3,.12,.22])
   far=curve([0,.47,.09,-.18],[16,.49,.12,-.14],[24,.23,.11,-.15],[34,.42,.05,-.2],[45,.11,-.06,-.32],[49,.52,.29,-.39],[51,.84,.33,-.10],[54,.8,.31,.22],[61,.28,.04,-.18],[68,.32,.15,.03],[73,.27,.12,-.02],[82,.36,.06,-.13],[119,.47,.09,-.18])
   step=curve([0,0],[16,0],[22,.19],[55,.19],[72,.19],[83,-.045],[97,0])[0]
   heel=.12*beat(17,24,34)+.15*beat(45,53,61)
   head=-.2*beat(13,20,28)+.26*beat(70,75,84)
   mood=.76+.2*beat(15,24,31)-1.65*beat(70,74,80)
 }else if(fight){
   ;[root,height,lean,turn]=curve([0,0,0,.065,-.08],[14,.03,-.05,.07,-.05],[22,0,-.03,.04,.065],[24,-.015,-.05,.035,.09],[29,-.115,-.13,-.12,.04],[37,-.04,-.075,.02,-.05],[44,.02,-.055,.07,-.08],[50,.07,-.415,.24,.02],[54,.11,-.42,.26,.08],[59,.15,-.23,.12,.11],[65,.22,.005,-.065,.04],[70,.255,.035,-.22,-.13],[72,.255,.035,-.22,-.13],[77,.19,-.025,-.14,-.1],[84,.105,-.17,.13,-.08],[91,.045,-.055,.1,-.1],[104,0,-.025,.05,-.06],[119,0,0,.065,-.08])
   near=curve([0,.34,.09,.19],[16,.45,.1,.21],[23,.255,.085,.14],[25,.255,.085,.14],[31,.24,.1,.17],[42,.35,.13,.22],[53,.22,.11,.23],[62,.32,.02,.29],[70,-.44,-.28,.26],[78,-.26,-.2,.29],[86,.27,-.1,.27],[99,.37,.12,.22],[119,.34,.09,.19])
   far=curve([0,.44,.11,-.2],[24,.28,.165,-.025],[36,.44,.16,-.2],[54,.28,.09,-.13],[69,.42,.07,-.04],[81,.41,.09,-.17],[119,.44,.11,-.2])
   kick=curve([0,0],[58,0],[65,.52],[67,.66],[70,1],[72,1],[78,.52],[85,0])[0]
   head=.34*beat(24,29,37)-.32*beat(44,50,59)+.11*beat(60,69,79)
   mood=.73-1.5*beat(24,27,34)+.24*beat(51,68,79)
 }else{
   const shy=beat(2,18,47),offer=beat(39,59,95),bow=beat(72,88,106)
   if(a){
     root=-.08*shy+.07*offer;lean=-.05*shy+.1*offer+.08*beat(93,99,108)
     turn=-.09*shy+.11*offer;head=-.41*shy+.13*offer-.33*beat(93,99,108)
     look=-.55*beat(4,12,33);mood=-.9*shy+.3*offer
     near=curve([0,.09,-.68,.27],[14,.055,-.62,.26],[23,.27,-.28,.39],[29,.06,.31,.35],[32,-.035,.34,.31],[35,.045,.32,.34],[38,-.025,.35,.32],[45,.26,-.22,.31],[55,.61,-.105,.22],[63,.74,.005,.19],[81,.68,-.07,.19],[95,.26,-.36,.33],[108,.1,-.66,.28],[119,.09,-.68,.27])
     far=[.12+shy*.25,-.66+shy*.38,-.25];open=beat(43,60,96)
   }else{
     head=.22*beat(16,34,51)-.25*bow;lean=.02+.39*bow;turn=.12*beat(24,44,64)
     height=-.11*bow;look=.46*beat(20,37,54);mood=.8-.95*beat(38,78,116)
     near=curve([0,.29,-.21,-.09],[35,.27,-.17,-.11],[50,.36,-.24,.07],[63,.18,-.61,.32],[75,.27,-.21,.15],[88,.24,-.14,.01],[98,.26,-.24,.13],[110,.16,-.61,.28],[119,.29,-.21,-.09])
     far=curve([0,.275,-.13,.13],[42,.285,-.15,.14],[63,.06,-.68,-.29],[88,-.18,-.57,-.32],[106,.07,-.6,-.25],[119,.275,-.13,.13])
     open=bow
   }
 }
 root+=edit.x/100;height+=edit.y/100;lean+=.48*Math.sin(edit.lean*Math.PI/180)
 turn+=.21*Math.sin(edit.turn*Math.PI/180);head+=edit.head*Math.PI/180
 near[0]+=edit.reach/100;near[1]+=edit.near/100;far[1]+=edit.far/100
 const breath=.014*Math.sin(f*Math.PI/20+i*2)
 return {root,height:height+breath,lean,turn,head,mood:mood+edit.mood/100,near,far,heel,step,kick,look,open,
   blink:beat(7+12*i,9+12*i,11+12*i)+beat(86+8*i,88+8*i,90+8*i),
   lift:a&&fight?.09*beat(16,19,22)+.09*beat(73,78,83):0,
   support:!a&&fight?curve([0,0],[51,0],[58,.4],[79,.4],[89,0])[0]:0,
   supportLift:!a&&fight?.10*(beat(51,54,58)+beat(79,84,89)):0,
   sway:Math.sin(f*Math.PI/20+i)*.08,wide:fight?.32:.19}
}
