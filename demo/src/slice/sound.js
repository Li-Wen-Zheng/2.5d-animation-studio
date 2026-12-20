import {random,tau} from './ink.js'
export const hz=48000
export function soundtrack(){
 const rand=random(7991),out=new Float32Array(hz*12)
 function note(f,d,a,b,v,kind='tone',decay=4){
   let phase=0,last=0,slow=0
   const start=Math.round(f*hz/24)
   for(let j=0;j<d*hz&&j+start<out.length;j++){
    const t=j/hz,u=t/d,env=Math.min(1,j/100,(1-u)*24)*Math.exp(-u*decay)
    const freq=a*Math.pow(b/a,u)
    phase+=tau*freq/hz
    const raw=rand()*2-1
    last+=(raw-last)*Math.min(.95,tau*freq/hz);slow+=(last-slow)*.04
    let wave=Math.sin(phase)
    if(kind==='noise')wave=(last-slow)*2
    if(kind==='air')wave=last*6*Math.sin(Math.PI*u)**2
    if(kind==='pluck')wave=(Math.sin(phase+.13*Math.sin(3*phase))+Math.sin(phase*2)*.36+Math.sin(phase*3)*.2)
    if(kind==='wob')wave=Math.sin(phase+1.4*Math.sin(t*51)+.34*Math.sin(phase*2))
    out[j+start]+=wave*env*v
   }
 }
 function thud(f,v){
   note(f,.32,167,34,.48*v);note(f,.115,2400,300,.39*v,'noise',5)
   note(f+.55,.31,460,55,.35*v,'noise');note(f+.65,.28,94,46,.32*v)
 }
 // 短促的低音型，遇到笑点留空
 for(let j=0;j<36;j++){
   const f=j*6,a=[73.42,73.42,110,87.31,73.42,98,110,65.41][j%8]
   note(f,.24,a,a*.986,j%2?.063:.097,'pluck',3.5)
   if(j>8&&j%2===0)note(f,.19,126,44,.135)
   if(j%4===2)note(f,.14,2100,860,.083,'noise')
   if(j>8)note(f+3,.093,7951,3700,.026,'noise',5)
   if([0,3,5].includes(j%8)){
     for(const n of [2,3,4.75])note(f+.15,.32,a*n,a*n*.997,.026,'pluck',3)
   }
 }
 for(const [f,a] of [[1,660],[4,880],[7,1320],[220,1320],[225,880],[229,660]]){
   note(f,.56,a,a,.101);note(f,.41,a*2.01,a*2,.024)
 }
 note(31,.46,115,703,.132,'wob');note(42,.47,1180,71,.14,'wob')
 for(const f of [57,66,91,116,148,152,177,184,188,197,219,244])
   note(f,.33,300,1650,.22,'air',.48)
 for(const f of [72,122,155,193]){
   thud(f,1.15);note(f,.48,850,77,.145,'wob')
   note(f+2,.32,1388,433,.053,'tone')
 }
 for(const f of [60,78,86,106,136,169,182,206,211,216])thud(f,.38)
 note(72,.7,240,2100,.1,'wob',2)
 note(147,.38,106,558,.127,'wob',1);note(159,.55,490,75,.132,'wob',2)
 note(198,.52,712,172,.108,'wob',1.5)
 note(206,.75,870,180,.11,'noise',3)
 note(238,.32,520,1150,.13,'wob')
 note(245,.46,115,348,.10,'wob',1)
 for(const f of [258,263]){thud(f,.66);note(f,.24,4500,1760,.2,'noise');note(f+1.6,.16,2260,860,.16,'noise')}
 note(269,.52,154,62,.19,'wob',1.8)
 for(const n of [146.83,220,293.66,349.23])note(278,.41,n,n*.91,.092,'pluck',2)
 for(let j=0;j<out.length;j++)out[j]=.89*Math.tanh(out[j]*1.45)
 return out
}
