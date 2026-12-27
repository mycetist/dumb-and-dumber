import { textures } from './assets'
import * as pr from './engine'

const BLOOD_FRAMES = 10
const BLOOD_FRAME_TIME = 0.05

export class Explosion {
  x: number
  y: number
  w: number
  h: number
  timer = 0
  frame = 0
  done = true

  constructor(x: number, y: number, w: number, h: number) {
    this.x = x
    this.y = y
    this.w = w
    this.h = h
  }

  start(cx: number, cy: number) {
    this.x = cx - this.w / 2
    this.y = cy - this.w / 2
    this.timer = 0
    this.frame = 0
    this.done = false
  }

  update(dt: number) {
    if (this.done) return
    this.timer += dt
    while (this.timer >= BLOOD_FRAME_TIME) {
      this.timer -= BLOOD_FRAME_TIME
      this.frame += 1
      if (this.frame >= BLOOD_FRAMES) {
        this.done = true
        break
      }
    }
  }

  draw() {
    if (this.done) return
    const width = textures.blood.width / BLOOD_FRAMES
    pr.drawTexturePro(
      textures.blood,
      { x: this.frame * width, y: 0, width, height: textures.blood.height },
      { x: this.x, y: this.y, width: this.w, height: this.h },
      { x: 0, y: 0 },
      0,
      pr.RAYWHITE,
    )
  }
}
