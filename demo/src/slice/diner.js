import {artist,ink,light,random,rad} from './ink.js'
export function diner(){
 const rand=random(1138)
 function layer(fn){
  const canvas=document.createElement('canvas')
  canvas.width=2520;canvas.height=1320
  const c=canvas.getContext('2d');c.translate(620,300)
  fn(artist(c));return canvas
 }
 const space=layer(({c,e,p,r,l,at,clip})=>{
  const bg=c.createLinearGradient(0,-50,0,555);bg.addColorStop(0,'#212457');bg.addColorStop(.6,'#653579');bg.addColorStop(1,'#ed7e86')
  r(-620,-300,2520,1320,0,bg,null)
  for(let i=0;i<580;i++){
   const x=rand()*2000-330,y=rand()*700-40
   e(x,y,rand()*2.2,rand()*1.9,'#ffecdeaa',null)
   if(i%21===0)at(x,y,0,()=>p('M0 -8 L1 -1 L7 0 L1 1 L0 8 L-1 1 L-7 0 L-1 -1Z',light,null))
  }
  at(655,228,-.32,()=>{
    e(0,0,234,38,null,'#fce3bb',20)
    const ring=e(0,0,127,127,'#f49c7f','#ffe3ac',3)
    clip(ring,()=>{
      for(let j=0;j<14;j++){
       const y=j*19-120
       p('M-142 '+y+' Q-35 '+(y+19)+' 153 '+(y-4)+' v'+(4+rand()*16)+' q-180 27 -295 6Z',j%2?'#ffd58c':'#d97478',null)
      }
      e(65,-31,31,13,'#db7470',null);e(65,-32,19,7,'#f6967c',null)
      p('M-7 -130 Q-162 21 -10 132 H-140 V-152Z','#85377948',null)
    })
    l('M-234 0 C-234 56 234 56 234 0',21,'#fce3bb')
    l('M-252 0 C-252 78 252 78 252 0',3,'#ffb89d')
  })
  e(201,184,32,32,'#8edccc','#fff6c6',2);e(191,174,7,8,'#589bb6',null)
  for(let j=0;j<58;j++){
   const x=j*35-365,y=335+rand()*80
   r(x,y,45,205,1,'#453c69',null);l('M'+(x+14)+' '+y+'v-31',3,'#453c69')
   for(let k=0;k<7;k++)r(x+10,y+8+13*k,16,4,1,rand()>.4?'#ec9385':'#8ce5d6',null)
  }
 })
 const room=layer(({c,e,p,r,l,at,clip,txt})=>{
  const metal='#416479',steel='#87becc',cherry='#b43f56',coral='#f0736a'
  r(-620,-300,2520,382,4,'#213449')
  for(let i=-1;i<5;i++){
    const x=i*386+35
    r(x,-12,342,57,23,metal);r(x+14,3,316,25,12,'#c8fff2',ink,3)
    l('M'+(x+36)+' 13h276',7,light)
  }
  r(-620,53,2520,31,0,metal);r(-620,75,2520,16,1,steel)
  r(-620,84,2520,7,0,'#c9fff1',null)
  for(let x=-415;x<1770;x+=415){
    p('M'+x+' 92 l-54 336 h125 l131 -336Z','#87d4f416',null)
  }
  for(const x of [-360,90,1190,1640]){
    r(x-26,94,52,351,2,metal);r(x-9,94,14,351,1,steel)
    for(let y=115;y<445;y+=60)e(x+14,y,4,4,steel,ink,1.5)
  }
  r(-620,416,2520,178,0,metal);r(-620,413,2520,14,2,steel);r(-620,426,2520,8,2,'#92f7e5')
  for(let x=-468;x<1950;x+=454){
   r(x,365,424,159,38,cherry);r(x+4,371,416,125,36,coral,ink,2)
   for(let j=1;j<7;j++)l('M'+(x+60*j)+' 370v117',2,'#873651')
   l('M'+(x+32)+' 381h350',4,'#ffaf8a')
   r(x-7,480,438,49,20,cherry);r(x,481,425,23,11,coral,ink,2)
   r(x+15,530,392,29,3,'#314155')
  }
  for(let x=-470;x<1710;x+=454){
    r(x+206,449,31,108,3,steel);r(x+156,548,132,13,5,metal)
    r(x+67,437,309,22,9,steel);r(x+68,434,307,12,5,'#ffe2ad')
    for(const j of [0,1]){
     at(x+235+25*j,434,0,()=>{
       p('M-10 0 V-29 L-4 -35 V-47 H4 V-35 L10 -29 V0Z',j?'#edb545':'#c34445',ink,2)
       r(-9,-23,18,15,1,'#fff1cd',ink,1.5)
     })
    }
    r(x+106,401,52,33,5,metal);r(x+111,400,40,21,3,light,ink,1.5)
  }
  for(const [x,a] of [[198,-.09],[1076,.1]]){
   at(x,164,a,()=>{
     r(-83,-42,166,84,24,'#2d304c',ink,4);r(-76,-35,152,70,19,null,'#fd7190',4)
     c.shadowBlur=13;c.shadowColor='#ff6087'
     txt('PIZZA',0,7,35,'#ffb6a0','Verdana')
     l('M-51 19 H51',3,'#81fae5')
   })
  }
  for(const x of [374,906]){
    l('M'+x+' 91 v40',4)
    at(x,129,0,()=>{e(0,21,29,9,'#fff29b');p('M-36 19 Q-28 -8 -9 -9 H9 Q30 1 36 19Z','#3a657a');l('M-23 10 H22',3,'#7fd2c6')})
  }
 })
 const floor=layer(({r,p,l})=>{
   r(-620,560,2520,500,0,'#7195a3')
   const ys=[560,588,636,712,828,1020]
   for(let j=0;j<ys.length-1;j++)for(let i=-22;i<=22;i++){
     const x=(d,k)=>640+(d+.5)*(75+(ys[k]-560)*.65)
     p('M'+x(i,j)+' '+ys[j]+' L'+x(i+1,j)+' '+ys[j]+' L'+x(i+1,j+1)+' '+ys[j+1]+' L'+x(i,j+1)+' '+ys[j+1]+'Z',(i+j)%2?'#618193':'#b5ceca','#466176',1.6)
   }
   r(-610,561,2500,13,0,'#2d344958',null)
 })
 return (c,panX,panY,amount,roll)=>{
   c.save();c.translate(640,360);c.rotate(roll);c.scale(amount,amount)
   for(const [layer,depth] of [[space,.38],[room,.81],[floor,1]]){
     c.drawImage(layer,-620-640-(panX-640)*depth,-300-panY)
   }
   c.restore()
 }
}
