export const ink='#261b30', light='#fffae8', rad=Math.PI/180, tau=Math.PI*2
export const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))
export const mix=(a,b,t)=>a+(b-a)*t
export const add=([x,y],[a,b])=>[x+a,y+b]
export const rot=([x,y],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]
export const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function sample(f,keys,ease=.64){
 if(f<=keys[0][0])return keys[0].slice(1)
 for(let i=1;i<keys.length;i++){
  const a=keys[i-1],b=keys[i]
  if(f<=b[0]){
   let u=(f-a[0])/(b[0]-a[0]);u=mix(u,u*u*(3-2*u),ease)
   return a.slice(1).map((v,k)=>mix(v,b[k+1],u))
  }
 }
 return keys.at(-1).slice(1)
}
export function artist(c){
 c.lineCap='round';c.lineJoin='round'
 function paint(path,fill,stroke=ink,width=3){
  if(fill){c.fillStyle=fill;c.fill(path)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(path)}
  return path
 }
 function p(d,...args){return paint(new Path2D(d),...args)}
 function e(x,y,rx,ry,...args){
  let d=new Path2D();d.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,tau);return paint(d,...args)
 }
 function r(x,y,w,h,round,...args){
  let d=new Path2D();d.roundRect(x,y,w,h,round);return paint(d,...args)
 }
 function l(d,w=2,col=ink){return p(d,null,col,w)}
 function at(x,y,angle,fn,sx=1,sy=sx){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);fn();c.restore()
 }
 function clip(d,fn){c.save();c.clip(d);fn();c.restore()}
 function txt(s,x,y,size,color,font='Arial',align='center'){
  c.fillStyle=color;c.font='bold '+size+'px '+font;c.textAlign=align;c.fillText(s,x,y)
 }
 return {c,p,e,r,l,at,clip,txt}
}
export function random(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
export function joint(a,b,len,bend=1){
 const d=distance(a,b),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2
 const k=Math.sqrt(Math.max(1,len*len-d*d/4))*bend/Math.max(1,d)
 return [mx-(b[1]-a[1])*k,my+(b[0]-a[0])*k]
}
