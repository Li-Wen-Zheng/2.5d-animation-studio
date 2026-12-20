import * as T from 'three'
import {fps} from './motion.js'

// 在 src/app.js 创建舞台之前注册扩展。所有素材在播放前加载好，逐帧回调必须同步完成。
// 支持同场景 Object3D、透明画布纹理、屏幕空间绘制三种方式。
export const extensions=[]
export function canvasPlane(canvas,width,height){
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.generateMipmaps=false;map.minFilter=T.LinearFilter
 const mesh=new T.Mesh(new T.PlaneGeometry(width,height),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide}))
 return mesh
}
export function setupLayers(scene,camera,actors,plugins=extensions){
 const instances=plugins.map(create=>create({scene,camera,actors}))
 let frame
 return {
  prepare(id,f){
    frame={id,frame:f,time:f/fps,fps,scene,camera,actors}
    for(const layer of instances)layer.sample?.(frame)
  },
  composite(ctx){
    for(const layer of instances){
      ctx.save()
      try{layer.overlay?.(ctx,frame)}finally{ctx.restore()}
    }
  }
 }
}
