import {rad,ink,light,clamp} from './ink.js'
export const tones=[
 {skin:'#f5b186',shadow:'#d98764',hair:'#aa362e',cloth:'#ffb12f',seam:'#d8702d',pants:'#355369',dark:'#21324c',shoe:'#e94f36'},
 {skin:'#91dfb6',shadow:'#53b598',hair:'#244766',cloth:'#9776d5',seam:'#6959a1',pants:'#504564',dark:'#362f51',shoe:'#69cfd1'}
]
export function face(g,s){
 const {p,e,r,l,at,c,clip}=g
 const {alien,f,mood,blink,look,open,head,lag}=s
 const {skin,shadow,hair}=tones[+alien],red='#db5037'
 function eye(x,y,sz,side,third=false){
   const squint=clamp(mood,0,1),surprise=clamp(-mood)
   const h=sz*(1+surprise*.09),w=sz
   at(x,y,0,()=>{
     const outline=e(0,0,w,h,'#fffdf1',ink,2.35)
     clip(outline,()=>{
       const dx=look[0]*sz*.49+(third?Math.sin(f*.18)*4:0),dy=look[1]*sz*.54
       at(dx,dy,.1*Math.sin(f),()=>{
         e(0,0,3.35,3.2,ink,null)
         l('M-3 -1 L-4.7 -3 M1 -2 L2 -4 M2 2 L4 3 M-2 1 L-3 4 M2 0 L5 -1',1.55)
       },1-surprise*.24)
       const lid=-h+2+sz*(.67*squint+.12)+blink*2*h
       const dyL=-side*sz*.41*squint
       p('M-36 -64 H36 L36 '+(lid+dyL)+' Q0 '+(lid+2)+' -36 '+(lid-dyL)+'Z',skin,ink,2.2)
       if(squint>.2)p('M-36 35 L-36 '+(h-3*squint)+' Q0 '+(h-9*squint)+' 36 '+(h-5*squint)+' V35Z',skin,ink,1.9)
     })
     if(blink>.75)l('M'+(-w*.8)+' -4 Q0 7 '+(w*.8)+' -3',2.7)
     if(!third){
       at(0,-sz-3+8*squint-7*surprise,-side*(squint*.38-surprise*.3),()=>{
        l('M-19 3 Q-1 -5 17 0',alien?4:5,alien?'#263441':'#56252b')
       })
     }
   })
 }
 function mouth(x,y){
   at(x,y,-.03,()=>{
     if(open<-.4){
       p('M-25 3 Q-4 -11 22 -3 Q27 0 22 8 Q0 4 -20 12 Q-26 13 -25 3Z',light,ink,2.3)
       l('M-22 6 Q-5 0 23 2 M-13 3 l0 6 M-4 2 v-6 M6 1 v6 M15 1 v-5',1.4)
     }else if(open<.04){
       l(mood<-.25?'M-21 1 Q-8 -4 17 0 M-22 0 l-2 4':'M-24 4 Q-12 -5 19 -1 M-23 1 L-26 6',2.5)
     }else{
       const h=5+29*open,w=15+10*open
       at(0,0,0,()=>{
        const m=p('M-25 3 C-20 -15 12 -11 21 -6 Q29 0 19 14 Q13 24 -3 19 Q-29 16 -25 3Z','#55223a',ink,2.65)
        clip(m,()=>{
          p('M-27 20 Q-19 4 -2 10 Q9 5 20 22Z','#ed7976',ink,1.6)
          p('M-28 -14 H26 V-2 Q21 2 17 -2 Q12 2 8 -1 Q0 3 -3 0 Q-12 4 -16 2 L-25 6Z',light,ink,1.7)
          l('M-16 2 l-1 -4 M-4 0 v-5 M8 -1 v-3 M17 -2 v-2',1.2)
        })
       },w/25,h/30)
     }
     l('M-9 15 q6 3 11 1',1.35,shadow)
   })
 }
 at(...s.face,head*rad,()=>{
   if(!alien){
     at(-53,-49,lag*rad,()=>{
       p('M7 2 Q-39 -45 -66 -12 Q-77 1 -73 28 Q-66 55 -97 62 Q-82 74 -60 63 Q-54 87 -75 92 Q-44 102 -25 74 Q-15 54 -24 33 Q-31 14 3 20Z',hair)
       p('M-63 -7 Q-44 -29 -21 -12 Q-47 -18 -57 12Z','#ed6a3c',null)
       l('M-53 42 Q-41 72 -63 82 M-43 9 Q-24 2 -12 14',1.9,'#672935')
       p('M-15 -8 L-2 -13 L9 15 L-7 23Z','#65d3bc')
     })
     p('M-59 15 Q-70 -28 -39 -54 Q6 -87 44 -52 Q63 -39 59 1 Q69 23 56 42 Q51 71 25 75 Q3 81 -17 62 L-40 49 L-52 25Z',skin)
     p('M-39 22 Q-32 47 1 60 Q28 72 48 58 Q29 88 -7 67 L-39 49Z',shadow,null)
     p('M-48 26 Q-75 18 -75 -15 Q-81 -49 -50 -60 Q-47 -92 5 -83 L-1 -93 Q25 -89 35 -76 Q55 -80 69 -57 L61 -58 Q75 -32 46 -31 Q23 -29 9 -50 Q2 -33 -24 -26 Q-17 -22 -13 -23 Q-21 -9 -34 -7 L-33 19Z',hair)
     p('M-52 -51 Q-36 -78 -4 -72 Q-24 -68 -32 -55 L-29 -63Z M20 -70 Q46 -70 56 -50 L44 -56Z','#ec653d',null)
     l('M-32 -34 Q-9 -40 -5 -57 M17 -53 Q31 -36 48 -38 M-64 -23 Q-60 -39 -49 -41',2,'#662633')
     p('M-39 10 Q-61 -11 -66 14 Q-67 36 -43 33',skin)
     l('M-56 19 Q-56 7 -46 17 L-51 24',2)
     e(-51,32,5,6,'#ffda5d',ink,2)
     eye(42,-9,24,1);eye(-1,-6,27,-1)
     l('M-24 -17 l-8 -4 M-22 -22 l-6 -7 M61 -19 l6 -6',2.2)
     p('M23 5 Q31 15 45 17 Q49 22 32 23',skin,ink,2.1)
     l('M-21 21 Q-12 28 -2 24 M46 19 Q51 21 56 17',1.4,'#a65a49')
     for(const [x,y] of [[-13,31],[-6,28],[-2,35],[51,27],[56,24]])e(x,y,1.3,1.2,'#934535',null)
     mouth(23,41)
   }else{
     at(-35,-58,lag*rad*.8,()=>{
       l('M0 16 Q-3 -25 -31 -32',11);l('M0 16 Q-3 -25 -31 -32',6,skin)
       e(-32,-34,10,10,'#f99c77',ink,2.4);e(-35,-37,3,3,light,null)
     })
     p('M-48 28 Q-73 4 -63 -39 Q-58 -77 -13 -79 Q10 -81 34 -67 Q65 -49 64 -12 Q68 9 51 29 L52 54 Q47 82 14 82 Q-15 82 -26 49Z',skin)
     p('M-54 -26 Q-63 18 -14 39 Q-5 83 36 73 Q7 96 -16 63 L-34 39Z',shadow,null)
     p('M-42 9 Q-68 -8 -92 -1 L-77 13 L-87 18 Q-65 46 -38 28',skin)
     p('M-50 19 Q-69 5 -77 8 Q-63 14 -67 23Z',shadow,ink,1.6)
     e(-65,33,5,6,'#feae45',ink,1.8)
     for(const [x,y,u] of [[-46,-30,6],[-34,-48,4],[-37,-20,3],[45,-36,3],[-27,31,4]])e(x,y,u,u*.75,'#48ad8b',null)
     l('M-10 -67 Q0 -72 12 -66 M-20 -60 Q-26 -56 -26 -49',1.6)
     eye(11,-44,18,-1,true)
     eye(43,-3,25,1);eye(-5,0,29,-1)
     l('M-28 25 q11 10 26 8 M38 26 q9 2 16 -5 M16 24 l-3 4 M24 25 l2 3',1.9)
     mouth(17,45)
     l('M-7 63 Q4 70 18 68 M3 74 l2 -3 M17 76 l1 -3 M27 71 l2 -2',1.45,'#32695f')
   }
 },s.squash,1/s.squash)
}
