import * as T from 'three'

// Periodic value noise. All shafts and wisps share a single mipmapped density field.
export function densityMap() {
  const n = 256,
    values = new Float32Array(n * n)
  let seed = 47
  const smooth = (t: number) => t * t * (3 - 2 * t)
  for (let cells = 4; cells <= 128; cells *= 2) {
    const layer = Float32Array.from({ length: cells * cells }, () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    })
    const at = (x: number, y: number) => layer[(y % cells) * cells + (x % cells)]
    for (let i = 0; i < values.length; i++) {
      const x = ((i % n) * cells) / n,
        y = (Math.floor(i / n) * cells) / n,
        u = Math.floor(x),
        v = Math.floor(y)
      const dx = smooth(x - u),
        dy = smooth(y - v)
      values[i] +=
        ((1 - dy) * ((1 - dx) * at(u, v) + dx * at(u + 1, v)) +
          dy * ((1 - dx) * at(u, v + 1) + dx * at(u + 1, v + 1))) *
        Math.pow(4 / cells, 0.72)
    }
  }
  const tex = new T.DataTexture(
    Uint8Array.from(values, (v) => T.MathUtils.clamp(128 + (v - 1.2) * 190, 0, 255)),
    n,
    n,
    T.RedFormat,
  )
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
export function mist(scene: T.Scene, noise: T.Texture, clock: { value: number }) {
  const mat = new T.ShaderMaterial({
    uniforms: { noise: { value: noise }, clock, level: { value: 0 } },
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 coord;varying vec3 world;
 void main(){
 vec4 p=instanceMatrix*vec4(position,1.);
 world=p.xyz;coord=uv*2.-1.;
 gl_Position=projectionMatrix*viewMatrix*p;
 }`,
    fragmentShader: `varying vec2 coord;varying vec3 world;
 uniform sampler2D noise;uniform float clock,level;
 void main(){
 vec2 p=world.xy*.071+world.z*.31;
 float a=texture2D(noise,p-vec2(.021,.016)*clock).r;
 float b=texture2D(noise,p*1.8+vec2(.026,-.018)*clock+a*.15).r;
 float density=pow(max(0.,1.-dot(coord,coord)),2.)*smoothstep(.22,.86,a*.56+b*.44);
 float scatter=1.-smoothstep(1.,9.,world.y);
 vec3 tint=mix(vec3(.75,.43,.35),vec3(.98,.12,.11),scatter);
 float fade=smoothstep(1.,6.,distance(cameraPosition,world))*smoothstep(0.,1.,world.y);
 gl_FragColor=vec4(tint,density*level*fade*(.19+.27*scatter)*mix(.53,1.,smoothstep(2.,8.,-world.z)));
 }`,
  })
  mat.forceSinglePass = true
  const banks = new T.InstancedMesh(new T.PlaneGeometry(), mat, 14)
  let i = 0
  for (const sign of [-1, 1]) {
    for (const [x, y, z, w, h] of [
      [13, 2, -11, 18, 8],
      [15, 2.4, -9, 11, 8],
      [8, 2, -12, 19, 7],
      [10, 7, -12, 22, 19],
      [4, 10, -7, 19, 12],
      [11, 5, -4, 17, 11],
      [6, 3, 2, 23, 6],
    ]) {
      banks.setMatrixAt(i++, new T.Matrix4().makeScale(w, h, 1).setPosition(x * sign, y, z))
    }
  }
  scene.add(banks)
  return (strength: number) => {
    banks.visible = strength > 0.001
    mat.uniforms.level.value = strength
  }
}
