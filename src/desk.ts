import { spectrum } from './audio'
import * as T from 'three'
import { Parts, canvasMap, surface } from './fixtures'

const labels = 'KICK SNARE HATS TOMS BASS LEAD SYNTH KEYS VOX FX AUX MAIN'.split(' ')
const palette = ['#ff1429', '#ff6839', '#ffb49e', '#fff0df', '#ffc371']
function monitor(g: CanvasRenderingContext2D, bank: number, t: number, bass: number) {
  const bins = spectrum()
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  const text = (s: string, x: number, y: number, size = 17, c = '#e9dacc') => {
    g.fillStyle = c
    g.font = '600 ' + size + 'px monospace'
    g.fillText(s, x, y)
  }
  rect(0, 0, 1024, 384, '#110608')
  rect(0, 0, 1024, 45, '#2f1519')
  text('CORE', 18, 31, 25, 'white')
  text('AVL', 84, 31, 25, palette[0])
  text(
    [
      '01   INPUTS     /     STAGE A',
      '02   MASTER     /     PROCESSING',
      '03   OUTPUTS    /     MATRIX',
    ][bank],
    184,
    30,
  )
  text('48 kHz     INT', 795, 29, 16)
  text('LIVE', 954, 29, 16, palette[3])
  for (let j = 0; j < 3; j++) {
    const x = 12 + 336 * j
    rect(x, 58, 326, 167, '#230c0e')
    text(['SPECTRUM', 'PARAMETRIC EQ', 'DYNAMICS'][j], x + 10, 83, 16, palette[bank])
    for (let i = 0; i < 10; i++) rect(x + 11 + i * 33, 96, 1, 115, '#43292b')
    for (let i = 0; i < 5; i++) rect(x + 11, 96 + i * 28, 300, 1, '#43292b')
    if (!j)
      for (let i = 0; i < 60; i++) {
        const y = bins
          ? 3 + bins[Math.round(Math.pow(166, i / 59))] * 0.407
          : 17 +
            58 *
              Math.pow(Math.sin(i * 0.11 + t + bank), 2) *
              (0.6 + 0.4 * Math.sin(i * 2 + t * 6)) +
            32 * bass * (1 - i / 60)
        rect(x + 11 + i * 5, 210 - y, 4, y, i < 20 ? palette[0] : palette[1])
      }
    else {
      g.beginPath()
      for (let i = 0; i <= 300; i++) {
        const y =
          j === 1
            ? 154 +
              50 * Math.exp(-i / 20) +
              Math.sin(i * 0.045 + bank) * 18 -
              24 * Math.exp(-(((i - 190) / 36) ** 2))
            : 208 - Math.min(i, 155) * 0.55 - Math.max(0, i - 155) * 0.14
        g.lineTo(x + 11 + i, y)
        if (i % 60 === 30) rect(x + 7 + i, y - 4, 8, 8, palette[j])
      }
      g.strokeStyle = palette[j]
      g.lineWidth = 3
      g.stroke()
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = 12 + 84 * i,
      col = palette[Math.floor(i / 3)]
    rect(x, 238, 74, 137, '#291013')
    rect(x, 238, 74, 4, col)
    text(labels[i], x + 6, 263, 16)
    const n = bins
      ? Math.round(bins[Math.round(Math.pow(160, i / 11))] / 14.5)
      : Math.round(5 + 8 * bass + 4 * Math.sin(t * 5 + i + bank))
    for (let m = 0; m < 18; m++)
      rect(x + 9, 324 - m * 3, 55, 2, m < n ? (m > 14 ? palette[4] : col) : '#44282b')
    text('-' + (18 - n) + '.0', x + 6, 348, 16, col)
  }
}
export function desk(scene: T.Scene) {
  const group = new T.Group()
  group.position.set(0, 1.11, 13)
  scene.add(group)
  const p = new Parts(group),
    shell = surface(0x21242c, 0.22),
    dark = surface(0x080a0d, 0.1),
    metal = surface(0x89919b, 0.54),
    cap = surface(0xc7cbd4, 0.39)
  const lit = (color: string, map: T.Texture | null = null) =>
    new T.MeshBasicMaterial({ color, map })
  const pads = palette.map((c) => lit(c)),
    screens = [0, 1, 2].map(() => canvasMap(1024, 384))
  const strip = canvasMap(2048, 1536, (g) => {
    g.fillStyle = '#24272e'
    g.fillRect(0, 0, 2048, 1536)
    for (let i = 0; i < 12; i++) {
      const x = 144 + i * 160
      g.fillStyle = '#101219'
      g.fillRect(x - 80, 0, 3, 1520)
      g.font = 'bold 24px monospace'
      g.textAlign = 'center'
      g.fillStyle = '#dae1ed'
      g.fillText(labels[i], x, 592)
      g.fillText(String(i + 1).padStart(2, '0'), x, 1490)
      for (let j = 0; j <= 32; j++) {
        const y = 654 + j * 24
        g.fillRect(x + 18, y, j % 4 ? 13 : 24, 3)
        if (j % 4 === 0) {
          g.font = '17px monospace'
          g.fillText(String(10 - j * 1.25), x + 56, y + 5)
        }
      }
      for (const y of [112, 285]) {
        g.strokeStyle = '#879096'
        g.lineWidth = 4
        g.beginPath()
        g.arc(x, y, 52, 0.76 * Math.PI, 2.24 * Math.PI)
        g.stroke()
      }
    }
  })
  const panel = new T.MeshStandardMaterial({ map: strip.tex, roughness: 0.65, metalness: 0.09 })
  const displays = screens.map((s) => lit('white', s.tex))
  for (let k = 0; k < 3; k++) {
    const cx = (k - 1) * 2.06
    p.box(shell, cx, -0.585, 0, 2.05, 1.15, 1.6, 0.034)
    p.box(dark, cx, -0.01, 0, 2.05, 0.045, 1.6, 0.016)
    p.plane(panel, cx, 0.015, 0.045, 2, 1.42, -Math.PI / 2)
    p.box(dark, cx, 0.38, -0.757, 2.04, 0.804, 0.134, 0.034, -0.25)
    p.plane(displays[k], cx, 0.398, -0.687, 1.944, 0.724, -0.25)
    p.box(shell, cx, 0.003, 0.79, 2.05, 0.08, 0.104, 0.034)
    for (let i = 0; i < 12; i++) {
      const x = cx + (i - 5.5) * 0.15625
      for (let j = 0; j < 2; j++) {
        const z = -0.561 + j * 0.16
        p.cyl(dark, x, 0.025, z, 0.041, 0.019)
        p.cyl(pads[j === 0 ? 0 : 1], x, 0.036, z, 0.034, 0.007)
        p.cyl(shell, x, 0.073, z, 0.032, 0.069)
        p.cyl(dark, x, 0.109, z, 0.028, 0.004)
        const theta = Math.sin(i * 3.7 + j + k) * 2.1
        p.box(
          cap,
          x + 0.017 * Math.sin(theta),
          0.112,
          z - 0.017 * Math.cos(theta),
          0.005,
          0.003,
          0.021,
          0,
          0,
          -theta,
        )
      }
      for (let j = 0; j < 2; j++) {
        p.box(dark, x, 0.024, -0.258 + j * 0.084, 0.114, 0.024, 0.069, 0.008)
        p.box(
          j === 0 ? pads[Math.floor(i / 3)] : i % 5 === 1 ? pads[4] : metal,
          x,
          0.04,
          -0.258 + j * 0.084,
          0.099,
          0.019,
          0.052,
          0.007,
        )
      }
      const z = 0.06 + 0.39 * (0.5 + 0.5 * Math.sin(i * 4.4 + k * 1.36))
      p.box(dark, x, 0.017, 0.296, 0.016, 0.006, 0.716)
      p.box(dark, x, 0.03, z, 0.094, 0.032, 0.122, 0.009)
      p.box(cap, x, 0.047, z, 0.087, 0.025, 0.115, 0.01)
      p.box(dark, x, 0.06, z, 0.085, 0.003, 0.009)
      p.box(pads[Math.floor(i / 3)], x - 0.047, 0.018, 0.044, 0.009, 0.003, 0.137)
    }
  }
  const symbol = canvasMap(256, 256, (g) => {
    g.fillStyle = '#1c0708'
    g.fillRect(0, 0, 256, 256)
    g.lineWidth = 13
    g.strokeStyle = '#ff5b46'
    g.lineCap = 'round'
    g.beginPath()
    g.arc(128, 134, 55, -0.32 * Math.PI, 1.32 * Math.PI)
    g.stroke()
    g.beginPath()
    g.moveTo(128, 60)
    g.lineTo(128, 123)
    g.stroke()
  })
  const button = lit('white', symbol.tex)
  p.cyl(dark, 0, 0.045, 0.794, 0.229, 0.17, 72)
  p.cyl(metal, 0, 0.132, 0.794, 0.193, 0.017, 72)
  p.cyl(pads[0], 0, 0.149, 0.794, 0.171, 0.019, 72)
  p.cyl(dark, 0, 0.164, 0.794, 0.156, 0.014, 72)
  const face = new T.Mesh(new T.CircleGeometry(0.155, 72), button)
  face.rotation.x = -Math.PI / 2
  face.position.set(0, 0.172, 0.794)
  group.add(face)
  p.finish()
  let last = -1
  return (t: number, power: number, bass: number, near: boolean) => {
    const on = T.MathUtils.smoothstep(power, 35, 38)
    displays.forEach((m) => m.color.setScalar(on))
    button.color.setScalar(on)
    pads.forEach((m, i) => m.color.set(palette[i]).multiplyScalar(on * 0.92))
    if (!near || Math.abs(t - last) < 0.066) return
    last = t
    screens.forEach(({ ctx, tex }, i) => {
      monitor(ctx, i, t, bass)
      tex.needsUpdate = true
    })
  }
}

