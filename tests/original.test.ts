// Replays recorded key presses and compares every draw call and camera position with
// what the original Python game produced for the same input, frame by frame.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Camera2D, Color, Rectangle, Texture, Vector2 } from '../src/engine'
import type { LevelData } from '../src/entities/level'

type Call = (string | number)[]
interface Run {
  level: number
  easy: boolean // whether a finish block was added right next to the spawn point
  script: [key: string, from: number, to: number][]
  trace: { cam: number[]; d: Call[] }[]
}
const recording = process.env.RECORDING ?? new URL('./original.json.gz', import.meta.url)
const runs: Run[] = JSON.parse(gunzipSync(readFileSync(recording)).toString())

const engine = vi.hoisted(() => ({
  frame: -1,
  script: [] as Run['script'],
  calls: [] as Call[],
  camera: null as Camera2D | null,
  run: () => {},
}))

vi.mock('../src/engine', () => {
  const isDown = (key: string, frame: number) =>
    engine.script.some(([name, from, to]) => name === key && from <= frame && frame < to)
  const nothing = () => {}
  return {
    RAYWHITE: [245, 245, 245, 255],
    initWindow: nothing, initInput: nothing, initAudioDevice: nothing, beginDrawing: nothing,
    clearBackground: nothing, endMode2D: nothing, drawFPS: nothing,
    isWindowResized: () => false,
    getScreenWidth: () => 1500,
    getScreenHeight: () => 1000,
    getFrameTime: () => 1 / 60,
    isKeyDown: (key: string) => isDown(key, engine.frame),
    isKeyPressed: (key: string) => isDown(key, engine.frame) && !isDown(key, engine.frame - 1),
    isKeyReleased: () => false,
    loadTexture: async (url: string) => {
      const name = url.replace(/^.*textures\//, '').replace('.png', '')
      const png = readFileSync(new URL(`../public/textures/${name}.png`, import.meta.url))
      return { id: name, width: png.readUInt32BE(16), height: png.readUInt32BE(20) }
    },
    loadSound: async () => ({}),
    playSound: () => engine.calls.push(['sound']),
    beginMode2D: (camera: Camera2D) => { engine.camera = camera },
    drawTexturePro: (t: Texture, s: Rectangle, d: Rectangle, o: Vector2, rotation: number, tint: Color) =>
      engine.calls.push([t.id as string, s.x, s.y, s.width, s.height, d.x, d.y, d.width, d.height, o.x, o.y, rotation, ...tint]),
    drawLineEx: (a: Vector2, b: Vector2, thick: number, color: Color) =>
      engine.calls.push(['line', a.x, a.y, b.x, b.y, thick, ...color]),
    setMainLoop: (frame: () => void) => { engine.run = frame },
  }
})

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('document', { querySelector: () => null })
  vi.stubGlobal('location', { search: '?voice=0' })
})

const closeTo = (a: string | number, b: string | number) =>
  typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-3 : a === b

test.each(runs.map((run, i) => ({ name: `#${i}, level ${run.level}`, run })))('matches the original: $name', async ({ run }) => {
  const levels = await Promise.all([1, 2, 3, 4, 5].map(async (id): Promise<LevelData> =>
    structuredClone((await import(`../levels/${id}.json`)).default)))
  if (run.easy) {
    for (const { spawn: { user: [x, y] }, map } of levels) map.push([x + 300, y - 50, 150, 150, 'finish', 'notouch'])
  }
  // The game always starts on level 1, so put the recorded level there.
  levels[0] = levels[run.level - 1]
  const { Level } = await import('../src/entities/level')
  const { Block } = await import('../src/entities/block')
  Level.prototype.load = function (id) {
    this.layout = levels[id - 1].map.map(([x, y, w, h, ...flags]) => new Block(x, y, w, h, flags))
    return levels[id - 1]
  }

  Object.assign(engine, { frame: -1, script: run.script, calls: [] })
  await import('../src/main')

  run.trace.forEach((expected, frame) => {
    engine.frame = frame
    engine.calls = []
    engine.run()
    const { target, zoom } = engine.camera!
    const camera = [target.x, target.y, zoom]
    const same = camera.every((value, i) => closeTo(value, expected.cam[i]))
      && engine.calls.length === expected.d.length
      && engine.calls.every((call, i) => call.length === expected.d[i].length && call.every((value, j) => closeTo(value, expected.d[i][j])))
    if (!same) expect({ frame, camera, calls: engine.calls }).toEqual({ frame, camera: expected.cam, calls: expected.d })
  })
})
