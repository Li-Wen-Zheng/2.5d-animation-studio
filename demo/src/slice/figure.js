import {angle,rad,distance,ink,light,rot,add,clamp} from './ink.js'
import {face,tones} from './faces.js'
export function figure(g,s,rig=false){
 const {at,c,l,p,r,e,clip,txt}=g
 const {alien,hip,top,tilt,limbs,handOpen}=s
 const {skin,shadow,cloth,seam,pants,dark,shoe}=tones[+alien]
 function stick(a,b,width,col){
   const d='M'+a+' L'+b;l(d,width+5.6,ink);l(d,width,col)
 }
 function bent(a,b,d,w,col){
   const path='M'+a+' L'+b+' L'+d
   l(path,w+5.8,ink);l(path,w,col)
 }
 function leg(q,n){
   const {socket,knee,ankle,footAngle}=q
   const col=n?pants:dark
   bent(socket,knee,ankle,39,col)
   at(...socket,angle(socket,knee),()=>{
     const len=distance(socket,knee)
     p('M0 -22 H'+(len*.69)+' l6 4 v36 l-8 4 H-2',col,ink,2.7)
     if(!alien){
       r(22,-17,44,31,5,n?'#496278':'#30435c',ink,2)
       l('M27 -17 v31 M36 -16 l4 17 -5 12',1.4)
     }else l('M9 -12 H'+(len*.68),3,'#bd98d5')
   })
   at(...knee,angle(knee,ankle),()=>{
     l('M-6 17 l5 -12 M0 17 l7 -8',1.6)
     const d=distance(knee,ankle)
     r(d-33,-22,22,44,3,n?pants:dark,ink,2.2)
   })
   at(...ankle,footAngle*rad,()=>{
     p('M-20 -16 L16 -13 Q18 -2 39 2 Q54 4 54 18 L50 23 L-22 23 Q-26 9 -20 -16Z',shoe)
     p('M-23 12 Q18 17 54 12 L54 22 Q24 26 -23 22Z',light,ink,2.6)
     p('M27 13 Q30 2 39 2 Q53 4 54 13Z',light,ink,2)
     l('M13 -6 l-6 7 M21 -3 l-6 8 M27 1 l-5 6',2.2,light)
     e(-10,1,6,6,alien?'#cfec98':'#fff1ab',ink,1.8)
   })
 }
 function fist(n){
   const fill=n?skin:shadow
   if(handOpen){
     p('M-17 -13 Q-9 -15 2 -24 Q12 -34 17 -27 Q20 -22 10 -15 L35 -21 Q44 -22 43 -14 L23 -5 L47 -7 Q56 -4 49 4 L23 8 L43 12 Q50 20 39 22 L16 18 Q-3 26 -18 12Z',fill)
     l('M-2 -10 Q10 -7 7 7 M20 -12 L11 -6 M16 13 l-7 1',1.8)
   }else{
     p('M-19 -13 Q-10 -22 7 -21 Q22 -24 24 -17 Q30 -15 27 -8 Q33 -2 28 4 Q30 12 22 14 Q19 24 5 22 Q-8 24 -20 13Z',fill)
     l('M24 -16 Q11 -19 9 -12 L12 -8 Q0 -5 8 2 Q2 7 9 11 Q7 17 13 19 M12 -8 H26 M9 2 L27 3 M10 11 L21 13',1.9)
     p('M-12 3 Q-6 -14 7 -12 Q14 -11 13 -4 L10 4 L-1 8',fill,ink,2.1)
   }
 }
 function arm(q,n){
   const {shoulder:a,elbow:b,hand:d}=q
   const col=n?cloth:seam
   bent(a,b,d,28,n?skin:shadow)
   at(...a,angle(a,b),()=>{
     const len=distance(a,b),end=alien?len*.84:len*.69
     p('M-11 -19 Q-24 -8 -21 8 Q-19 21 5 23 L'+end+' 21 l3 -43 L8 -23 Q-4 -23 -11 -19Z',col)
     r(end-13,-24,16,47,4,alien?'#ecd8b4':'#fce49b',ink,2.3)
     if(n){
       if(alien){l('M-3 -10 H'+(end-14),5,'#e9caeb')}
       else{e(17,0,14,14,'#d64831',ink,2);p('M10 -2 L17 -11 L18 -4 L26 -3 L14 10 L15 2Z',light,null)}
     }
   })
   at(...b,angle(b,d),()=>{
     l('M-2 11 l-3 -6 M3 12 l-1 -4',1.7,ink)
     r(distance(b,d)-36,-16,20,32,4,alien?'#efb463':'#467b81',ink,2.5)
     if(alien)l('M'+(distance(b,d)-25)+' -14 v28',3,'#a44d68')
   })
   at(...d,angle(b,d),()=>fist(n))
 }
 function chest(){
   at(...hip,tilt*rad,()=>{
     p('M-43 6 Q-26 -31 -46 -87 Q-61 -133 -25 -142 L22 -142 Q48 -137 48 -106 Q57 -81 40 -61 L41 -4 Q19 14 -43 6Z',cloth)
     p('M-41 -98 Q-18 -48 -30 -31 L30 -17 L-38 -16 Q-30 -41 -41 -98Z',seam,null)
     p('M-16 -143 L4 -89 L26 -142Z',alien?'#303751':light,ink,2.2)
     p('M-16 -151 L-29 -132 L-16 -109 L-5 -116 L4 -90Z M19 -148 L37 -132 L27 -110 L17 -115 L4 -90Z',seam,ink,2.1)
     l('M4 -89 Q10 -48 6 -17 M-36 -37 l14 7 M38 -51 l-9 7',2)
     if(alien){at(-18,-68,0,()=>txt('07',0,0,19,'#faf0cf'),-1,1);l('M17 -75 l19 -3',3,light)}
     else{r(-31,-85,25,14,2,light,ink,1.7);l('M-28 -78 h17',2);r(14,-83,22,20,2,cloth,ink,2);l('M14 -79 h20',1.8)}
     p('M-42 -14 Q-7 -8 43 -17 L45 10 Q23 30 0 20 Q-24 32 -47 14Z',pants)
     p('M-44 -17 Q2 -11 44 -19 L43 -4 Q6 3 -44 -2Z',dark,ink,2)
     r(-5,-16,22,16,3,'#ecb863',ink,2);l('M1 -10 h10',2)
     if(!alien){r(-45,-19,22,29,3,'#a86042',ink,2.4);l('M-44 -8 h19',2)}
   })
 }
 leg(limbs[0],0);leg(limbs[1],1)
 arm(limbs[0],0)
 stick(top,s.face,39,skin);chest()
 face(g,s)
 arm(limbs[1],1)
 if(rig){
  for(const q of limbs)for(const points of [[top,q.shoulder,q.elbow,q.hand],[hip,q.socket,q.knee,q.ankle],[hip,top,s.face]]){
   l('M'+points.join(' L'),6,ink);l('M'+points.join(' L'),3,'#51ffec')
   for(const joint of points)e(...joint,5,5,light,ink,1.5)
  }
 }
}
