import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blank,validate} from '../demo/src/motion.js'
import {pose} from '../demo/src/slice/acting.js'
import {last} from '../demo/src/slice/info.js'
import {soundtrack,hz} from '../demo/src/slice/sound.js'
test('older two-clip projects gain a blank 2D edit layer',()=>{
 const data=blank();delete data.clips.slice
 assert.deepEqual(validate(data),blank())
})
test('all poses and all audio samples are finite',()=>{
 const audio=soundtrack()
 assert.equal(audio.length,(last+1)*hz/24)
 assert.ok(audio.every(Number.isFinite))
 for(let f=0;f<=last;f++)for(const i of [0,1]){
   const p=pose(i,f,{})
   assert.ok(!JSON.stringify(p).includes('null'))
 }
})
test('fists meet at the first impact and stay frozen',()=>{
 const [a,b]=[0,1].map(i=>pose(i,72,{}))
 const x=q=>q.x+q.limbs[1].hand[0]*q.dir
 assert.ok(Math.abs(x(a)-x(b))<56)
 assert.deepEqual(a,pose(0,74,{}))
})
