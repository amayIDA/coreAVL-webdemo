import { useEffect, useRef } from 'react'

// A full-screen triangle and five tapered ribbons. The slow oscillators stand
// in for frequency bands, so the intro never needs an audio source.
const vertex = `#version 300 es
out vec2 uv;
void main(){
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2. - 1., 0., 1.);
}`
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 pixel;
uniform float t, reveal;
uniform vec2 resolution;

vec3 wave(float freq, float speed, float amp, float phase, vec3 tint) {
  float x = uv.x;
  float taper = smoothstep(0., .105, reveal - x);
  float envelope = sin(x * 3.141593) * mix(taper, 1., smoothstep(.90, 1., reveal));
  float angle = x * freq * clamp(resolution.x / resolution.y * .45, 1., 1.6) - t * speed + phase;
  float boost = smoothstep(1.5, 3., resolution.x / resolution.y);
  float y = .5 + (1. + .39 * boost) * envelope * (amp * sin(angle) + .035 * sin(2. * angle + t));
  float d = uv.y - y;
  float edge = max(fwidth(d), 1. / resolution.y);
  float core = 1. - smoothstep(0., 1.7 * edge, abs(d));
  float body = exp(-abs(d) * (d > 0. ? 110. : 12.));
  float glow = exp(-abs(d) * 17.);
  float thread = .5 + .5 * cos(320. * d + 6. * x);
  return envelope * (tint * (.68 * body + .32 * glow + .09 * thread * body)
    + core * (tint + vec3(.32,.16,.10)));
}
void main(){
  float bass = .15 + .05 * sin(t * .89);
  float mid = .12 + .045 * cos(t * 1.22);
  float high = .21 + .065 * sin(t * .72 + 1.);
  vec3 color = wave(3., 1.1, bass, 1., vec3(.46,.012,.045));
  color += wave(8., 1.36, mid, .6, vec3(.72,.016,.065));
  color += wave(4., 1.54, high, 2.4, vec3(1.,.045,.085));
  color += wave(8., 1.87, bass * .45, 3., vec3(.92,.12,.045));
  color += wave(11., 2.25, mid * .63, .2, vec3(.83,.035,.09));
  float tip = length((uv - vec2(reveal, .5)) * resolution / resolution.y);
  color += vec3(1., .18, .09) * exp(-tip * 75.) * smoothstep(0., .04, reveal)
    * (1. - smoothstep(.95, 1., reveal));
  pixel = vec4(color, 1.);
}`

export function Ribbons({ reduced, progress }: { reduced: boolean; progress: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const amount = useRef(progress)
  useEffect(() => { amount.current = progress }, [progress])
  useEffect(() => {
    const canvas = ref.current!
    const gl = canvas.getContext('webgl2', { alpha: false, depth: false })
    if (!gl) return
    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn(gl.getProgramInfoLog(program))
      gl.deleteProgram(program)
      return
    }
    gl.useProgram(program)
    const time = gl.getUniformLocation(program, 't')
    const reveal = gl.getUniformLocation(program, 'reveal')
    const resolution = gl.getUniformLocation(program, 'resolution')
    let frame = 0
    const start = performance.now()
    function draw(now: number) {
      gl!.uniform1f(reveal, reduced ? 1 : amount.current)
      gl!.uniform1f(time, reduced ? .5 : (now - start) / 1000)
      gl!.drawArrays(gl!.TRIANGLES, 0, 3)
      if (!reduced) frame = requestAnimationFrame(draw)
    }
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, 2, 2200 / canvas.clientWidth)
      canvas.width = Math.round(canvas.clientWidth * ratio)
      canvas.height = Math.round(canvas.clientHeight * ratio)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(resolution, canvas.width, canvas.height)
      cancelAnimationFrame(frame)
      draw(performance.now())
    })
    resize.observe(canvas)
    return () => {
      resize.disconnect()
      cancelAnimationFrame(frame)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [reduced])
  return <canvas ref={ref} className="ribbons" aria-hidden
    style={reduced ? { clipPath: `inset(0 ${(1 - progress) * 100}% 0 0)` } : undefined} />
}
