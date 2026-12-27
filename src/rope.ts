import type { Bot } from './entities/bot'
import type { Level } from './entities/level'
import type { User } from './entities/user'
import * as pr from './engine'

export class Rope {
  active = false

  durAlpha = 0
  dur = 3

  cooldown = 0.3
  cooldownAlpha = 0

  travelX = 1
  travelY = 1

  private user: User
  private bot: Bot
  private level: Level

  constructor(user: User, bot: Bot, level: Level) {
    this.user = user
    this.bot = bot
    this.level = level
  }

  reset() {
    this.active = false
    this.cooldownAlpha = 0
    this.durAlpha = 0
    this.travelX = 1
    this.travelY = 1
  }

  use() {
    if (this.cooldownAlpha < this.cooldown) return
    this.reset()
    this.active = true
  }

  update(dt: number) {
    if (!this.active) {
      this.cooldownAlpha += dt
      return
    }
    const { user, bot } = this

    this.durAlpha += dt
    if (this.durAlpha >= this.dur) {
      bot.ySpeed = 0
      this.reset()
      return
    }

    const deltaX = user.x - bot.x
    const deltaY = user.y - bot.y
    const dist = Math.sqrt(deltaX ** 2 + deltaY ** 2)

    if (dist < 5 || (this.travelX === 0 && this.travelY === 0)) {
      this.reset()
      bot.ySpeed = 0
      return
    }

    const step = Math.min(800 * dt, dist)
    let moveX = deltaX / dist * step
    let moveY = deltaY / dist * step

    // Blocked on one axis: slide along the other one.
    if (this.travelX === 0 && moveY !== 0) {
      moveY = Math.sign(deltaY) * Math.min(Math.abs(deltaY), step / 1.5)
    }
    if (this.travelY === 0 && moveX !== 0) {
      moveX = Math.sign(deltaX) * Math.min(Math.abs(deltaX), step / 1.5)
    }

    [this.travelX, this.travelY] = bot.travel(this.level, moveX, moveY, true)
  }

  draw() {
    const { user, bot } = this
    pr.drawLineEx(
      { x: user.x + Math.floor(user.w / 2), y: user.y + Math.floor(user.h / 2) },
      { x: bot.x + Math.floor(bot.w / 2), y: bot.y + Math.floor(bot.h / 2) },
      7,
      [255, 255, 255, 100],
    )
  }
}
