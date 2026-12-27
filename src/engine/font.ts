import { drawRectangle, LIME, ORANGE, RED } from './graphics'
import { getFPS } from './loop'

// The glyphs of raylib's built-in font that draw_fps needs, without the empty
// first and last rows of each 10px cell.
const GLYPHS: Record<string, string[]> = {
  '0': ['#####', '#...#', '#...#', '#...#', '#...#', '#...#', '#####'],
  '1': ['##', '.#', '.#', '.#', '.#', '.#', '.#'],
  '2': ['#####', '....#', '....#', '#####', '#....', '#....', '#####'],
  '3': ['#####', '....#', '....#', '.####', '....#', '....#', '#####'],
  '4': ['#...#', '#...#', '#...#', '#####', '....#', '....#', '....#'],
  '5': ['#####', '#....', '#....', '#####', '....#', '....#', '#####'],
  '6': ['#####', '#....', '#....', '#####', '#...#', '#...#', '#####'],
  '7': ['#####', '....#', '....#', '....#', '....#', '....#', '....#'],
  '8': ['#####', '#...#', '#...#', '#####', '#...#', '#...#', '#####'],
  '9': ['#####', '#...#', '#...#', '#####', '....#', '....#', '#####'],
  F: ['######', '#.....', '#.....', '#####.', '#.....', '#.....', '#.....'],
  P: ['######', '#....#', '#....#', '######', '#.....', '#.....', '#.....'],
  S: ['######', '#.....', '#.....', '######', '.....#', '.....#', '######'],
  ' ': ['...'],
}
const SCALE = 2 // font size 20 on a 10px font
const SPACING = 2

export function drawFPS(x: number, y: number) {
  const fps = getFPS()
  const color = fps < 15 ? RED : fps < 30 ? ORANGE : LIME
  for (const char of `${String(fps).padStart(2)} FPS`) {
    const rows = GLYPHS[char]
    rows.forEach((row, rowIndex) => {
      for (const run of row.matchAll(/#+/g)) {
        drawRectangle(x + run.index * SCALE, y + (rowIndex + 1) * SCALE, run[0].length * SCALE, SCALE, color)
      }
    })
    x += rows[0].length * SCALE + SPACING
  }
}
