import { fastRender, textures } from '../assets'
import * as pr from '../engine'
import { floorDiv, random } from '../python'
import type { Entity } from './entity'

const GRASS_EDGE = 15
const GRASS_HEIGHT = 2

const SPIKE_EDGE = 40
const SPIKE_HEIGHT = 50

export class Block implements Entity {
  x: number
  y: number
  w: number
  h: number
  flags: string[]

  private spikeX = 0
  private spikeW = 0
  private grassX = 0
  private grassW = 0

  constructor(x: number, y: number, w: number, h: number, flags: string[]) {
    this.x = x
    this.y = y
    this.w = w
    this.h = h
    this.flags = flags

    // Every block without "nograss" draws a random number, visible grass or not.
    // Keep it that way: it decides which variation the following blocks get.
    if (flags.includes('nograss')) return
    if (flags.includes('spikes')) {
      const width = Math.trunc((Math.max(w, h) + SPIKE_EDGE * 2) / 1.1);
      [this.spikeX, this.spikeW] = pickSlice(textures.spikes, width)
    } else {
      const width = Math.floor((w + GRASS_EDGE * 2) / 3);
      [this.grassX, this.grassW] = pickSlice(textures.grass, width)
    }
  }

  draw(userGrounded: boolean) {
    const { x, y, w, h, flags } = this
    if (flags.includes('finish')) fastRender(textures.finish, x, y, w, h)
    else if (flags.includes('signrestart')) fastRender(textures.signRestart, x, y, w, h)
    else if (flags.includes('signq')) fastRender(userGrounded ? textures.signQGreen : textures.signQ, x, y, w, h)
    else if (flags.includes('signzoom')) fastRender(textures.signZoom, x, y, w, h)
    else if (flags.includes('signgg')) fastRender(textures.signGG, x, y, w, h)
    else if (flags.includes('spikes')) this.drawSpikes()
    else {
      const opacity = flags.includes('bg') ? 0.4 : 1
      fastRender(textures.block, x, y, w, h, opacity)
      if (!flags.includes('nograss')) {
        pr.drawTexturePro(
          textures.grass,
          { x: this.grassX, y: 0, width: this.grassW, height: textures.grass.height },
          { x: x - GRASS_EDGE, y: y - GRASS_HEIGHT, width: w + 2 * GRASS_EDGE, height: floorDiv(h, 1.6) },
          { x: 0, y: 0 },
          0,
          [255, 255, 255, Math.trunc(opacity * 255)],
        )
      }
    }
  }

  private drawSpikes() {
    const { x, y, w, h } = this
    const rot = h > w
    const se = rot ? SPIKE_HEIGHT : SPIKE_EDGE
    const sh = rot ? SPIKE_EDGE : SPIKE_HEIGHT

    const dw = (rot ? h : w) + 2 * se
    const dh = (rot ? w : h) + 2 * sh
    const cx = x + w / 2 + (rot ? sh / 2 : 0)
    const cy = y + h / 2 - (rot ? 0 : sh / 2)
    pr.drawTexturePro(
      textures.spikes,
      { x: this.spikeX, y: 0, width: this.spikeW, height: textures.spikes.height },
      { x: cx, y: cy, width: dw, height: dh },
      { x: dw / 2, y: dh / 2 },
      rot ? 90 : 0,
      pr.RAYWHITE,
    )
  }
}

/** Picks a random horizontal slice of a texture, or all of it if it is too narrow. */
function pickSlice(texture: pr.Texture, width: number): [x: number, width: number] {
  if (texture.width <= width) return [0, texture.width]
  return [random.randint(0, texture.width - width), width]
}
