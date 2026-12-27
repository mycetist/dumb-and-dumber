// Drawing half of the raylib stand-in. WebGL2 with nearest-neighbour sampling and
// no antialiasing rasterizes the same way raylib's OpenGL backend does.

export interface Texture { id: WebGLTexture | null; width: number; height: number }
export interface Rectangle { x: number; y: number; width: number; height: number }
export interface Vector2 { x: number; y: number }
export interface Camera2D { offset: Vector2; target: Vector2; zoom: number }
export type Color = readonly [r: number, g: number, b: number, a: number]

export const RAYWHITE: Color = [245, 245, 245, 255]
export const LIME: Color = [0, 158, 47, 255]
export const ORANGE: Color = [255, 161, 0, 255]
export const RED: Color = [230, 41, 55, 255]

const VERTEX = `#version 300 es
in vec2 position; in vec2 uv; uniform vec2 screen; out vec2 texCoord;
void main() {
  texCoord = uv;
  gl_Position = vec4(position.x / screen.x * 2.0 - 1.0, 1.0 - position.y / screen.y * 2.0, 0.0, 1.0);
}`
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 texCoord; uniform sampler2D image; uniform vec4 tint; out vec4 color;
void main() { color = texture(image, texCoord) * tint; }`

let canvas: HTMLCanvasElement
let gl: WebGL2RenderingContext
let screenLocation: WebGLUniformLocation | null
let tintLocation: WebGLUniformLocation | null
let white: Texture
let camera: Camera2D | null = null
const vertices = new Float32Array(16)

export function initWindow(target: HTMLCanvasElement) {
  canvas = target
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })
  if (!context) throw new Error('This game needs WebGL 2')
  gl = context

  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Shader setup failed: ${gl.getProgramInfoLog(program)}`)
  }
  gl.useProgram(program)
  screenLocation = gl.getUniformLocation(program, 'screen')
  tintLocation = gl.getUniformLocation(program, 'tint')

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW)
  for (const [name, offset] of [['position', 0], ['uv', 8]] as const) {
    const location = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 16, offset)
  }
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

  white = createTexture(new ImageData(new Uint8ClampedArray([255, 255, 255, 255]), 1, 1))
  resize()
}

// Sizes are in CSS pixels like raylib's screen units; the canvas itself has the
// display's full resolution, as the original does on high-DPI screens.
const screen = { width: 0, height: 0, scale: 0 }

function resize() {
  screen.width = window.innerWidth
  screen.height = window.innerHeight
  screen.scale = window.devicePixelRatio
  canvas.width = Math.round(screen.width * screen.scale)
  canvas.height = Math.round(screen.height * screen.scale)
}

export const getScreenWidth = () => screen.width
export const getScreenHeight = () => screen.height

export function isWindowResized(): boolean {
  if (screen.width === window.innerWidth && screen.height === window.innerHeight
      && screen.scale === window.devicePixelRatio) return false
  resize()
  return true
}

function createTexture(image: ImageBitmap | ImageData): Texture {
  const id = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, id)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  return { id, width: image.width, height: image.height }
}

export async function loadTexture(url: string): Promise<Texture> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`)
  return createTexture(await createImageBitmap(await response.blob(), {
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  }))
}

export function beginDrawing() {
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.uniform2f(screenLocation, screen.width, screen.height)
}

export function clearBackground([r, g, b, a]: Color) {
  gl.clearColor(r / 255, g / 255, b / 255, a / 255)
  gl.clear(gl.COLOR_BUFFER_BIT)
}

export function beginMode2D(cam: Camera2D) { camera = cam }
export function endMode2D() { camera = null }

// Corners run top-left, bottom-left, top-right, bottom-right, as [x, y, u, v].
function drawQuad(texture: Texture, corners: number[], [r, g, b, a]: Color) {
  vertices.set(corners)
  if (camera) {
    for (let i = 0; i < 16; i += 4) {
      vertices[i] = (corners[i] - camera.target.x) * camera.zoom + camera.offset.x
      vertices[i + 1] = (corners[i + 1] - camera.target.y) * camera.zoom + camera.offset.y
    }
  }
  gl.bindTexture(gl.TEXTURE_2D, texture.id)
  gl.uniform4f(tintLocation, r / 255, g / 255, b / 255, a / 255)
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
}

export function drawTexturePro(
  texture: Texture, source: Rectangle, dest: Rectangle, origin: Vector2, rotation: number, tint: Color,
) {
  const angle = rotation * Math.PI / 180
  const sin = Math.sin(angle)
  const cos = Math.cos(angle)
  const corner = (dx: number, dy: number) =>
    [dest.x + dx * cos - dy * sin, dest.y + dx * sin + dy * cos]

  const left = -origin.x, right = left + dest.width
  const top = -origin.y, bottom = top + dest.height
  const u0 = source.x / texture.width, u1 = (source.x + source.width) / texture.width
  const v0 = source.y / texture.height, v1 = (source.y + source.height) / texture.height
  drawQuad(texture, [
    ...corner(left, top), u0, v0,
    ...corner(left, bottom), u0, v1,
    ...corner(right, top), u1, v0,
    ...corner(right, bottom), u1, v1,
  ], tint)
}

export function drawLineEx(start: Vector2, end: Vector2, thick: number, color: Color) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy)
  if (length === 0 || thick <= 0) return
  const nx = -dy / length * thick / 2
  const ny = dx / length * thick / 2
  drawQuad(white, [
    start.x - nx, start.y - ny, 0, 0,
    start.x + nx, start.y + ny, 0, 0,
    end.x - nx, end.y - ny, 0, 0,
    end.x + nx, end.y + ny, 0, 0,
  ], color)
}

export function drawRectangle(x: number, y: number, w: number, h: number, color: Color) {
  drawQuad(white, [x, y, 0, 0, x, y + h, 0, 0, x + w, y, 0, 0, x + w, y + h, 0, 0], color)
}
