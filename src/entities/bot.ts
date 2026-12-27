import { textures } from '../assets'
import { VOICE } from '../config'
import * as pr from '../engine'
import type { Command } from '../voice/commands'
import type { Level } from './level'
import { Player, type Keys, type Travel } from './player'

export class Bot extends Player {
  executing = false
  timer = 0
  instruction: (Command & { ran?: boolean })[] = []

  private updateManual(dt: number, level: Level): Travel {
    const keys = { right: pr.isKeyDown('ArrowRight'), left: pr.isKeyDown('ArrowLeft'), up: pr.isKeyPressed('ArrowUp') }
    this.animate(dt)
    return this.move(dt, level, keys)
  }

  update(dt: number, level: Level): Travel {
    if (!VOICE) return this.updateManual(dt, level)

    const keys: Keys = { right: false, left: false, up: false }

    if (this.executing && this.timer > Math.max(...this.instruction.map((cmd) => cmd.duration[1]))) {
      this.executing = false
      this.timer = 0
    }

    if (this.executing) {
      this.timer += dt
      for (const cmd of this.instruction) {
        const [start, end] = cmd.duration
        if (this.timer > start && (this.timer <= end || !cmd.ran)) {
          if (cmd.type === 'Jump') keys.up = true
          else if (cmd.type === 'Left') keys.left = true
          else keys.right = true
          cmd.ran = true
        }
      }
    }

    this.animate(dt)
    return this.move(dt, level, keys)
  }

  execute(instruction: Command[]) {
    if (instruction.length === 0) return
    this.instruction = instruction
    this.executing = true
    this.timer = 0
  }

  respawn(x: number, y: number) {
    super.respawn(x, y)
    this.executing = false
    this.timer = 0
  }

  protected sprites() {
    return {
      still: textures.botStill,
      run1: textures.botRun1,
      run2: textures.botRun2,
      jump: textures.botJump,
    }
  }
}
