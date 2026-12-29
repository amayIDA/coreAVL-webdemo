import { mist, densityMap } from './haze'
import { arraySpeakers } from './fixtures'
import { desk } from './desk'
import { towers } from './towers'
import * as T from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { createCinema } from './cinema'
import { mix } from './audio'
type Item = { obj: T.Object3D; base: T.Vector3; turn: T.Euler }
const sat = (v: number) => Math.max(0, Math.min(1, v))
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const state = (obj: T.Object3D): Item => ({
  obj,
  base: obj.position.clone(),
  turn: obj.rotation.clone(),
})
export type Controls = {
  time: number
  power: number
  paused: boolean
  show: boolean
  visible: boolean
  x: number
  y: number
  drag: number
  reduced: boolean
}
const ivory = 0xffe1cd,
  scarlet = 0xff1429

function beam(color: number, length: number, noise: T.Texture, clock: { value: number }) {
  const geom = new T.CylinderGeometry(0.103, length * 0.04, length, 48, 1, true)
  geom.translate(0, -length * 0.5 - 0.34, 0)
  const mat = new T.ShaderMaterial({
    uniforms: {
      noise: { value: noise },
      clock,
      col: { value: new T.Color(color) },
      level: { value: 0 },
    },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying vec3 pos; varying float falloff; varying float edge; void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);falloff=uv.y;pos=(modelMatrix*vec4(position,1.)).xyz;
    vec3 viewN=normalize(normalMatrix*normal);
    vec3 axis=normalize(normalMatrix*vec3(0.,1.,0.));
    vec3 view=normalize(-v.xyz);
    edge=abs(dot(normalize(viewN-axis*dot(viewN,axis)),normalize(view-axis*dot(view,axis))));
    gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec3 pos;uniform sampler2D noise;uniform float clock;uniform vec3 col; uniform float level;varying float falloff;varying float edge;
   void main(){float e=max(edge,.0);
   float smoke=texture2D(noise,(pos.xy+pos.z*.38)*.14-vec2(.029,.02)*clock).r;
   float a=(pow(e,2.8)*.64+pow(e,12.)*.50)*pow(falloff,1.29);
   gl_FragColor=vec4(mix(col,vec3(1.),.24*pow(falloff,9.)),level*a*(.145+.33*smoke));}`,
  })
  mat.forceSinglePass = true
  return new T.Mesh(geom, mat)
}

export async function createVenue(
  canvas: HTMLCanvasElement,
  cinemaHost: HTMLDivElement,
  c: Controls,
  report: (n: number) => void,
) {
  const mobile = matchMedia('(pointer: coarse)').matches
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !mobile,
    powerPreference: 'high-performance',
    alpha: false,
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(50, 1, 0.06, 110)
  const [model, logo, path] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/arena.glb', (e) =>
      report(Math.min(0.91, (e.loaded / (e.total || 17206772)) * 0.91)),
    ),
    new T.ImageLoader().loadAsync('/logo.svg'),
    fetch('/path.json').then((r) => r.json() as Promise<number[][]>),
  ])
  // The portrait panels share a GLB material but have three different proportions.
  const displays = new Map<number, T.CanvasTexture>()
  function screen(aspect: number) {
    if (displays.has(aspect)) return displays.get(aspect)!
    const wide = aspect > 1
    const panel = document.createElement('canvas')
    const w = panel.width = wide ? 2048 : 512
    const h = panel.height = Math.round(w / aspect)
    const g = panel.getContext('2d')!
    const wash = g.createLinearGradient(0, 0, 0, h)
    wash.addColorStop(0, '#090305')
    wash.addColorStop(.76, '#600714')
    wash.addColorStop(1, '#140206')
    g.fillStyle = wash
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = i % 7 ? '#ff233d99' : '#ffbc8799'
      g.beginPath()
      for (let x = 0; x <= w; x += 2) {
        const u = x / w
        g.lineTo(x, h * (.70 + i * .002 + .065 * Math.sin(12*u + i*.03) + .03 * Math.cos(26*u)))
      }
      g.stroke()
    }
    const size = wide ? w * .38 : w * .86
    const logoHeight = size * logo.naturalHeight / logo.naturalWidth
    g.drawImage(logo, (w - size) / 2, h * .36 - logoHeight / 2, size, logoHeight)
    const texture = new T.CanvasTexture(panel)
    texture.flipY = false
    texture.colorSpace = T.SRGBColorSpace
    displays.set(aspect, texture)
    return texture
  }
  const root = model.scene
  scene.add(root)
  scene.background = new T.Color(0x090405)
  const fog = new T.FogExp2(0x19070a, 0.019)
  scene.fog = fog
  const light = new T.HemisphereLight(0xffede3, 0x503039, 1.2),
    key = new T.DirectionalLight(ivory, 2)
  key.position.set(-8, 14, -10)
  scene.add(light, key)
  const points = [
    [-7, 5, -10],
    [7, 5, -10],
    [-23, 5, -5],
    [-23, 5, 7],
    [-12, 4, 14],
    [0, 3, 13],
    [3, 4, 1],
    [-11, 8, -8],
  ].map((p, i) => {
    const l = new T.PointLight(i % 2 ? ivory : scarlet, 0, 19, 1.64)
    l.position.fromArray(p)
    scene.add(l)
    return l
  })
  const pans: Item[] = [],
    tilts: Item[] = [],
    joints: Item[] = [],
    tiles: T.Mesh[] = [],
    woofers: Item[] = []
  const winches: { orb: T.Object3D; wire: T.Object3D; drop: number; x: number; z: number }[] = []
  const shafts: ReturnType<typeof beam>[] = []
  const lights = new Map<T.MeshStandardMaterial, { level: number; at: number }>()
  const groups = new Map<string, T.MeshStandardMaterial>()
  const all = new Map<string, T.Mesh[]>()
  const motionGroups = new Map<string, T.Mesh[]>()
  const moving: { batch: T.InstancedMesh; meshes: T.Mesh[] }[] = []
  const time = { value: 0 },
    dance = { value: 0 },
    beat = { value: 0 }
  const noise = densityMap(),
    updateMist = mist(scene, noise, time)
  const fans: T.InstancedMesh[] = []
  const dynamic = /^(Robot|Motorized|Winch|Wash|Optical|Touch|Driver)/
  const obsolete: T.Object3D[] = []
  root.traverse((o) => {
    // Keep both relay cabinets parallel to the stage wall. Their exported
    // outward yaw compresses the logo at the edges of the wide show shot.
    if (o.name.startsWith('Relay_screen') && o.children.length) o.rotation.y = 0
    if (
      /^(Line_array|Rigging|Matrix_|Actuator|Monitor|Track|Key|Pot|Fader|Master_|Surface|Road_case)/.test(
        o.name,
      )
    )
      obsolete.push(o)
  })
  obsolete.forEach((o) => o.removeFromParent())
  arraySpeakers(scene)
  const updateDesk = desk(scene),
    updateTowers = towers(scene)
  const sphere = new T.SphereGeometry(0.5, 48, 32)
  const diffusion = new T.ShaderMaterial({
    uniforms: { on: { value: 0 }, clock: time },
    vertexShader: `varying vec3 N,V;varying float seed;
   void main(){
    mat4 mv=modelViewMatrix*instanceMatrix;
    vec4 v=mv*vec4(position,1.);
    V=-v.xyz;N=mat3(mv)*normal;
    seed=dot(instanceMatrix[3].xz,vec2(.75,.51));
    gl_Position=projectionMatrix*v;
   }`,
    fragmentShader: `varying vec3 N,V;varying float seed;uniform float on,clock;
   void main(){
    vec3 n=normalize(N),v=normalize(V);
    float facing=max(0.,dot(n,v));
    vec3 tint=mix(vec3(1.,.014,.028),vec3(1.,.72,.49),smoothstep(.3,1.,sin(seed+clock*1.32)));
    float bulb=.26+.59*pow(facing,1.7)+.15*n.y;
    float edge=pow(1.-facing,3.);
    float reflection=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.6,.72,.35)))),29.);
    vec3 col=tint*bulb+edge*vec3(.58,.14,.09)+reflection*.45;
    gl_FragColor=vec4(col*on+vec3(.018,.005,.006)*bulb,1.);
    #include <colorspace_fragment>
   }`,
  })
  root.updateMatrixWorld(true)
  root.traverse((o) => {
    const name = o.name

    if (name.startsWith('Wash_pan')) pans.push(state(o))
    if (name.startsWith('Optical_tilt')) {
      tilts.push(state(o))
      const s = beam(
        tilts.length % 3 === 0 ? scarlet : ivory,
        o.parent!.position.y > 13 ? 26 : 14,
        noise,
        time,
      )
      shafts.push(s)
      o.add(s)
    }
    if (name.startsWith('Winch_')) {
      const orb = o.children.find((ch) => ch.name.startsWith('Diffuser'))!,
        wire = o.children.find((ch) => ch.name.startsWith('Suspension'))!
      if (orb && wire)
        winches.push({ orb, wire, drop: orb.position.y, x: o.position.x, z: o.position.z })
    }
    if (name.startsWith('Robot_joint')) joints.push(state(o))
    // Seat the wrist inside the 18 cm housing, behind the LED face.
    if (o.parent?.name.startsWith('Motorized_wrist') && name.startsWith('Robot_display')) {
      o.translateZ(0.15)
    }
    if (name.startsWith('Driver')) woofers.push(state(o))
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return
    if (name.startsWith('Diffuser')) {
      o.geometry = sphere
      o.material = diffusion
      const key = 'opal'
      if (!motionGroups.has(key)) motionGroups.set(key, [])
      motionGroups.get(key)!.push(o)
      return
    }
    let mat = o.material as T.MeshStandardMaterial
    if (name === 'Arena_slab') {
      mat = o.material = mat.clone()
      mat.color.setHex(0x20181a)
      mat.roughness = 0.48
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.grain = { value: noise }
        shader.vertexShader =
          'varying vec3 floorPos;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n floorPos=(modelMatrix*vec4(position,1.)).xyz;',
          )
        shader.fragmentShader =
          'uniform sampler2D grain;varying vec3 floorPos;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
           float edge=1.-smoothstep(9.,11.,abs(floorPos.x));
           float depth=1.-smoothstep(9.,11.,abs(floorPos.z));
           float grainLevel=texture2D(grain,floorPos.xz*vec2(1.5,.35)).r;
           outgoingLight*=(.09+.16*grainLevel)*(1.-.83*edge*depth);
           #include <opaque_fragment>
         `,
          )
      }
    }
    if (name.startsWith('Touch_tile')) {
      mat = o.material = mat.clone()
      tiles.push(o)
      mat.emissive.setHex(scarlet)
      mat.emissiveIntensity = 0
      return
    }
    if (mat.emissive.getHex() !== 0) {
      const at = /^(Main_LED|Relay|Booth|Halo_tile|Gallery)/.test(name)
        ? 27
        : /^(Projection|Scan|Floor_guide)/.test(name)
          ? 31
          : /^Robot/.test(name)
            ? 20
            : 3
      const aspect = mat.emissiveMap && mat.name.startsWith('Core') ? o.scale.x / o.scale.y : 0
      const id = `${mat.uuid}:${at}:${aspect}`
      if (!groups.has(id)) {
        const lamp = mat.clone()
        if (aspect) {
          lamp.emissiveMap = screen(aspect)
          if (lamp.map) lamp.map = lamp.emissiveMap
        } else if (lamp.emissiveMap) lamp.emissive.setHex(0xff3526)
        else if (lamp.emissive.b > lamp.emissive.r) {
          lamp.emissive.setHex(lamp.name === 'Ice' ? ivory : scarlet)
          lamp.color.setHex(0x351014)
        }
        groups.set(id, lamp)
      }
      mat = o.material = groups.get(id)!
      if (!lights.has(mat)) lights.set(mat, { level: Math.min(2.6, mat.emissiveIntensity), at })
    }
    let ancestor: T.Object3D | null = o
    while (ancestor && ancestor !== root) {
      if (dynamic.test(ancestor.name)) {
        const id = o.geometry.uuid + mat.uuid
        if (!motionGroups.has(id)) motionGroups.set(id, [])
        motionGroups.get(id)!.push(o)
        return
      }
      ancestor = ancestor.parent
    }
    const tag = (name.startsWith('Fan_') ? 'fan' : 'fixed') + o.geometry.uuid + mat.uuid
    if (!all.has(tag)) all.set(tag, [])
    all.get(tag)!.push(o)
  })
  // Keep the original pivot hierarchy as the controller and draw repeated parts in batches.
  for (const meshes of motionGroups.values()) {
    if (meshes.length < 3) continue
    const batch = new T.InstancedMesh(meshes[0].geometry, meshes[0].material, meshes.length)
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batch.frustumCulled = false
    meshes.forEach((o) => {
      o.visible = false
    })
    scene.add(batch)
    moving.push({ batch, meshes })
  }
  // Static repeated fixtures and crowd meshes share draw calls. Handle reflections
  // separately to avoid inverting face winding on mirrored attendees.
  for (const [tag, items] of all) {
    if (items.length < 2) continue
    const isFan = tag.startsWith('fan')
    let mat = items[0].material as T.MeshStandardMaterial
    if (isFan) {
      mat = new T.MeshStandardMaterial({
        map: mat.map,
        color: 0x939ea6,
        roughness: 0.93,
        metalness: 0,
        side: T.FrontSide,
      })
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, { uTime: time, uDance: dance, uBeat: beat })
        shader.fragmentShader =
          'uniform float uTime,uBeat;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
          float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
          float wash=pow(.5+.5*sin(vViewPosition.x*.95+vViewPosition.z*.55+uTime*2.2),4.);
          outgoingLight*=.53+.64*wash;
          outgoingLight+=vec3(.9,.07,.04)*rim*(.13+wash*.74)*(.55+.65*uBeat)*smoothstep(-.35,.8,normal.y);
          #include <opaque_fragment>
        `,
          )
        shader.vertexShader =
          'uniform float uTime,uDance,uBeat;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
          vec3 transformed=position;
          #ifdef USE_INSTANCING
          float phase=dot(instanceMatrix[3].xz,vec2(23.4,16.6));
          float seed=fract(sin(phase)*1926.21);
          float tempo=uTime*6.283185;
          float rate=mix(.5,1.,step(.42,seed));
          float groove=tempo*rate+phase;
          float pulse=sin(tempo*2.+sin(phase)*1.35);
          float energy=uDance*(.34+.66*seed)*(.83+.17*sin(tempo*.25+phase));
          float hip=smoothstep(.06,.72,position.y);
          float chest=smoothstep(.48,.88,position.y);
          float neck=smoothstep(.81,.99,position.y);
          float twist=energy*chest*.42*sin(groove+.75);
          float ct=cos(twist),st=sin(twist);
          transformed.xz=mat2(ct,-st,st,ct)*position.xz;
          transformed.x+=hip*(.012+.107*energy)*sin(groove)+neck*.018*energy*sin(tempo*2.+phase);
          transformed.z+=energy*(chest*.061*sin(groove+.6)+neck*.032*pulse);
          float rise=max(0.,pulse-.25);
          transformed.y+=energy*(.128*rise*rise*step(.61,seed)-hip*.078*(.5-.5*pulse));
          float arm=max(smoothstep(.99,1.14,position.y),smoothstep(.084,.156,abs(position.x))*smoothstep(.56,.91,position.y));
          float wave=groove+sign(position.x)*1.2;
          transformed.x+=arm*energy*.112*sin(wave);
          transformed.z+=arm*energy*.108*cos(wave);
          transformed.y+=arm*energy*(.087*sin(wave+.9)+.046*uBeat);
          #endif`,
          )
      }
    }
    const wings = isFan ? items.filter((o) => Math.abs(o.matrixWorld.elements[12]) < 3.8) : []
    const batch = new T.InstancedMesh(items[0].geometry, mat, items.length + wings.length)
    wings.forEach((o, j) => {
      const world = o.matrixWorld.clone()
      if (world.determinant() < 0) world.scale(v3(-1, 1, 1))
      world.elements[12] += Math.sign(world.elements[12] || 1) * 10.58
      world.elements[14] *= -0.96
      batch.setMatrixAt(items.length + j, world)
      batch.setColorAt(
        items.length + j,
        new T.Color().fromArray(o.userData.tint || [1, 1, 1]).multiplyScalar(0.68),
      )
    })
    items.forEach((o, i) => {
      const world = o.matrixWorld.clone()
      if (isFan && world.determinant() < 0) world.scale(v3(-1, 1, 1))
      batch.setMatrixAt(i, world)
      if (isFan) batch.setColorAt(i, new T.Color().fromArray(o.userData.tint || [1, 1, 1]))
      o.removeFromParent()
    })
    scene.add(batch)
    if (isFan) fans.push(batch)
  }
  const hazeTexture = document.createElement('canvas')
  hazeTexture.width = 256
  hazeTexture.height = 256
  const ctx = hazeTexture.getContext('2d')!
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.13, '#fff9')
  grad.addColorStop(0.4, '#fff3')
  grad.addColorStop(1, '#fff0')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  const map = new T.CanvasTexture(hazeTexture)
  const glows: { orb: T.Sprite; at: number; strength: number }[] = []
  function bloom(
    parent: T.Object3D,
    at: number,
    p: T.Vector3,
    w: number,
    h: number,
    strength: number,
    col: number,
  ) {
    const orb = new T.Sprite(
      new T.SpriteMaterial({
        map,
        transparent: true,
        color: col,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    orb.position.copy(p)
    orb.scale.set(w, h, 1)
    parent.add(orb)
    glows.push({ orb, at, strength })
  }
  tilts.forEach(({ obj }, i) =>
    bloom(obj, 4, v3(0, -0.41, 0), 2.1, 2.1, 0.96, i % 3 === 0 ? scarlet : ivory),
  )
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++)
      bloom(scene, 5, v3(side * (10 + j * 1.48), 2, -11.3), 1.15, 6, 0.54, scarlet)
    bloom(scene, 5, v3(14 * side, 2, -11), 13, 5, 0.67, scarlet)
    bloom(scene, 5, v3(12 * side, 2, -11), 4, 3, 0.72, ivory)
    bloom(scene, 27, v3(5 * side, 3, -14), 12, 6, 0.27, scarlet)
    bloom(scene, 9, v3(9 * side, 8, -10), 10, 15, 0.12, ivory)
  }
  const uplights = [] as ReturnType<typeof beam>[]
  for (const side of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const fixture = beam(k === 1 ? 0xff2736 : 0xfff4eb, 19, noise, time)
      fixture.position.set(side * (11.1 + k * 1.59), 0.7, -11.76)
      fixture.rotation.order = 'ZXY'
      fixture.rotation.x = -0.27
      scene.add(fixture)
      bloom(scene, 36, fixture.position.clone(), 2.5, 2.5, 0.86, ivory)
      uplights.push(fixture)
    }
  const sparks = new T.BufferGeometry()
  const pos = new Float32Array(1800 * 3)
  const field = new T.Points(
    sparks,
    new T.PointsMaterial({
      map,
      size: 0.062,
      color: scarlet,
      transparent: true,
      opacity: 0.8,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sparks.setAttribute('position', new T.BufferAttribute(pos, 3))
  field.frustumCulled = false
  scene.add(field)
  let pixelBudget = mobile ? 850000 : 1900000
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5, Math.sqrt(pixelBudget / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  size()
  // Mobile browser chrome animates the viewport height during a swipe.
  // Let CSS fill the viewport while it moves, then resize the GPU buffer once.
  let resizeTimer = 0
  const resize = () => {
    clearTimeout(resizeTimer)
    if (mobile) resizeTimer = window.setTimeout(size, 130)
    else size()
  }
  window.addEventListener('resize', resize)
  const target = v3()
  function updateCamera(t: number) {
    const ft = Math.max(0, Math.min(path.length - 1, t * 24)),
      index = Math.floor(ft),
      a = path[index],
      b = path[Math.min(index + 1, path.length - 1)]
    const p = (j: number) => T.MathUtils.lerp(a[j], b[j], ft - index)
    camera.position.set(p(0), p(2), -p(1))
    target.set(p(3), p(5), -p(4))
    const gallery = 1 - T.MathUtils.smoothstep(Math.abs(t - 29), 0, 3.4)
    camera.position.z -= gallery * 0.86
    target.y -= gallery * 0.37
    target.x -= gallery * 2.39
    camera.position.x -= gallery * 1.45
    camera.position.y -=
      2.2 * T.MathUtils.smoothstep(t, 42, 45) * (1 - T.MathUtils.smoothstep(t, 45, 50))
    camera.lookAt(target)
    camera.fov = T.MathUtils.clamp(
      (2 * Math.atan(Math.tan((p(6) * Math.PI) / 360) / Math.max(1.08, camera.aspect)) * 180) /
        Math.PI,
      32,
      88,
    )
    camera.updateProjectionMatrix()
  }
  updateCamera(0)
  const cinema = createCinema(cinemaHost, c)
  report(0.95)
  try {
    await renderer.compileAsync(scene, camera)
  } catch (error) {
    cinema.dispose()
    clearTimeout(resizeTimer)
    window.removeEventListener('resize', resize)
    renderer.dispose()
    throw error
  }
  let raf = 0,
    prev = 0,
    elapsed = 0,
    power = 0,
    amount = 0,
    slow = 0
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    if (!c.visible) {
      cinema.update(0)
      power = 0
      amount = 0
      return
    }
    if (document.hidden || c.paused) {
      cinema.update(0)
      return
    }
    const delta = (now - prev) / 1000
    const dt = Math.min(0.08, delta)
    prev = now
    elapsed += dt
    const t = c.time
    power = T.MathUtils.damp(power, c.power, 5, dt)
    amount = T.MathUtils.damp(amount, c.show ? 1 : 0, 4, dt)
    const loudness = mix(t, c.show)
    // Keep the music and lighting clock moving under the pre-rendered shots.
    if (cinema.update(dt)) return
    if (delta > 0.044 && delta < 0.4) slow++
    else slow = Math.max(0, slow - 1)
    if (slow > 36 && renderer.getPixelRatio() > 0.8 && pixelBudget > 350000) {
      pixelBudget = Math.max(350000, canvas.width * canvas.height * .72)
      size()
      slow = 0
    }
    const a = c.reduced ? 0 : elapsed
    updateCamera(t)
    const bass = c.reduced ? 0 : loudness > 0 ? loudness : 0.48 + 0.45 * Math.cos(4 * Math.PI * a)
    time.value = a
    beat.value = bass
    dance.value = amount
    const level = 0.08 + 0.55 * sat(power / 9) + amount * 0.37
    updateMist(sat((power - 3) / 6) * (0.28 + 0.52 * amount + 0.15 * bass))
    light.intensity = level * 1.39
    key.intensity = level * 2.85
    fog.color.setRGB(0.029 * level, 0.004 * level, 0.006 * level)
    points.forEach(
      (l, i) =>
        (l.intensity =
          (i < 2 ? 91 : i === 6 ? 38 : i === 5 ? 11 : 70) * level * (0.8 + bass * 0.24)),
    )
    lights.forEach(
      ({ level, at }, m) =>
        (m.emissiveIntensity =
          level * sat((power - at + 1.5) / 3) * (0.63 + amount * 0.35 + bass * 0.12)),
    )
    fans.forEach((f) => (f.visible = c.show))
    glows.forEach(({ orb, at, strength }) => {
      orb.visible = power > at
      orb.material.opacity = sat(power - at) * strength * (0.77 + 0.2 * bass + 0.15 * amount)
    })
    shafts.forEach((s, i) => {
      const on = sat((power - 2 - (i % 7) * 0.57) / 2)
      s.visible = on > 0.01
      s.material.uniforms.level.value = on * (0.56 + amount * 0.41 + bass * 0.22)
    })
    uplights.forEach((beam, i) => {
      beam.visible = amount > 0.01
      beam.rotation.z =
        Math.PI +
        Math.sign(beam.position.x) * (0.47 - (i % 3) * 0.36 + 0.32 * Math.sin(a * 1.51 + i * 0.46))
      beam.material.uniforms.level.value = amount * (0.51 + 0.57 * bass)
    })
    pans.forEach(
      ({ obj, turn }, i) =>
        (obj.rotation.y = turn.y + (0.18 + 0.3 * amount) * Math.sin(a * 1.21 + i * 0.57)),
    )
    tilts.forEach(
      ({ obj, turn }, i) => (obj.rotation.x = turn.x + 0.125 * Math.sin(a * 1.42 + i * 0.36)),
    )
    woofers.forEach(({ obj, base }) => (obj.position.z = base.z + 0.029 * bass * sat(power - 10)))
    winches.forEach(({ orb, wire, drop, x, z }) => {
      const height =
        drop +
        sat(power - 13) *
          (0.53 * Math.sin(a * 1.75 + x * 0.76 - z * 0.54) + c.x * Math.cos(z * 0.71) + c.y * 0.71)
      orb.position.y = height
      wire.position.y = height * 0.5
      wire.scale.y = -height
    })
    joints.forEach(
      ({ obj, turn }, i) =>
        (obj.rotation.z =
          turn.z +
          sat(power - 19) *
            (i % 3 === 2 ? -1 : 0.5) *
            (0.32 * Math.sin(a + i * 0.5) + c.drag * 0.7)),
    )
    updateDesk(a, power, bass, t > 34 && t < 45)
    updateTowers(a, power, c.drag)
    diffusion.uniforms.on.value = sat((power - 13) * 0.65)
    tiles.forEach(
      (o, i) =>
        ((o.material as T.MeshStandardMaterial).emissiveIntensity =
          sat(power - 31) *
          (0.1 + Math.pow(0.5 + 0.5 * Math.sin(a * 3 + i * 0.46 + c.x * 4), 5) * 1.4)),
    )
    field.visible = power > 30
    if (field.visible) {
      for (let i = 0; i < pos.length; i += 3) {
        let x = (i * 0.017) % 9
        pos[i] = -13.5 + x
        pos[i + 1] = 1.6 + Math.sin(x * 1.3 + a + i * 0.003) * 0.55 + Math.sin(i) * 0.58 - c.y
        pos[i + 2] = 13.5 + 2.3 * Math.cos(i * 0.31 + a * 0.36) + c.x * 0.86
      }
      sparks.attributes.position.needsUpdate = true
    }
    root.updateMatrixWorld()
    for (const { batch, meshes } of moving) {
      meshes.forEach((o, i) => batch.setMatrixAt(i, o.matrixWorld))
      batch.instanceMatrix.needsUpdate = true
    }
    renderer.render(scene, camera)
  }
  tick(performance.now())
  return () => {
    cancelAnimationFrame(raf)
    clearTimeout(resizeTimer)
    window.removeEventListener('resize', resize)
    displays.forEach((texture) => texture.dispose())
    cinema.dispose()
    renderer.dispose()
  }
}
