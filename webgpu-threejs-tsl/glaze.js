import { WebGPURenderer, Scene, OrthographicCamera, Mesh, MeshBasicNodeMaterial,
  TorusGeometry, Vector3, Color } from './three/three.webgpu.js'
import { uniform, normalView, vec3, dot, max, pow, mix } from './three/three.tsl.js'

const el = id => document.getElementById(id)
const canvas = el('stone'), controls = el('controls')
const buttons = [...controls.querySelectorAll('nav button')]
const angle = el('angle'), curve = el('curve')
const titles = ['Normal · X component', 'Direct light', 'Shaped light', 'Fired porcelain']
const notes = [
  'The flutes change the direction of the surface. White faces right, black faces left. Light enters at the next node.',
  'Turn the light. The dot product peaks where the surface faces it. Negative values clamp to zero.',
  'Increase the exponent to tighten the highlight. Its center stays aligned with the light.',
  'The shaped light blends plum into ivory. Turn the light to trace the ridges, then narrow its highlights.'
]

// The tube radius varies around both axes. Differentiate the surface to keep
// normals continuous across the two UV seams.
function porcelain(geometry, depth) {
  const { position, normal, uv } = geometry.attributes
  const tau = 2 * Math.PI
  for (let i = 0; i < position.count; i++) {
    const u = tau * uv.getX(i), v = tau * uv.getY(i)
    const a = Math.cos(u), b = Math.sin(u), c = Math.cos(v), s = Math.sin(v)
    const phase = 52 * u + 2 * v
    const r = .44 + depth * .014 * Math.cos(phase) + .009 * Math.sin(11 * u)
    const du = -depth * .014 * 52 * Math.sin(phase) + .099 * Math.cos(11 * u)
    const dv = -depth * .028 * Math.sin(phase)
    const radius = 1 + r * c
    position.setXYZ(i, radius * a, radius * b, r * s)
    const radial = c + dv * s / r, tangent = -du / radius, z = s - dv * c / r
    const length = Math.hypot(radial, tangent, z)
    normal.setXYZ(i, (radial*a - tangent*b)/length, (radial*b + tangent*a)/length, z/length)
  }
  position.needsUpdate = normal.needsUpdate = true
  geometry.computeBoundingSphere()
  return geometry
}

const light = uniform(new Vector3())
const exponent = uniform(3)
const plum = uniform(new Color('#522d73'))
const ivory = uniform(new Color('#fff0d7'))
function graph() {
  const n = normalView
  const direct = max(dot(n, light), 0)
  const shaped = pow(direct, exponent)
  const glaze = mix(plum, ivory, shaped)
  return [
    vec3(n.x.mul(.5).add(.5)),
    vec3(direct),
    vec3(shaped),
    glaze
  ]
}

let stage = 3, renderer, ring, materials, failed = false
const scene = new Scene()
const camera = new OrthographicCamera(-1.65, 1.65, 1.65, -1.65, .1, 12)
camera.position.z = 5
function unavailable(message) {
  failed = true
  controls.disabled = true
  el('backend').textContent = message
  el('caption').textContent = 'Preview unavailable'
  canvas.setAttribute('aria-label', message)
}

function draw() {
  if (failed) return false
  const t = Number(angle.value) * Math.PI / 180
  light.value.set(.8 * Math.cos(t), .8 * Math.sin(t), .6)
  exponent.value = Number(curve.value)
  ring.material = materials[stage]
  try {
    renderer.render(scene, camera)
  } catch (error) {
    console.error(error)
    unavailable('The active graphics backend could not render this material.')
    return false
  }
  el('depth').textContent = el('relief').value + '%'
  el('degrees').textContent = angle.value + '°'
  el('power').textContent = curve.value
  el('code').textContent = 'light · [' + light.value.toArray().map(x => x.toFixed(4)).join(', ') +
    ']\nexponent · ' + curve.value + '\nplum · #522d73    ivory · #fff0d7\n\n' +
    graph.toString() + '\n\nmaterial.colorNode = graph()[' + stage + ']'
  return true
}

function select(i) {
  stage = i
  buttons.forEach((button,j) => button.setAttribute('aria-pressed', i === j))
  angle.disabled = i === 0
  curve.disabled = i < 2
  el('desc').textContent = notes[i]
  el('caption').textContent = '0' + (i+1) + ' / ' + titles[i].toUpperCase()
  canvas.setAttribute('aria-label', 'Fluted ceramic ring · ' + titles[i])
  draw()
}

async function start() {
  renderer = new WebGPURenderer({ canvas, alpha: true, antialias: true })
  renderer.onDeviceLost = () => unavailable('Graphics device lost. Reload to reconnect.')
  await renderer.init()
  if (failed) return
  const backend = renderer.backend.isWebGPUBackend ? 'WebGPU' :
    renderer.backend.isWebGLBackend ? 'WebGL 2' : null
  if (!backend) throw new Error('Unknown renderer backend')
  renderer.setSize(1200, 1200, false)
  renderer.setClearColor(0x000000, 0)
  materials = graph().map(node => {
    const material = new MeshBasicNodeMaterial()
    material.colorNode = node
    return material
  })
  const relief = el('relief')
  ring = new Mesh(porcelain(new TorusGeometry(1, .44, 64, 624), Number(relief.value)/100), materials[stage])
  relief.oninput = () => {
    porcelain(ring.geometry, Number(relief.value)/100)
    draw()
  }
  ring.rotation.set(.81, .12, -.57, 'ZXY')
  scene.add(ring)
  buttons.forEach((button,i) => button.onclick = () => select(i))
  angle.oninput = curve.oninput = draw
  el('save').onclick = () => {
    // Capture in the same task as the draw, before presentation clears the buffer.
    if (!draw()) return
    const link = document.createElement('a')
    link.download = 'glaze-' + buttons[stage].textContent + '-' + angle.value + '-' + curve.value + '-' + relief.value + '.png'
    link.href = canvas.toDataURL('image/png')
    link.click()
  }
  el('backend').textContent = 'Three.js r187 · ' + backend
  controls.disabled = false
  select(stage)
}
start().catch(error => {
  console.error(error)
  unavailable('Could not start the 3D preview. Check WebGPU or WebGL 2 support and hardware acceleration.')
})
