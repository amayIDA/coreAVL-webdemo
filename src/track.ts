import * as T from 'three'

// Time, dolly XYZ, aim XYZ (Blender Z up), full-frame lens mm.
// Hold on the switch through its travel, then crane up into the final reveal.
const keys = [
  [0, 0, -30.4, 1.55, 0, -15.4, 1.34, 25],
  [1, 0, -26.8, 1.59, 0, -11, 1.8, 25],
  [2, 0, -20.9, 2.18, 0, 8, 5, 25],
  [3, -0.39, -15, 3.18, 0, 14, 6, 26],
  [5, -2.4, -6.4, 4.7, 0, 13.1, 7.1, 24],
  [8, -4, 2, 7, -2, 10, 11, 20],
  [10, -7.7, 4.6, 8.4, -9.1, 10.9, 11.5, 22],
  [11, -9.7, 5.4, 7.8, -12.3, 11.5, 10.1, 23],
  [13, -13, 6.5, 2.5, -15.6, 12, 2.5, 21],
  [14, -15.1, 6.15, 2.75, -19, 7.5, 3.45, 23],
  [16, -18.3, 6.55, 2.95, -26.4, 8.4, 3.78, 22],
  [18, -20.3, 5.7, 2.55, -26.4, 8, 3.75, 21],
  [20, -20.8, 1.4, 2.85, -26.4, 4.5, 3.65, 20],
  [21, -18.75, -0.85, 3.05, -26.6, -1.2, 3.8, 20],
  [23, -16.7, -6.85, 3.3, -27, -8.35, 3.36, 19],
  [26, -18.05, -9.3, 2.95, -25, -12.7, 3.36, 20],
  [29, -19.95, -11.86, 3.4, -19.39, -17, 2.98, 20],
  [32, -14, -13.5, 2.05, -8, -14, 2.75, 21],
  [35, -11.8, -13.3, 1.5, -5, -14.5, 2.5, 18],
  [37, -6.5, -14.4, 2.3, -1.4, -13.4, 1.8, 21],
  [38, -4, -15, 2.6, 0, -13, 1.5, 26],
  [39, -1.85, -15.5, 2.58, 0, -13.45, 1.27, 29],
  [40, 0.03, -15.37, 2.07, -0.16, -13.68, 1.2, 35],
  [41, 0.378, -15.033, 1.906, -0.218, -13.68, 1.2, 39],
  [41.55, 0.378, -15.033, 1.906, -0.218, -13.68, 1.2, 39],
  [42.5, 0.24, -15.38, 2.18, -0.11, -13.05, 1.58, 36],
  [43.6, 0.06, -15.74, 2.86, 0, -9, 3.64, 29],
  [45, 0, -15.99, 3.27, 0, 15, 8.12, 25],
  [50, 0, -14.64, 3.54, 0, 15, 8.12, 26],
  [55, 0, -11.92, 4.12, 0, 15, 7.54, 28],
]
const target = new T.Vector3(),
  button = new T.Vector3(0, 1.247, 13.794)
const projected = button.clone()
export function track(camera: T.PerspectiveCamera, t: number) {
  let i = 0
  while (i < keys.length - 2 && keys[i + 1][0] < t) i++
  const a = keys[i],
    b = keys[i + 1],
    before = keys[Math.max(0, i - 1)],
    after = keys[Math.min(i + 2, keys.length - 1)]
  const duration = b[0] - a[0],
    u = T.MathUtils.clamp((t - a[0]) / duration, 0, 1)
  // Limit tangents at reversals so the camera never overshoots the desk.
  function slope(l: number[], m: number[], r: number[], j: number) {
    if ((r[j] - m[j]) * (m[j] - l[j]) <= 0) return 0
    return (duration * (r[j] - l[j])) / (r[0] - l[0])
  }
  function p(j: number) {
    return (
      T.MathUtils.lerp(a[j], b[j], u * u * (3 - 2 * u)) +
      u * (1 - u) * ((1 - u) * slope(before, a, b, j) - u * slope(a, b, after, j))
    )
  }
  const ease = T.MathUtils.smoothstep
  camera.position.set(p(1), p(3), -p(2))
  target.set(p(4), p(6), -p(5))
  const consoleView = ease(t, 38, 41) * (1 - ease(t, 41.55, 43.6))
  target.lerp(button, consoleView * (1 - ease(camera.aspect, 0.65, 1.45)))
  camera.lookAt(target)
  const mm = p(7)
  camera.fov = T.MathUtils.clamp(
    (2 * Math.atan(18 / (mm * Math.max(camera.aspect, 0.92))) * 180) / Math.PI,
    28,
    91,
  )
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  projected.copy(button).project(camera)
  return {
    mm,
    focus: T.MathUtils.lerp(
      camera.position.distanceTo(target),
      camera.position.distanceTo(button),
      consoleView,
    ),
    fstop: 3.5 - 2.05 * consoleView,
    x: 0.5 + projected.x * 0.5,
    y: 0.5 - projected.y * 0.5,
  }
}
