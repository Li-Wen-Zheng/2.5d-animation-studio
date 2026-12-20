import test from 'node:test'
import assert from 'node:assert/strict'
import {params,blank,validate,offsets,motion,zero,scenes,end} from '../demo/src/motion.js'
import {V,solve} from '../demo/src/actors.js'
test('settings roundtrip and invalid input',()=>{
 const p=blank()
 p.clips.fight.keys[0][31]={...zero(),turn:12}
 assert.deepEqual(validate(JSON.parse(JSON.stringify(p))),p)
 p.clips.acting.settings.zoom=0
 assert.throws(()=>validate(p))
})
test('interpolation, explicit endpoint, frame isolation',()=>{
 const keys={20:{...zero(),near:30}}
 assert.equal(offsets(keys,10).near,15)
 assert.deepEqual(offsets(keys,0),zero())
 assert.deepEqual(offsets(keys,end),zero())
 keys[0]={...zero(),near:50}
 assert.equal(offsets(keys,10).near,40)
 offsets(keys,20).near=55
 assert.equal(keys[20].near,30)
})
test('two-link IK and singular directions',()=>{
 for(const end of [V(.5,.1,.22),V(0,-.8),V(),V(3,1)]){
  const [joint,tip]=solve(V(),end,V(0,-1),.39,.43)
  assert.ok(Math.abs(joint.length()-.39)<1e-6)
  assert.ok(Math.abs(joint.distanceTo(tip)-.43)<1e-6)
  if(end.length()>.04&&end.length()<.82)assert.ok(tip.distanceTo(end)<1e-6)
 }
})
test('all frames remain finite when scrubbing backwards with extreme keys',()=>{
 for(const id in scenes)for(const i of [0,1])for(let f=end;f>=0;f--){
   const edit=Object.fromEntries(params.map(([k,,lo,hi])=>[k,i?hi:lo]))
   const pose=motion(id,i,f,edit)
   assert.ok(Object.values(pose).flat().every(Number.isFinite))
 }
})
test('impact poses are held for two frames',()=>{
 for(const i of [0,1])for(const f of [24,70])assert.deepEqual(motion('fight',i,f),motion('fight',i,f+1))
})
