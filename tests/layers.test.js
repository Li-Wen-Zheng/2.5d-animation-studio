import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setupLayers} from '../demo/src/layers.js'
test('scene and overlay receive the same absolute time, including backwards seeks',()=>{
 const called=[]
 const plugin=()=>({
  sample:({frame,time})=>called.push([frame,time]),
  overlay:(_,data)=>called.push([data.id,data.frame])
 })
 const layer=setupLayers({}, {}, [], [plugin])
 for(const f of [60,12]){
  layer.prepare('acting',f)
  layer.composite({save(){},restore(){}})
 }
 assert.deepEqual(called,[[60,2.5],['acting',60],[12,.5],['acting',12]])
})
