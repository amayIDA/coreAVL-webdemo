// Preserve the full stereo mix and measure it before applying the tour volume.
let ctx: AudioContext | undefined,
  master: GainNode,
  meter: AnalyserNode,
  bins: Uint8Array<ArrayBuffer>
let queued: AudioBufferSourceNode | undefined
let starting: Promise<void> | null = null
let active = false
async function start(c: AudioContext) {
  const r = await fetch('/blesksound-event-590789.mp3')
  const buffer = await c.decodeAudioData(await r.arrayBuffer())
  const player = c.createBufferSource()
  player.buffer = buffer
  player.loop = true
  master = c.createGain()
  master.gain.value = 0
  meter = c.createAnalyser()
  meter.fftSize = 512
  bins = new Uint8Array(meter.frequencyBinCount)
  player.connect(meter).connect(master).connect(c.destination)
  queued = player
}
export async function enable(on: boolean) {
  active = on
  if (on) {
    ctx ??= new AudioContext()
    await ctx.resume()
    try {
      await (starting ??= start(ctx))
    } catch (e) {
      starting = null
      active = false
      throw e
    }
  }
  if (!active) silence()
}
let target = 0
export function silence() {
  target = 0
  if (!master || !ctx) return
  master.gain.cancelScheduledValues(ctx.currentTime)
  master.gain.setValueAtTime(0, ctx.currentTime)
}
export function mix(position: number, peak: boolean) {
  if (!ctx || !meter || !active) return 0
  const now = ctx.currentTime
  // Follow the current camera position in both directions, independent of the
  // cumulative power used by the lights. Analyse before gain so visuals stay responsive.
  const volume = peak ? 0.30 : 0.15 * Math.min(1, Math.max(0, position / 41))
  if (queued && volume > 0) {
    queued.start()
    queued = undefined
  }
  if (target !== volume) {
    target = volume
    if (!volume) silence()
    else master.gain.setTargetAtTime(volume, now, peak ? 0.18 : 0.12)
  }
  meter.getByteFrequencyData(bins)
  return Math.max(0, ((bins[1] + bins[2]) / 510 - 0.35) * 1.65)
}

// Reuse the analyser frame read by mix instead of sampling each display separately.
export function spectrum() {
  return active && meter ? bins : undefined
}
