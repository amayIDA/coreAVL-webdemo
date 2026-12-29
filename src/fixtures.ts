import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Model in metres. Details with the same material and topology share a single draw.
export class Parts {
  private batches = new Map<
    string,
    { geometry: T.BufferGeometry; material: T.Material; instances: T.Matrix4[] }
  >()
  private dummy = new T.Object3D()
  constructor(public group: T.Group) {}
  put(
    key: string,
    make: () => T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const id = key + ':' + material.uuid
    let entry = this.batches.get(id)
    if (!entry) {
      entry = { geometry: make(), material, instances: [] }
      this.batches.set(id, entry)
    }
    const ob = this.dummy
    ob.position.set(x, y, z)
    ob.scale.set(w, h, d)
    ob.rotation.set(rx, ry, rz, 'YXZ')
    ob.updateMatrix()
    entry.instances.push(ob.matrix.clone())
  }
  box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (r > 0)
      this.put(
        [w, h, d, r].join('/'),
        () => new RoundedBoxGeometry(w, h, d, 2, r),
        m,
        x,
        y,
        z,
        1,
        1,
        1,
        rx,
        ry,
        rz,
      )
    else this.put('box', () => new T.BoxGeometry(), m, x, y, z, w, h, d, rx, ry, rz)
  }
  cyl(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    n = 24,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    this.put(
      'cylinder' + n,
      () => new T.CylinderGeometry(1, 1, 1, n),
      m,
      x,
      y,
      z,
      r,
      h,
      r,
      rx,
      ry,
      rz,
    )
  }
  plane(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    this.put('plane', () => new T.PlaneGeometry(), m, x, y, z, w, h, 1, rx, ry, rz)
  }
  finish() {
    for (const { geometry, material, instances } of this.batches.values()) {
      const mesh = new T.InstancedMesh(geometry, material, instances.length)
      instances.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
      this.group.add(mesh)
    }
  }
}
export function surface(color: number, metalness = 0.4, roughness = 0.45) {
  return new T.MeshStandardMaterial({ color, metalness, roughness })
}
export function canvasMap(w: number, h: number, paint?: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  paint?.(ctx)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return { ctx, tex }
}
export function arraySpeakers(scene: T.Scene) {
  const shell = surface(0x20252c, 0.24, 0.69),
    steel = surface(0x515862, 0.67, 0.33),
    trim = surface(0x0a0c10, 0.24, 0.55)
  const { tex } = canvasMap(1536, 432, (g) => {
    g.fillStyle = '#08090c'
    g.fillRect(0, 0, 1536, 432)
    for (const cx of [247, 1289]) {
      const grad = g.createRadialGradient(cx, 216, 2, cx, 216, 209)
      for (const [t, col] of [
        [0, '#0d0e0f'],
        [0.28, '#21262c'],
        [0.32, '#070a0e'],
        [0.75, '#292b32'],
        [0.83, '#07090c'],
        [0.9, '#262830'],
        [1, '#050607'],
      ] as const)
        grad.addColorStop(t, col)
      g.fillStyle = grad
      g.fillRect(cx - 210, 0, 420, 432)
    }
    for (const x of [510, 562, 614, 666, 862, 914, 966, 1018]) {
      g.fillStyle = '#282932'
      g.fillRect(x, 44, 10, 344)
    }
    const plate = document.createElement('canvas')
    plate.width = 1536
    plate.height = 432
    const a = plate.getContext('2d')!
    const metal = a.createLinearGradient(0, 0, 0, 432)
    metal.addColorStop(0, '#69717c')
    metal.addColorStop(0.04, '#3e424a')
    metal.addColorStop(0.65, '#262a30')
    metal.addColorStop(1, '#101216')
    a.fillStyle = metal
    a.fillRect(0, 0, 1536, 432)
    a.globalCompositeOperation = 'destination-out'
    a.beginPath()
    for (let j = 0; j < 48; j++)
      for (let i = 0; i < 139; i++) {
        const x = 10 + i * 11 + (j % 2) * 5.5,
          y = 6 + j * 9
        a.moveTo(x + 4.25, y)
        a.arc(x, y, 4.25, 0, Math.PI * 2)
      }
    a.fill()
    g.drawImage(plate, 0, 0)
    g.fillStyle = '#0b0d0f'
    g.fillRect(689, 325, 158, 63)
    g.font = 'bold 38px Arial'
    g.fillStyle = '#dce2e4'
    g.textAlign = 'center'
    g.fillText('CORE', 768, 371)
    for (const x of [21, 1515])
      for (const y of [28, 215, 404]) {
        g.fillStyle = '#000'
        g.beginPath()
        g.arc(x, y, 8, 0, 7)
        g.fill()
        g.fillStyle = '#73747a'
        g.fillRect(x - 4, y - 4, 8, 3)
      }
  })
  const grille = new T.MeshStandardMaterial({
    color: 0xbfc6d4,
    map: tex,
    roughness: 0.58,
    metalness: 0.28,
  })
  for (const sign of [-1, 1]) {
    const group = new T.Group()
    scene.add(group)
    group.name = 'Suspended PA ' + sign
    group.position.set(sign * 12.3, 13.65, -10.92)
    group.rotation.y = -0.11 * sign
    const a = new Parts(group)
    a.box(steel, 0, -0.05, 0, 1.62, 0.1, 1.02, 0.019)
    for (const i of [-1, 1])
      for (const k of [-1, 1])
        a.cyl(trim, 0.64 * i, 0.26, 0.28 * k, 0.025, 0.66, 10, -0.38, 0, 0.12 * i)
    let y = -0.13,
      z = 0
    for (let j = 0; j < 13; j++) {
      const angle = 0.012 * j + 0.005 * j * j,
        cos = Math.cos(angle),
        sin = Math.sin(angle)
      const cy = y - 0.253 * cos,
        cz = z - 0.253 * sin
      const pt = (dy: number, dz: number): [number, number] => [
        cy + dy * cos - dz * sin,
        cz + dy * sin + dz * cos,
      ]
      a.box(shell, 0, cy, cz, 1.55, 0.485, 0.92, 0.024, angle)
      a.box(trim, 0, ...pt(0, 0.46), 1.505, 0.448, 0.04, 0.014, angle)
      a.plane(grille, 0, ...pt(0, 0.481), 1.447, 0.407, angle)
      for (const side of [-1, 1]) {
        a.box(steel, 0.778 * side, ...pt(0, -0.29), 0.027, 0.452, 0.184, 0.01, angle)
        a.box(trim, 0.78 * side, ...pt(0, 0.08), 0.034, 0.158, 0.32, 0.012, angle)
        a.box(steel, 0.804 * side, ...pt(0, 0.08), 0.018, 0.042, 0.3, 0, angle)
        for (const dy of [-0.16, 0.16])
          a.cyl(steel, 0.798 * side, ...pt(dy, -0.29), 0.035, 0.027, 12, angle, 0, Math.PI / 2)
        a.box(steel, 0.748 * side, ...pt(-0.226, 0.32), 0.037, 0.08, 0.21, 0, angle)
      }
      y -= 0.508 * cos
      z -= 0.508 * sin
    }
    a.finish()
  }
}
