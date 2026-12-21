import * as THREE from 'three'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'

// 场景深度来自 RenderPass，散焦在泛光、调色之前完成。两块缓冲交替使用。
export function installLens(composer,camera) {
  for(const rt of [composer.renderTarget1,composer.renderTarget2]){
    rt.depthTexture=new THREE.DepthTexture(rt.width,rt.height)
  }
  const pass=new ShaderPass({
    uniforms:{ tDiffuse:{value:null}, tDepth:{value:null}, near:{value:camera.near},far:{value:camera.far},
      focus:{value:1},radius:{value:0},pixel:{value:new THREE.Vector2(1/1280,1/720)} },
    vertexShader:`varying vec2 tex;
      void main(){tex=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform sampler2D tDiffuse, tDepth;
      uniform float near,far,focus,radius;
      uniform vec2 pixel;
      varying vec2 tex;
      void main(){
        float d=texture2D(tDepth,tex).x;
        float z=near*far/(far-(far-near)*d);
        float blur=radius*smoothstep(.075,1.0,abs(z-focus)/max(focus,.24));
        vec3 color=texture2D(tDiffuse,tex).rgb;
        if(blur>.35){
          vec2 v=vec2(0.,1.);
          for(int j=0;j<16;j++){
            v=mat2(-.73737,-.67549,.67549,-.73737)*v;
            vec2 o=pixel*blur*sqrt((float(j)+.5)/16.)*v;
            color+=texture2D(tDiffuse,tex+o).rgb;
          }
          color/=17.;
        }
        gl_FragColor=vec4(color,1.);
      }`
  })
  const render=pass.render.bind(pass)
  pass.render=(renderer,write,read,...args)=>{
    pass.uniforms.tDepth.value=read.depthTexture
    render(renderer,write,read,...args)
  }
  pass.enabled=false
  composer.addPass(pass)
  return pass
}
