import { fastRender } from '../assets'
import type { Texture } from '../engine'
import type { Entity } from './entity'
import type { Level } from './level'

export interface Keys { left: boolean; right: boolean; up: boolean }
export type Travel = [x: number, y: number]

export abstract class Player implements Entity {
  x = 50
  y = 50
  w = 100
  h = 100

  animationDt = 0
  animationDuration = 0.15
  animationFrame = 0

  gravity = 36
  jumpStrength = 1000
  walkSpeed = 600

  dead = false

  // Distances per frame, not per second.
  ySpeed = 0
  xSpeed = 0

  grounded = false
  carried = false

  finish = false

  partner: Player | null = null

  abstract update(dt: number, level: Level): Travel
  protected abstract sprites(): { still: Texture; run1: Texture; run2: Texture; jump: Texture }

  setPartner(partner: Player) {
    this.partner = partner
  }

  private overlapX(obj: Entity, x: number) {
    return x < obj.x + obj.w && x + this.w > obj.x
  }

  private overlapY(obj: Entity, y: number) {
    return y < obj.y + obj.h && y + this.h > obj.y
  }

  private overlap(obj: Entity, x: number, y: number) {
    return this.overlapX(obj, x) && this.overlapY(obj, y)
  }

  respawn(x: number, y: number) {
    this.x = x
    this.y = y

    this.xSpeed = 0
    this.ySpeed = 0
    this.grounded = false
    this.carried = false
    this.finish = false
    this.dead = false
  }

  travel(level: Level, deltaX: number, deltaY: number, pushed = false): Travel {
    let xNew = this.x + deltaX
    let yNew = this.y + deltaY

    for (const obj of level.layout.filter((obj) => this.overlap(obj, xNew, this.y))) {
      if (obj.flags.includes('finish')) this.finish = true
      else if (obj.flags.includes('notouch')) continue
      else if (obj.flags.includes('spikes')) this.dead = true

      if (xNew < obj.x && obj.x < xNew + this.w) xNew = Math.min(xNew, obj.x - this.w)
      if (xNew < obj.x + obj.w && obj.x + obj.w < xNew + this.w) xNew = Math.max(xNew, obj.x + obj.w)
    }
    const travelX = xNew - this.x
    this.x = xNew

    const overlapped = level.layout.filter((obj) => this.overlap(obj, this.x, yNew))
    if (!pushed) this.grounded = false
    for (const obj of overlapped) {
      if (obj.flags.includes('finish')) this.finish = true
      else if (obj.flags.includes('notouch')) continue
      else if (obj.flags.includes('spikes')) this.dead = true

      if (yNew < obj.y && obj.y < yNew + this.h) {
        this.ySpeed = 0
        yNew = Math.min(yNew, obj.y - this.h)
        this.grounded = true
      }
      if (yNew < obj.y + obj.h && obj.y + obj.h < yNew + this.h) {
        this.ySpeed = 0
        yNew = Math.max(yNew, obj.y + obj.h)
      }
    }

    if (!pushed) {
      const { partner } = this
      if (partner && this.overlapX(partner, this.x)
          && this.y + this.h - 1 <= partner.y && yNew + this.h >= partner.y) {
        this.carried = true
        this.ySpeed = 0
        yNew = Math.min(yNew, partner.y - this.h)
        this.grounded = true
      } else {
        this.carried = false
      }
    }

    const travelY = yNew - this.y
    this.y = yNew
    return [travelX, travelY]
  }

  protected move(dt: number, level: Level, keys: Keys): Travel {
    if (keys.right && !keys.left) this.xSpeed = this.walkSpeed * dt
    else if (keys.left && !keys.right) this.xSpeed = -this.walkSpeed * dt
    else this.xSpeed = 0

    if (keys.up && this.grounded) this.ySpeed = -this.jumpStrength * dt
    this.ySpeed += this.gravity * dt

    return this.travel(level, this.xSpeed, this.ySpeed)
  }

  protected animate(dt: number) {
    if (this.xSpeed === 0) {
      this.animationDt = 0
      return
    }
    this.animationDt += dt
    if (this.animationDt >= this.animationDuration) {
      this.animationDt = 0
      this.animationFrame = (this.animationFrame + 1) % 2
    }
  }

  draw() {
    const { still, run1, run2, jump } = this.sprites()
    const sprite = !this.grounded ? jump
      : this.xSpeed === 0 ? still
      : this.animationFrame === 0 ? run1 : run2
    fastRender(sprite, this.x, this.y, this.w, this.h)
  }
}
