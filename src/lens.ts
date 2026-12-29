import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

// Thin-lens defocus in sensor space. Render the scene once, then use its depth
// to keep the subject sharp during a focus pull, including when scrolling back.
export function lens(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, mobile: boolean) {
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: mobile ? 0 : 2,
    colorSpace: T.SRGBColorSpace,
  })
  const uniforms = {
    frame: { value: target.texture },
    depth: { value: target.depthTexture },
    clip: { value: new T.Vector2(camera.near, camera.far) },
    size: { value: new T.Vector2() },
    focus: { value: 1 },
    scale: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
 varying vec2 vUv;
 uniform sampler2D frame,depth;
 uniform vec2 size,clip;
 uniform float focus,scale;
 float distanceAt(vec2 p){
   float d=texture2D(depth,p).r;
   return clip.x*clip.y/(clip.y-(clip.y-clip.x)*d);
 }
 void main(){
   vec3 col=texture2D(frame,vUv).rgb;
   float z=distanceAt(vUv);
   float radius=min(10.,abs(1.-focus/z)*scale);
   if(radius>.52){
     float weight=1.;
     vec2 dir=vec2(1.,0.);
     const int samples=${mobile ? 8 : 18};
     for(int i=0;i<samples;i++){
       dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
       vec2 p=vUv+dir*radius*sqrt((float(i)+.5)/float(samples))/size;
       float w=smoothstep(.8*z,z,distanceAt(p));
       vec3 s=texture2D(frame,p).rgb;
       w*=1.+2.*max(s.r,s.g);
       col+=s*w;weight+=w;
     }
     col/=weight;
   }
   vec2 uv=vUv-.5;
   col*=1.03-.78*dot(uv,uv);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
 }`,
  })
  const quad = new FullScreenQuad(material)
  return {
    render(scene: T.Scene, mm: number, focus: number, fstop: number) {
      renderer.getDrawingBufferSize(uniforms.size.value)
      const { x, y } = uniforms.size.value
      target.setSize(x, y)
      uniforms.focus.value = focus
      const sensorHeight = 2 * mm * Math.tan((camera.fov * Math.PI) / 360)
      uniforms.scale.value =
        (0.5 * y * mm * mm) / (sensorHeight * fstop * Math.max(1, focus * 1000 - mm))
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
    dispose() {
      target.dispose()
      quad.dispose()
      material.dispose()
    },
  }
}
