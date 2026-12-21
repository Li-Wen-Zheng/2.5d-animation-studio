import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  timeline, DEFAULT_CAMERA_SHOTS, DEFAULT_SUBTITLES, DEFAULT_FX_EVENTS,
  sampleMotion, findShotAtFrame
} from '../projects/afterfall/episodes/ep02/motion.js'
import { mouthAt, spokenMouth, taps, answer, beat } from '../projects/afterfall/episodes/ep02/performance.js'
import { decodeMaster, sampleRate, MASTER_WAV_URL } from '../projects/afterfall/episodes/ep02/audio.js'
import { existsSync, readFileSync } from 'node:fs'

function rehearsal() {
  const camera = new THREE.PerspectiveCamera(40,16/9,.02,80)
  const actors = ['hero','crowd_3','guard_b','guard_a','infected'].map(id=>({
    id, drop:new THREE.Group(), position:new THREE.Vector3(),
    setPosition(...pos){this.position.set(...pos)},
    setPose(pose){this.pose=pose}
  }))
  const cast = { actors, byId:Object.fromEntries(actors.map(a=>[a.id,a])) }
  return f=>{
    const {target}=sampleMotion(f,cast,camera)
    return {
      lens:[...camera.position,...camera.quaternion,camera.fov,...target],
      actors:actors.map(a=>[...a.position,a.pose])
    }
  }
}

test('afterfall ep02 — every frame has one shot and finite camera and actor poses',()=>{
  const frame=rehearsal()
  assert.equal(timeline.durationFrames,54*timeline.fps)
  assert.equal(DEFAULT_CAMERA_SHOTS.length,18)
  let next=0
  for(const shot of DEFAULT_CAMERA_SHOTS){
    assert.equal(shot.start,next)
    for(let f=shot.start;f<=shot.end;f++){
      assert.equal(findShotAtFrame(f).id,shot.id)
      const {lens,actors}=frame(f)
      assert.ok(lens.every(Number.isFinite))
      for(const [x,y,z,pose] of actors){
        assert.ok([x,y,z,pose.bob,pose.tilt,pose.headRot,pose.worldYaw].every(Number.isFinite))
        assert.ok(pose.mouth.jaw>=0 && pose.mouth.jaw<=1)
      }
    }
    next=shot.end+1
  }
  assert.equal(next,timeline.durationFrames)
})

test('afterfall ep02 — knock rhythm, three-frame wrist catch and silent ending',()=>{
  assert.deepEqual(taps,[48,57,78,234,243,264])
  assert.deepEqual(answer,[404,413])
  for(const t of [...taps,...answer])assert.equal(beat(t,[...taps,...answer]),1)
  assert.equal(beat(434,answer),0)
  const frame=rehearsal()
  const catchFrame=frame(676)
  assert.deepEqual(frame(677),catchFrame)
  assert.deepEqual(frame(678),catchFrame)
  assert.notDeepEqual(frame(679),catchFrame)
  assert.deepEqual(frame(676),catchFrame)
  const black=DEFAULT_FX_EVENTS.find(e=>e.id==='black')
  assert.equal(black.end-black.start+1,12)
  assert.ok(DEFAULT_SUBTITLES.every(s=>s.end<black.start))
})

test('afterfall ep02 — shared line, separate releases and closed lips for inner thoughts',()=>{
  const voiced=(id,a,b)=>Array.from({length:b-a+1},(_,i)=>a+i).filter(f=>mouthAt(id,f).jaw>0)
  const girl=voiced('crowd_3',804,911), father=voiced('infected',804,911)
  assert.equal(girl[0],father[0])
  assert.equal(father.at(-1)-girl.at(-1),2)
  assert.deepEqual(voiced('hero',1200,1295),[])
  assert.deepEqual(voiced('guard_a',1123,1130),[])
  assert.ok(voiced('guard_a',1113,1122).length>0)
  assert.equal(mouthAt('crowd_3',118).label,'M')
  assert.equal(mouthAt('crowd_3',130).label,'A')
})

test('afterfall ep02 — only recorded dialogue drives final mouth poses',()=>{
  const active={}
  for(const id of ['crowd_3','hero','infected','guard_a','guard_b']){
    active[id]=[]
    for(let f=0;f<timeline.durationFrames;f++){
      const {label,jaw}=spokenMouth(id,f)
      assert.ok('MAEOUF'.includes(label))
      assert.ok(jaw>=0 && jaw<=1)
      if(jaw>0)active[id].push(f)
    }
    assert.ok(active[id].length>0)
    assert.ok(active[id].every(f=>f<1200 && ![...taps,...answer,638,676].includes(f)))
  }
  const shared=id=>active[id].filter(f=>f>=804 && f<912)
  assert.equal(shared('crowd_3')[0],shared('infected')[0])
  assert.equal(shared('infected').at(-1)-shared('crowd_3').at(-1),2)
  assert.ok(!active.infected.some(f=>f>=769 && f<779))
})

test('afterfall ep02 — PCM master matches timeline and goes silent on black', {
  skip: !existsSync(MASTER_WAV_URL) && 'Local master has not been rendered'
},()=>{
  const buf=readFileSync(MASTER_WAV_URL)
  const bytes=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length)
  const pcm=decodeMaster(bytes)
  const samples=sampleRate/timeline.fps
  assert.equal(pcm.length,timeline.durationFrames*samples)
  assert.ok(pcm.every(x=>Number.isFinite(x) && Math.abs(x)<.98))
  assert.ok(pcm.subarray(1284*samples).every(v=>v===0))
  for(const f of [...taps,...answer,638,676,1116,1254]){
    assert.ok(pcm.subarray(f*samples,(f+2)*samples).some(v=>Math.abs(v)>.08))
  }
  assert.throws(()=>decodeMaster(bytes.slice(0,100)))
})
