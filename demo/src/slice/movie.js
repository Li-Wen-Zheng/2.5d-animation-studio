import {artist,random,rad,ink,light,mix,tau,clamp,sample,angle} from './ink.js'
import {pose} from './acting.js'
import {figure} from './figure.js'
import {diner} from './diner.js'

function pizza(g){
 const {p,e,l}=g
 p('M-76 9 L37 -42 Q68 -35 72 -7 L-68 26 Q-77 24 -76 9Z','#ce6b32')
 p('M-76 9 L39 -44 Q63 -37 70 -14 L-7 9 Q-8 36 -13 36 Q-19 37 -18 13 L-37 16 Q-37 26 -42 27 Q-47 27 -47 18 L-73 17Z','#ffda58',ink,2.3)
 p('M30 -41 Q34 -57 51 -48 Q77 -35 76 -12 Q69 -1 61 -13 Q56 -26 30 -31Z','#e49041')
 l('M41 -45 Q55 -45 66 -27',3,'#ffcb72')
 for(const [x,y] of [[-37,6],[8,-1],[24,-23],[44,-14]]){e(x,y,12,6.5,'#db4234',ink,1.7);e(x-4,y-2,2,1,'#ffa785',null)}
 l('M-10 -9 l8 1 M21 -12 l7 1 M30 -5 l7 -3',3,'#64833c')
}
function saucer(g,f){
 const {c,at,p,e,l,r}=g
 const [x,y,size]=sample(f,[[0,640,372,1],[42,640,372,1],[55,640,360,1],[65,640,405,1],[71,640,361,1],[76,639,114,.89],[81,638,-94,.78],[207,720,-120,.8],[220,774,34,.93],[230,788,399,1],[235,789,355,1],[240,789,390,1],[254,789,356,1],[258,789,382,1.16],[262,789,405,.96],[270,789,379,1],[287,789,381,1]])
 if(y< -85)return
 const bob=Math.sin(f*.29)*6
 const [height]=sample(f,[[0,0],[69,0],[76,40],[82,70],[222,62],[231,130],[241,47],[248,79],[252,125],[255,91],[258,-4]])
 const [jaw]=sample(f,[[0,0],[240,0],[245,12],[252,93],[255,104],[258,0],[262,21],[264,0]])
 const awake=f>236
 at(x,y+bob,Math.sin(f*.16)*.045,()=>{
   e(0,31,37,11,'#49bcb9')
   c.save();c.shadowColor='#87fcef';c.shadowBlur=23;e(0,35,29,6,'#9bfff2',null);c.restore()
   e(0,11,82,24,'#4877a0');e(0,2,100,21,'#8fc9d5')
   e(0,-2,87,15,'#395474',ink,2)
   for(const j of [-66,-44,-22,0,22,44,66])e(j,24-j*j*.0018,4,3,'#fff489',ink,1.4)
   if(jaw>1){
     e(0,-jaw*.49,83,jaw*.64,'#4c203e')
     e(0,-3,45,11,'#ee6c81')
     for(let i=-3;i<=3;i++){
       const y=9-i*i*.7
       at(i*20,y,0,()=>p('M-10 0 L1 -19 L10 0Z',light,ink,2))
       at(i*20,-jaw-y,0,()=>p('M-10 0 L1 17 L10 0Z',light,ink,2))
     }
     e(0,-jaw-10,89,12,'#78b1bd')
   }
   if(f<258)at(0,-18-height,clamp((f-244)/13)*3.6,()=>pizza(g),f>254?clamp((259-f)/5):1)
   if(awake){
    for(const s of [-1,1]){
     const y=-jaw-22*clamp((f-236)/7)
     l('M'+s*73+' '+(-jaw-5)+' l'+s*5+' -16',8);l('M'+s*73+' '+(-jaw-5)+' l'+s*5+' -16',4,'#4ddcc2')
     e(s*78,y,13,14,light,ink,2.4);e(s*74,y-4,3.2,4.2,ink,null)
    }
   }
   if(f>=258&&f<276){
    for(let j=0;j<14;j++){
     const t=f-258
     at((j%2?1:-1)*(20+t*(3+j%6)),-t*(6+j%8)+t*t*.74,t*.28+j,()=>e(0,0,5,2,'#ffc64a',ink,1.5))
    }
   }
 },size)
}
const hits=[[72,640,247],[122,681,265],[155,520,210],[193,880,298]]
function impact(g,f,settings){
 const {p,at,e,l,c}=g
 for(const [h,x,y] of hits){
   const t=f-h
   if(t<0||t>10)continue
   const rand=random(h)
   at(x,y,0,()=>{
     c.globalAlpha=clamp(1-t/11)
     for(let i=0;i<19;i++){
      at(0,0,tau*i/19+rand()*.15,()=>{
       const offset=t*(8+rand()*8),end=offset+25+rand()*95
       p('M'+offset+' -5 L'+end+' 0 L'+offset+' 6Z',i%3?'#ffea8c':'#fffce6',null)
       if(i%2&&t>1)e(end+9,3,6,3,light,ink,1.3)
      })
     }
     if(t<=2){
       let d=''
       for(let i=0;i<24;i++){const a=tau*i/24,r=i%2?21:40+rand()*37;d+=(i?'L':'M')+Math.cos(a)*r+' '+Math.sin(a)*r}
       p(d+'Z',light,ink,2.2)
     }
   })
 }
}
function trails(g,f,settings){
 const {p,e,l,at,c}=g
 const cuts=[[64,75,333,317,614,250,1],[64,75,940,316,668,250,-1],[92,104,820,228,501,210,-1],[116,126,551,425,671,215,1],[149,160,876,267,491,198,-1],[184,197,470,425,855,302,1],[198,207,920,302,1113,352,1]]
 for(const [from,to,x,y,a,b,sign] of cuts){
   if(f<from||f>to)continue
   const v=(f-from)/(to-from)
   c.save()
   c.globalAlpha=Math.sin(v*Math.PI)*settings.trails/100
   for(let i=0;i<5;i++){
    const dx=i*11*sign,dy=(i-2)*12,tx=mix(x,a,clamp(v*1.6)),ty=mix(y,b,clamp(v*1.6))
    p('M'+(x+dx)+' '+(y+dy)+' Q'+(x+tx)/2+' '+((y+ty)/2+dy-17)+' '+tx+' '+(ty+dy)+' Q'+(x+tx)/2+' '+((y+ty)/2+dy-5)+' '+(x+dx)+' '+(y+dy)+'Z',i%2?'#fdf7c7':'#fff',null)
   }
   c.restore()
 }
 for(const [t0,x,dir] of [[62,289,-1],[63,990,1],[132,855,1],[169,226,-1],[183,351,-1],[206,1060,1],[207,535,-1]]){
   const t=f-t0
   if(t<0||t>12)continue
   at(x,615,0,()=>{
     c.globalAlpha=(1-t/13)*.8
     for(let i=0;i<6;i++)e(dir*t*(4+i),-Math.sin((t+i)/6)*t*3-1,5+t,5+t*.71,'#eee5c9','#785662',1.4)
   })
 }
}
function push(g,f){
 const {l,p,at,c}=g
 const n=hits.find(([h])=>f>=h-4&&f<=h+3)
 if(!n)return
 const rand=random(920+Math.floor(f/2))
 at(640,360,0,()=>{
  for(let i=0;i<78;i++){
    const a=tau*rand(),x=Math.cos(a)*920,y=Math.sin(a)*545,u=.48+rand()*.25
    p('M'+x+' '+y+' L'+x*u+' '+y*u+' L'+(x+rand()*20)+' '+(y+rand()*18)+'Z',i%2?'#fff9e8b0':'#34244970',null)
  }
 })
}
function shoot(f,actors,view,settings){
 let [x,y,k,roll]=sample(f,[[0,640,339,1.22,0],[16,640,340,1.03,0],[31,640,330,1.12,0],[54,640,356,1,0],[65,640,346,1.06,-2],[72,640,276,1.51,-4],[75,642,275,1.53,-4],[83,641,355,1.03,0],[93,629,333,1.11,2],[101,605,323,1.25,4],[113,615,372,1.04,0],[122,645,269,1.57,-5],[126,654,226,1.43,-5],[130,669,243,1.28,-2],[135,675,319,1.06,0],[147,675,338,1,0],[155,620,267,1.4,4],[162,572,271,1.34,4],[171,584,360,1.01,0],[181,605,365,1.05,0],[189,684,273,1.12,-2],[193,730,287,1.23,-4],[196,738,284,1.23,-4],[205,820,347,1.09,0],[215,795,370,1.04,0],[236,780,335,1.1,0],[239,785,331,1.17,0],[240,787,333,2.27,0],[251,790,288,2.18,0],[255,790,301,2.32,0],[260,790,373,2.66,0],[267,790,364,2.45,0],[268,788,320,1.24,0],[287,788,320,1.33,0]])
 if(view.cam==='wide'){x=640;y=360;k=1;roll=0}
 if(view.cam==='orbit'){x=640+view.pan.x;y=360+view.pan.y;k=view.pan.k;roll=0}
 if(['a','b'].includes(view.cam)){
  const a=actors[view.cam==='a'?0:1]
  x=a.x+a.dir*(a.face[0]+30);y=a.face[1]+28;k=2.25;roll=0
 }
 if(view.cam==='auto'){
   const hit=hits.find(([h])=>f>=h&&f<h+8)
   if(hit){const t=f-hit[0],strength=(1-t/8)**2*settings.shake/100;x+=Math.sin(t*2.1)*21*strength;y+=Math.cos(t*2.4)*14*strength}
 }
 return [x,y,k*settings.zoom/100,roll*rad]
}
export function createMovie(canvas){
 const g=artist(canvas.getContext('2d',{alpha:false})),{c,at,e,l,p,r,clip}=g
 const background=diner(),pan={x:0,y:0,k:1}
 function draw(f,track,view){
  const actors=[pose(0,f,track.keys[0]),pose(1,f,track.keys[1])]
  const settings=track.settings
  const [x,y,k,rot]=shoot(f,actors,{...view,pan},settings)
  c.fillStyle='#272440';c.fillRect(0,0,1280,720)
  if(f>=32&&f<54&&view.cam==='auto'){
    for(const a of actors){
      const right=a.alien
      clip(new Path2D(right?'M729 0 H1280 V720 H551Z':'M0 0 H730 L552 720 H0Z'),()=>{
        r(0,0,1280,720,0,right?'#469f93':'#f69b55',null)
        const rand=random(522)
        for(let i=0;i<32;i++){const py=rand()*720
          l('M0 '+py+'l1280 -100',rand()*16,'#fef7ba36')}
        const scale=(3.23+.026*(f-32))*settings.zoom/100
        at(right?945:335,353,0,()=>{
         c.translate(-a.face[0],-a.face[1]);figure(g,a,view.rig)
        },a.dir*scale,scale)
      })
    }
    l('M729 0 L551 720',14);l('M729 0 L551 720',6,light);return
  }
  background(c,x,y,k,rot)
  c.save();c.translate(640,360);c.rotate(rot);c.scale(k,k);c.translate(-x,-y)
  for(const a of actors){
    const h=Math.min(...a.limbs.map(q=>600-q.ankle[1]))
    e(a.x,618,149-h*.16,17,'#23213750',null)
    for(const q of a.limbs)if(q.ankle[1]>574)e(a.x+a.dir*(q.ankle[0]+13),621,49,7,'#211b3477',null)
  }
  if(view.fx)trails(g,f,settings)
  if((f>=107&&f<=136)||(f>=180&&f<206))actors.reverse()
  for(const a of actors)at(a.x,0,0,()=>figure(g,a,view.rig),a.dir,1)
  saucer(g,f)
  if(view.fx)impact(g,f,settings)
  c.restore()
  if(view.fx)push(g,f)
 }
 return {draw,pan}
}
