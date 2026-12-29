import { surface, ghostLight } from './backstage'
import { spectrum } from './audio'
import * as T from 'three'
import type { Controls } from './arena'

export async function loadSet() {
  const response = await fetch('/production.bin')
  if (!response.ok || !response.body) throw Error('Venue set unavailable')
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

const vertexShader = `
 varying vec3 world;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const fragmentShader = `
 varying vec3 world;
 uniform float clock,level,beat;
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005838))));}
 void main(){
   float x=world.x,t=clock*1.3;
   float y=world.y-4.74-.005*x*x-.48*sin(.71*x-t);
   float grain=hash(floor(world.xy*49.));
   vec3 col=vec3(.037,.0008,.003)*(1.+grain);
   for(int i=0;i<6;i++){
     float d=abs(y-1.21*sin(.39*x+t+float(i)*.32));
     col+=vec3(1.,.015,.032)*.126*exp(-2.85*d);
     col+=vec3(.94,.49,.28)*pow(grain,7.)*exp(-4.*d);
     col+=vec3(.56,.08,.06)*exp(-39.*d);
   }
   gl_FragColor=vec4(col*level*(.74+.45*beat),1.);
   #include <colorspace_fragment>
 }`

export function production(
  scene: T.Scene,
  data: ArrayBuffer,
  logo: HTMLImageElement,
  mobile: boolean,
  noise: T.Texture,
) {
  const clock = { value: 0 },
    level = { value: 0 },
    beat = { value: 0 }
  const led = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { clock, level, beat },
  })
  const press = new T.Group(),
    tunnel = new T.Group(),
    desk = new T.Group()
  const booth = new T.Group()
  const updateLight = ghostLight(scene, noise)
  scene.add(tunnel, desk, booth)
  const panels = new T.Group()
  const deskLights: T.MeshStandardMaterial[] = []
  desk.add(press, panels)
  const lamps: T.MeshStandardMaterial[] = []
  // Blender world positions are quantized independently per material batch.
  let offset = new Uint8Array(data).indexOf(10) + 1
  type Batch = [number, string, boolean, number[], number[], number, number]
  const batches: Batch[] = JSON.parse(new TextDecoder().decode(data.slice(0, offset - 1)))
  for (const [section, label, button, min, span, n, count] of batches) {
    const pos = new Uint16Array(data.slice(offset, (offset += n * 6)))
    const index = new Uint32Array(data.slice(offset, (offset += count * 4)))
    const geometry = new T.BufferGeometry()
    const coords = Float32Array.from(pos, (v, i) => min[i % 3] + (span[i % 3] * v) / 65535)
    geometry.setAttribute('position', new T.BufferAttribute(coords, 3))
    geometry.setIndex(new T.BufferAttribute(n > 65535 ? index : new Uint16Array(index), 1))
    if (section === 1) {
      const mesh = new T.Mesh(geometry, surface(label, noise))
      tunnel.add(mesh)
      continue
    }
    const color = /Ceramic|Etched/.test(label)
      ? 0xb4a59e
      : /Flight|nickel/.test(label)
        ? 0x726769
        : /Masking/.test(label)
          ? 0x080607
          : 0x292327
    const emissive = /Signal|LED/.test(label)
      ? 0xff091a
      : /Tungsten|Practical|VU/.test(label)
        ? 0xffab66
        : /Lens/.test(label)
          ? 0xfff2db
          : /Ruby/.test(label)
            ? 0xdf0011
            : 0
    const mat = new T.MeshStandardMaterial({
      color,
      emissive,
      flatShading: true,
      roughness: button ? 0.28 : 0.53,
      metalness: /Flight|nickel/.test(label) ? 0.56 : 0.21,
    })
    if (section === 4 && emissive) lamps.push(mat)
    if (label === 'Anodized deck' || label === 'Ruby glass') {
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'varying vec3 localPos;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nlocalPos=position;',
          )
        shader.fragmentShader =
          'varying vec3 localPos;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
         float d=length(localPos.xz-vec2(0.,13.794));
         float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
         outgoingLight*=.42+.19*grain;
         outgoingLight+=vec3(.25,.003,.009)*exp(-14.*abs(d-.18));
         #include <opaque_fragment>
       `,
          )
      }
    }
    const mesh = new T.Mesh(geometry, label.startsWith('Scarlet') ? led : mat)
    mesh.name = label
    if (section === 3 && emissive) deskLights.push(mat)
    const parent = label.startsWith('booth/')
      ? booth
      : label.startsWith('screen/')
        ? panels
        : button
          ? press
          : section === 3
            ? desk
            : scene
    parent.add(mesh)
  }
  const texture = new T.Texture(logo)
  texture.colorSpace = T.SRGBColorSpace
  texture.needsUpdate = true
  const brand = new T.Mesh(
    new T.PlaneGeometry(5.74, 3.31),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false }),
  )
  brand.position.set(0, 8.74, -18.51)
  scene.add(brand)
  const base = new T.Mesh(
    new T.BoxGeometry(3.65, 0.95, 1.93),
    new T.MeshStandardMaterial({ color: 0x151013 }),
  )
  base.position.set(0, 0.47, 13.794)
  desk.add(base)
  const meters = new T.InstancedMesh(
    new T.BoxGeometry(0.017, 1, 0.006),
    new T.MeshBasicMaterial(),
    104,
  )
  const matrix = new T.Matrix4(),
    color = new T.Color()
  for (let i = 0; i < 104; i++) meters.setColorAt(i, color.setHex(i % 4 ? 0xff1021 : 0xff8c32))
  panels.add(meters)
  const balls = new T.InstancedMesh(
    new T.SphereGeometry(0.171, mobile ? 12 : 20, mobile ? 8 : 12),
    new T.ShaderMaterial({
      vertexShader: `varying vec3 tint; varying vec3 N,V;
   void main(){
    vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
    N=normalMatrix*normal;V=-p.xyz;tint=instanceColor;
    gl_Position=projectionMatrix*p;
   }`,
      fragmentShader: `varying vec3 tint,N,V;
   void main(){
    vec3 n=normalize(N),v=normalize(V);
    float edge=1.-max(0.,dot(n,v));
    float glint=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.6,.72,.35)))),24.);
    gl_FragColor=vec4(tint*(.69+.27*n.y+.31*edge)+vec3(.65,.14,.11)*edge*edge+.44*glint,1.);
    #include <colorspace_fragment>
   }`,
    }),
    616,
  )
  const wires = new T.InstancedMesh(
    new T.BoxGeometry(0.008, 1, 0.008),
    new T.MeshBasicMaterial({ color: 0x312325 }),
    616,
  )
  for (let i = 0; i < 616; i++)
    balls.setColorAt(i, color.setHex([3, 4].includes(i % 11) ? 0xff0017 : 0xffdac0))
  for (const m of [balls, wires, meters]) {
    m.frustumCulled = false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  // Keep the 11 cable rails outside the stage wing, with a clear aisle to the arms.
  const railX = (row: number) => -26.4 - (row - 5) * 0.51
  const rails = new T.InstancedMesh(
    new T.BoxGeometry(0.085, 0.14, 20.8),
    new T.MeshStandardMaterial({ color: 0x30282a }),
    11,
  )
  for (let i = 0; i < 11; i++) rails.setMatrixAt(i, matrix.makeTranslation(railX(i), 11.07, -10.7))
  scene.add(balls, wires, rails)
  return (c: Controls, a: number, power: number, bass: number, show: number) => {
    const t = c.time
    const rise = T.MathUtils.smoothstep(t, 1.2, 4.2)
    updateLight(t, a)
    booth.position.y = -1.27 * (1 - T.MathUtils.smoothstep(t, 3.8, 6.3))
    // Lift the console only on the approach from the immersive floor.
    const reveal = T.MathUtils.smoothstep(t, 35.9, 37.95)
    desk.position.y = -1.26 * (1 - reveal)
    panels.position.y = -0.48 * (1 - T.MathUtils.smoothstep(t, 37.92, 39.38))
    for (const lamp of deskLights) lamp.emissiveIntensity = T.MathUtils.smoothstep(t, 37.6, 39.72)
    tunnel.visible = t < 4
    desk.visible = reveal > 0
    press.position.y = -0.025 * Math.sin(Math.PI * T.MathUtils.smoothstep(t, 41, 41.62))
    if (desk.visible) {
      meters.material.color.setScalar(T.MathUtils.smoothstep(t, 38.45, 39.48))
      const bins = spectrum()
      for (let i = 0; i < 104; i++) {
        const h =
          0.048 +
          0.168 * (bins ? bins[i] / 255 : 0.5 + 0.5 * Math.sin(a * 4 + i * 0.42 + Math.cos(i * 3)))
        meters.setMatrixAt(
          i,
          matrix
            .makeScale(1, h, 1)
            .setPosition(
              ((Math.floor(i / 26) - 1.5) * 0.38 + ((i % 26) - 12.5) * 0.012) * 2.1,
              1.21 + h * 0.5,
              12.937,
            ),
        )
      }
      meters.instanceMatrix.needsUpdate = true
    }
    clock.value = a
    beat.value = bass
    level.value = rise * (0.24 + 0.54 * T.MathUtils.smoothstep(power, 2, 9)) + 0.59 * show
    brand.material.opacity = Math.min(1, level.value * 1.45)
    for (const m of lamps) m.emissiveIntensity = level.value
    balls.visible = wires.visible = t > 9 && t < 26
    if (!balls.visible) return
    for (let i = 0; i < 616; i++) {
      const x = (Math.floor(i / 11) - 27.5) * 0.51,
        y = ((i % 11) - 5) * 0.51
      const h =
        3.7 +
        1.84 * Math.sin(0.465 * x + 0.28 * y - 1.296 * a + c.x * 1.6) +
        0.65 * Math.cos(0.83 * y + 0.792 * a + x * 0.31) +
        c.y * 0.48
      const z = -10.7 - x * 0.71
      balls.setMatrixAt(i, matrix.makeTranslation(railX(i % 11), h, z))
      wires.setMatrixAt(
        i,
        matrix.makeScale(1, 11 - h, 1).setPosition(railX(i % 11), (11 + h) / 2, z),
      )
    }
    balls.instanceMatrix.needsUpdate = wires.instanceMatrix.needsUpdate = true
  }
}
