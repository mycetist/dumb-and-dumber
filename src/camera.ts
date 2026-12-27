import type { Player } from './entities/player'
import * as pr from './engine'

export class Camera implements pr.Camera2D {
  offset: pr.Vector2 = { x: 0, y: 0 }
  target: pr.Vector2 = { x: 0, y: 0 }
  zoom = 0

  private user: Player
  private bot: Player

  constructor(user: Player, bot: Player) {
    this.user = user
    this.bot = bot
  }

  update(dt: number, dead: boolean) {
    const { user, bot } = this
    const midX = (user.x + user.w / 2 + bot.x + bot.w / 2) / 2
    const midY = (user.y + user.h / 2 + bot.y + bot.h / 2) / 2

    let padding = 1000
    if (dead) padding /= 5
    else if (pr.isKeyDown('KeyZ')) padding *= 5
    const camW = Math.abs(user.x - bot.x) + user.w + padding
    const camH = Math.abs(user.y - bot.y) + user.h + padding

    let zoom = Math.min(pr.getScreenWidth() / camW, pr.getScreenHeight() / camH)
    zoom = Math.max(0.15, Math.min(1, zoom))

    // raylib stores camera fields as 32-bit floats.
    const t = 1 - 0.001 ** dt
    this.target.x = Math.fround(this.target.x + (midX - this.target.x) * t)
    this.target.y = Math.fround(this.target.y + (midY - this.target.y) * t)
    this.zoom = Math.fround(this.zoom + (zoom - this.zoom) * t)
  }

  reset() {
    const { user, bot } = this
    this.target = { x: (user.x + bot.x) / 2, y: (user.y + bot.y) / 2 }
    this.center()
    this.zoom = 0.5
  }

  center() {
    this.offset = { x: pr.getScreenWidth() / 2, y: pr.getScreenHeight() / 2 }
  }
}
