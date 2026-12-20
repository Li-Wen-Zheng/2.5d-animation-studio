import {createMovie} from './slice/movie.js'
import {soundtrack,hz} from './slice/sound.js'
import {scenes,fps,end as defaultEnd,params,globals,blank,validate,offsets,defaults} from './motion.js'
import {createStage} from './stage.js'
import {encode} from './video.js'
const $=id=>document.getElementById(id)
const screen=$('screen'),lanes=$('lanes'),storage='stackframe-project-v1'
let end=scenes.slice.end
let stage,project=blank(),id='slice',who=0,f=0,playing=false,loop=true,busy=false,timer
let view={cam:'auto',fx:true,rig:false}
const clip=()=>project.clips[id],keys=()=>clip().keys[who]
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const movie=createMovie(screen)
function draw(i,preview){
 $('error').hidden=true
 if(id==='slice')return movie.draw(i,clip(),preview)
 try{stage??=createStage(screen);stage.draw(id,i,clip(),preview)}
 catch(e){$('error').hidden=false;$('error').textContent='此三维样片需要 WebGL 2，可以切回二维样片。'}
}
function orbit(){return id==='slice'?movie.pan:stage?.orbit}
let audio,source,sound=true,pcm
function stopSound(){source?.stop();source=null}
function startSound(){
 stopSound()
 if(!sound||id!=='slice'||!playing||!window.AudioContext)return
 audio??=new AudioContext();audio.resume()
 pcm??=soundtrack()
 const buf=audio.createBuffer(1,pcm.length,hz);buf.copyToChannel(pcm,0)
 source=audio.createBufferSource();source.buffer=buf;source.loop=loop
 source.playbackRate.value=+$('rate').value
 source.connect(audio.destination);source.start(0,f/fps)
}
$('sound').onclick=()=>{$('sound').setAttribute('aria-pressed',sound=!sound);startSound()}
function toast(s){clearTimeout(timer);$('notice').textContent=s;timer=setTimeout(()=>$('notice').textContent='',3500)}
try{const saved=localStorage.getItem(storage);if(saved)project=validate(JSON.parse(saved))}catch{toast('未读取本地草稿，已使用默认样片')}
const past=[],future=[]
function saveLocal(){try{localStorage.setItem(storage,JSON.stringify(project))}catch{toast('浏览器未允许本地草稿，请使用保存工程')}}
function snapshot(){return {project:structuredClone(project),id,f,who}}
function before(){
 past.push(snapshot());if(past.length>100)past.shift();future.length=0
}
function revert(from,to){
 if(!from.length)return
 pause();to.push(snapshot());({project,id,f,who}=from.pop());saveLocal();refresh()
}
$('undo').onclick=()=>revert(past,future);$('redo').onclick=()=>revert(future,past)
function changed(){saveLocal();tracks();render()}
function tracks(){
 const rows=scenes[id].tracks.map((seq,r)=>{
  const blocks=seq.map(([t,label],i)=>{
    const to=seq[i+1]?.[0]??(end+1)
    return '<span class="block" style="left:'+100*t/(end+1)+'%;width:'+100*(to-t)/(end+1)+'%">'+label+'</span>'
  }).join('')
  const markers=r===0?'':Object.keys(clip().keys[r-1]).map(frame=>'<b class="diamond" style="left:'+100*frame/end+'%"></b>').join('')
  return '<div class="row">'+blocks+markers+'</div>'
 }).join('')
 const ruler=Array.from({length:11},(_,i)=>'<span style="left:'+10*i+'%">'+Math.min(end,Math.round(i*(end+1)/10))+'</span>').join('')
 lanes.innerHTML='<div class="row">'+ruler+'</div>'+rows+'<div id="cursor"></div>'
 lanes.setAttribute('aria-valuemax',end)
}
function sliders(target,spec,global){
 for(const [k,name,min,max,unit] of spec){
  const label=document.createElement('label');label.className='param'
  label.innerHTML='<span>'+name+'</span><input aria-label="'+name+'" id="'+k+'" type="range" min="'+min+'" max="'+max+'"><output id="'+k+'Out"></output>'
  $(target).append(label)
  const input=$(k)
  let active=false
  input.oninput=()=>{
    pause();if(!active){before();active=true}
    if(global)clip().settings[k]=+input.value
    else {const current=offsets(keys(),f,end);current[k]=+input.value;keys()[f]=current}
    tracks();render()
  }
  input.onchange=input.onblur=()=>{active=false;saveLocal()}
  input.ondblclick=()=>{input.value=global?defaults()[k]:0;input.oninput();input.onchange()}
 }
}
sliders('params',params,false);sliders('global',globals,true)
function render(){
 draw(f,view)
 $('time').textContent='00:00:'+String(Math.floor(f/fps)).padStart(2,'0')+':'+String(f%fps).padStart(2,'0')
 $('frame').textContent='F '+String(f).padStart(3,'0')+' / '+end
 $('beat').textContent=scenes[id].tracks.map(seq=>seq.filter(([t])=>t<=f).at(-1)[1]).join('  ·  ')
 $('cursor').style.left=f/end*100+'%';lanes.setAttribute('aria-valuenow',f)
 const set={...offsets(keys(),f,end),...clip().settings}
 for(const [k,,,,unit] of [...params,...globals]){
   $(k).value=Math.round(set[k]);$(k+'Out').value=Math.round(set[k])+unit
 }
 $('keyState').textContent=keys()[f]?'◆ 已记录':'◇ 第 '+f+' 帧'
 $('key').disabled=!!keys()[f];$('remove').disabled=!keys()[f]
 $('undo').disabled=!past.length;$('redo').disabled=!future.length
}
function refresh(){
 end=scenes[id].end??defaultEnd
 const two=id==='slice',names=two?['阿橙','三目']:['赤焰','青岚']
 $('sound').hidden=!two
 $('cam').options[2].text=two?'自由平移':'自由环绕'
 names.forEach((name,i)=>{
   document.querySelector('[data-who="'+i+'"]').lastChild.nodeValue=name
   document.querySelectorAll('.names span')[i+2].lastChild.nodeValue=name
   $('cam').options[i+3].text=name+'特写'
 })
 $('title').textContent=scenes[id].name
 document.querySelectorAll('[data-clip]').forEach(el=>el.classList.toggle('active',el.dataset.clip===id))
 document.querySelectorAll('[data-who]').forEach(el=>el.classList.toggle('active',+el.dataset.who===who))
 tracks();render()
}
$('key').onclick=()=>{pause();before();keys()[f]=offsets(keys(),f,end);changed()}
$('remove').onclick=()=>{pause();before();delete keys()[f];changed()}
$('reset').onclick=()=>{pause();before();clip().settings=defaults();view.cam=$('cam').value='auto';changed()}
let base=0,start=0
function playIcon(){
 $('play').innerHTML=playing?'Ⅱ':'▶'
 $('play').setAttribute('aria-label',playing?'暂停':'播放')
}
function pause(){stopSound();playing=false;playIcon()}
function seek(n){pause();f=clamp(Math.round(n),0,end);render()}
function tick(now){
 if(!playing)return
 const next=base+Math.floor((now-start)*fps/1000*Number($('rate').value))
 if(next>end&&!loop){seek(end);return}
 const pos=Math.max(0,next)%(end+1)
 if(pos!==f){f=pos;render()}
}
function animate(now){tick(now);requestAnimationFrame(animate)}
function toggle(){
 if(playing)return pause()
 if(f===end)f=0
 base=f;playing=true;startSound();start=performance.now();playIcon();render()
}
$('play').onclick=toggle
$('rate').onchange=()=>{base=f;start=performance.now();startSound()}
$('start').onclick=()=>seek(0);$('prev').onclick=()=>seek(f-1);$('next').onclick=()=>seek(f+1)
$('loop').onclick=()=>{$('loop').setAttribute('aria-pressed',loop=!loop);if(source)source.loop=loop}
for(const el of document.querySelectorAll('[data-clip]'))el.onclick=()=>{
 pause();id=el.dataset.clip;f=0;view.cam=$('cam').value='auto';refresh()
}
for(const el of document.querySelectorAll('[data-who]'))el.onclick=()=>{who=+el.dataset.who;refresh()}
function scrub(e){
 const rect=lanes.getBoundingClientRect()
 seek((e.clientX-rect.left)/rect.width*end)
}
lanes.onpointerdown=e=>{
 lanes.setPointerCapture(e.pointerId)
 const row=e.target.closest('.row'),i=[...lanes.children].indexOf(row)
 if(i>=2){who=i-2;refresh()}
 scrub(e)
}
lanes.onpointermove=e=>{if(lanes.hasPointerCapture(e.pointerId))scrub(e)}
for(const k of ['rig','fx'])$(k).onclick=()=>{$(k).setAttribute('aria-pressed',view[k]=!view[k]);render()}
$('cam').onchange=e=>{view.cam=e.target.value;render()}
let grab
screen.onpointerdown=e=>{grab=[e.clientX,e.clientY];screen.setPointerCapture(e.pointerId)}
screen.onpointermove=e=>{
 if(!screen.hasPointerCapture(e.pointerId)||!grab)return
 view.cam=$('cam').value='orbit'
 if(id==='slice'){
   const pan=movie.pan,q=1280/screen.clientWidth/pan.k
   pan.x=clamp(pan.x-(e.clientX-grab[0])*q,-340,340)
   pan.y=clamp(pan.y-(e.clientY-grab[1])*q,-160,160)
   grab=[e.clientX,e.clientY];render();return
 }
 if(!stage)return
 stage.orbit.yaw-=(e.clientX-grab[0])*.01
 stage.orbit.pitch=clamp(stage.orbit.pitch+(e.clientY-grab[1])*.007,-.13,1.22)
 grab=[e.clientX,e.clientY];render()
}
screen.onwheel=e=>{
 e.preventDefault();view.cam=$('cam').value='orbit'
 if(id==='slice'){movie.pan.k=clamp(movie.pan.k*Math.exp(-e.deltaY*.001),1,3);render();return}
 if(!stage)return
 stage.orbit.distance=clamp(stage.orbit.distance*Math.exp(e.deltaY*.001),2.5,7)
 render()
}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('view').requestFullscreen()
document.addEventListener('keydown',e=>{
 if(busy||e.target.tagName==='SELECT')return
 if(e.ctrlKey&&e.key.toLowerCase()==='z'){e.preventDefault();$('undo').click();return}
 if(e.ctrlKey&&e.key.toLowerCase()==='y'){e.preventDefault();$('redo').click();return}
 if(e.target.tagName==='INPUT'&&e.code!=='Space')return
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();seek(f+(e.code==='ArrowLeft'?-1:1))}
})
function download(blob,name){
 const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(blob);link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
$('save').onclick=()=>download(new Blob([JSON.stringify({...project,current:{id,f,who,view,orbit:orbit()}},null,2)],{type:'application/json'}),'叠影工程.json')
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 try{
  const file=e.target.files[0];if(!file)return
  if(file.size>2000000)throw Error('工程文件过大')
  const data=JSON.parse(await file.text()),checked=validate(data),c=data.current
  pause();before();project=checked
  if(c&&Object.hasOwn(scenes,c.id)&&Number.isInteger(c.f)&&c.f>=0&&c.f<=(scenes[c.id].end??defaultEnd)){
    id=c.id;who=c.who===1?1:0;f=c.f
    if(['auto','wide','orbit','a','b'].includes(c.view?.cam)){
      view.cam=$('cam').value=c.view.cam
      for(const k of ['rig','fx'])$(k).setAttribute('aria-pressed',view[k]=!!c.view[k])
      if(id!=='slice')stage??=createStage(screen)
      for(const [k,min,max] of id==='slice'?[['x',-340,340],['y',-160,160],['k',1,3]]:[['yaw',-10000,10000],['pitch',-.13,1.22],['distance',2.5,7]]){
       if(Number.isFinite(c.orbit?.[k]))orbit()[k]=clamp(c.orbit[k],min,max)
      }
    }
  }
  saveLocal();refresh();toast('工程已打开')
 }catch(err){toast('无法读取工程，请检查 JSON 文件和版本')}
 e.target.value=''
}
$('still').onclick=()=>{pause();screen.toBlob(blob=>download(blob,scenes[id].name+'-'+f+'.png'))}
$('video').onclick=async()=>{
 pause();busy=true
 const nodes=[document.querySelector('header'),document.querySelector('main')]
 nodes.forEach(n=>n.inert=true)
 try{
   const blob=await encode(screen,fps,end+1,i=>{
     draw(i,{...view,rig:false})
     $('video').textContent='渲染 '+Math.round((i+1)/(end+1)*100)+'%'
   },id==='slice'&&sound?(pcm??=soundtrack()):null)
   download(blob,scenes[id].name+'.webm');toast('已导出 '+(end+1)/fps+' 秒视频 · 1280 × 720')
 }catch(err){toast('导出失败，'+err.message)}
 finally{nodes.forEach(n=>n.inert=false);busy=false;$('video').textContent='导出视频';render()}
}
playIcon();refresh();requestAnimationFrame(animate)
