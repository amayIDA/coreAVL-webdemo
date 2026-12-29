import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Parts, surface } from './fixtures'

export function towers(scene: T.Scene) {
  const group = new T.Group()
  scene.add(group)
  const p = new Parts(group),
    steel = surface(0x434951, 0.65, 0.25),
    shell = surface(0x181c22, 0.32, 0.43)
  const rim = new T.MeshBasicMaterial()
  const n = 13
  const bodies = new T.InstancedMesh(
    new RoundedBoxGeometry(3.19, 0.408, 0.217, 2, 0.022),
    shell,
    n * 3,
  )
  const glow = new T.ShaderMaterial({
    uniforms: { power: { value: 0 }, clock: { value: 0 } },
    vertexShader: `varying vec2 st;
 void main(){
 st=vec2(uv.x,(float((gl_InstanceID/2)%13)+uv.y)/13.);
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`,
    fragmentShader: `varying vec2 st;uniform float power,clock;
 void main(){
 vec2 p=st*vec2(4.,7.);
 float y=p.y+.34*sin(p.x*1.45+clock*.62+p.y*.94)+.18*sin(p.x*3.1-clock*.7);
 vec3 c=vec3(.052,.002,.005)+vec3(.36,.005,.01)*pow(.5+.5*sin(y*4.),4.);
 for(int i=0;i<12;i++){
 float fi=float(i);
 float d=sin(y*1.9+.078*fi+.28*cos(p.x*1.8+fi*.23+clock*.56)+clock*.55);
 c+=mix(vec3(1.,.012,.03),vec3(1.,.56,.25),fi/12.)*.43*exp(-abs(d)*67.);
 }
 vec2 pixel=st*vec2(384.,676.);
 float mask=smoothstep(.24,.5,length(fract(pixel)-.5));
 c*=1.-.45*mask*(1.-smoothstep(.38,.92,fwidth(pixel.x)));
 gl_FragColor=vec4(c*power*1.55,1.);
 #include <colorspace_fragment>
 }`,
  })
  const faces = new T.InstancedMesh(new T.PlaneGeometry(3.137, 0.377), glow, n * 6)
  group.add(bodies, faces)
  const pos = [-23.43, -19.26, -15.09]
  pos.forEach((x, i) => {
    const z = i === 1 ? 17.45 : 18.33
    p.cyl(shell, x, 0.169, z, 1.855, 0.335, 96)
    p.cyl(steel, x, 0.345, z, 1.84, 0.04, 96)
    p.cyl(rim, x, 0.103, z, 1.86, 0.016, 96)
    p.cyl(steel, x, 3.06, z, 0.079, 5.44)
  })
  p.finish()
  const ob = new T.Object3D()
  return (t: number, power: number, drag: number) => {
    const on = T.MathUtils.smoothstep(power, 25, 28)
    glow.uniforms.power.value = on
    glow.uniforms.clock.value = t
    rim.color.set(0xff1429).multiplyScalar(on)
    pos.forEach((x, k) => {
      const z = k === 1 ? 17.45 : 18.33
      for (let j = 0; j < n; j++) {
        const id = k * n + j,
          angle =
            Math.PI +
            drag * 2 +
            (k === 1 ? 1 : -1) *
              ((j - 6) * (0.219 + 0.058 * Math.sin(t * 0.82 + k)) +
                0.37 * Math.sin(t * 0.64 + j * 0.22 + k) +
                1.46 +
                0.22 * (k - 1))
        ob.position.set(x, 0.61 + j * 0.424, z)
        ob.rotation.y = angle
        ob.updateMatrix()
        bodies.setMatrixAt(id, ob.matrix)
        for (let face = 0; face < 2; face++) {
          ob.position.set(x, 0.61 + j * 0.424, z)
          ob.rotation.y = angle + face * Math.PI
          ob.translateZ(0.11)
          ob.updateMatrix()
          faces.setMatrixAt(id * 2 + face, ob.matrix)
        }
      }
    })
    bodies.instanceMatrix.needsUpdate = faces.instanceMatrix.needsUpdate = true
  }
}
