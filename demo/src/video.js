// VP8 与可选 Opus 音轨，所有帧的时间戳来自工程帧号，不依赖播放速度。
function integer(n,len=Math.max(1,Math.ceil(Math.log2(n+1)/8))){
 const b=new Uint8Array(len)
 for(let i=len-1;i>=0;i--){b[i]=n%256;n=Math.floor(n/256)}
 return b
}
function tag(id,...items){
 const payload=new Blob(items),n=payload.size
 const width=n<127?1:n<16383?2:n<2097151?3:4
 if(n>=268435455)throw Error('视频过大')
 return new Blob([integer(id),integer(n+2**(7*width),width),payload])
}
async function opus(pcm){
 if(!window.AudioEncoder)throw Error('当前浏览器不支持音频编码，可关闭声音后导出')
 const packets=[]
 let error
 const codec=new AudioEncoder({output(chunk){
   const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data)
   const ms=packets.length*20
   if(ms<pcm.length/48)packets.push({ms,block:tag(0xa3,integer(130),integer(ms,2),integer(128),data)})
 },error:e=>{error=e}})
 try{
  codec.configure({codec:'opus',sampleRate:48000,numberOfChannels:1,bitrate:96000})
  for(let i=0;i<pcm.length;i+=960){
    const frame=new AudioData({format:'f32',sampleRate:48000,numberOfChannels:1,numberOfFrames:960,timestamp:Math.round(i*1e6/48000),data:pcm.subarray(i,i+960)})
    codec.encode(frame);frame.close()
  }
  await codec.flush()
  if(error||packets.length!==pcm.length/960)throw error||Error('音轨不完整')
 }finally{if(codec.state!=='closed')codec.close()}
 return packets
}
function mux(blocks,w,h,fps,audio){
 const n=(id,v)=>tag(id,integer(v))
 const duration=new ArrayBuffer(8)
 new DataView(duration).setFloat64(0,blocks.length*1000/fps)
 const header=tag(0x1a45dfa3,n(0x4286,1),n(0x42f7,1),n(0x42f2,4),n(0x42f3,8),tag(0x4282,'webm'),n(0x4287,2),n(0x4285,2))
 const info=tag(0x1549a966,n(0x2ad7b1,1000000),tag(0x4d80,'Stackframe'),tag(0x5741,'Stackframe'),tag(0x4489,duration))
 const videoTrack=tag(0xae,n(0xd7,1),n(0x73c5,1),n(0x83,1),tag(0x86,'V_VP8'),n(0x23e383,Math.round(1e9/fps)),tag(0xe0,n(0xb0,w),n(0xba,h)))
 const tracksList=[videoTrack]
 if(audio.length){
   const rate=new ArrayBuffer(4);new DataView(rate).setFloat32(0,48000)
   const head=tag(0x63a2,'OpusHead',new Uint8Array([1,1,56,1,128,187,0,0,0,0,0]))
   tracksList.push(tag(0xae,n(0xd7,2),n(0x73c5,2),n(0x83,2),tag(0x86,'A_OPUS'),head,n(0x56aa,6500000),n(0x56bb,80000000),tag(0xe1,tag(0xb5,rate),n(0x9f,1))))
 }
 const tracks=tag(0x1654ae6b,...tracksList)
 const stream=blocks.map((block,i)=>({block,ms:Math.round(i*1000/fps)})).concat(audio).sort((a,b)=>a.ms-b.ms)
 const cluster=tag(0x1f43b675,n(0xe7,0),...stream.map(e=>e.block))
 return new Blob([header,tag(0x18538067,info,tracks,cluster)],{type:'video/webm'})
}
export async function encode(canvas,fps,count,draw,pcm=null){
 if(!window.VideoEncoder)throw Error('当前浏览器不支持 WebCodecs，请用新版 Chrome 或 Edge 打开')
 const blocks=[]
 let fail
 const encoder=new VideoEncoder({output(chunk){
    const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data)
    blocks.push(tag(0xa3,integer(129),integer(Math.round(chunk.timestamp/1000),2),integer(chunk.type==='key'?128:0),data))
 },error(e){fail=e}})
 try{
   encoder.configure({codec:'vp8',width:canvas.width,height:canvas.height,framerate:fps,bitrate:6000000})
   for(let i=0;i<count;i++){
     if(fail)throw fail
     draw(i)
     const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)})
     try{encoder.encode(frame,{keyFrame:i%fps===0})}finally{frame.close()}
     if(encoder.encodeQueueSize>6)await encoder.flush()
     if(i%3===0)await new Promise(resolve=>setTimeout(resolve,0))
   }
   await encoder.flush()
   if(fail||blocks.length!==count)throw fail||Error('视频帧数不完整')
   return mux(blocks,canvas.width,canvas.height,fps,pcm?await opus(pcm):[])
 }finally{if(encoder.state!=='closed')encoder.close()}
}
