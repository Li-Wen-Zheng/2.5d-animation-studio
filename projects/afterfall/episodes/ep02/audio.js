import { timeline } from './shots.js'

export const sampleRate = 48000
export const MASTER_WAV_URL = new URL('./assets/ep02_master.wav', import.meta.url)
const expected = sampleRate * timeline.durationFrames / timeline.fps
let master, loading

// mix.py 固定写单声道 16 位 PCM。校验实际采样数，避免把旧版或缺尾的主轨拿来播放。
export function decodeMaster(buffer) {
  const view = new DataView(buffer)
  const tag = i => String.fromCharCode(...new Uint8Array(buffer,i,4))
  if(tag(0)!=='RIFF' || tag(8)!=='WAVE') throw Error('主轨需要 WAV 文件')
  let valid=false
  for(let p=12;p+8<=buffer.byteLength;){
    const type=tag(p), bytes=view.getUint32(p+4,true)
    p+=8
    if(p+bytes>buffer.byteLength) break
    if(type==='fmt ' && bytes>=16) {
      valid=view.getUint16(p,true)===1 && view.getUint16(p+2,true)===1 &&
        view.getUint32(p+4,true)===sampleRate && view.getUint16(p+14,true)===16
    }
    if(type==='data' && valid && bytes===2*expected){
      const pcm=new Float32Array(expected)
      for(let i=0;i<expected;i++)pcm[i]=view.getInt16(p+2*i,true)/32768
      return pcm
    }
    p+=bytes+(bytes&1)
  }
  throw Error('第二集主轨长度或采样格式不符')
}

export function loadMasterAudio(){
  return loading??=fetch(MASTER_WAV_URL,{cache:'no-store'}).then(async r=>{
    if(!r.ok)throw Error('未找到第二集混音主轨')
    master=decodeMaster(await r.arrayBuffer())
    return master
  })
}
export const getMasterAudioPcm=()=>master
export const renderAudio=()=>master??new Float32Array(expected)

