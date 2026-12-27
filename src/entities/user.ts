import { textures } from '../assets'
import * as pr from '../engine'
import type { Level } from './level'
import { Player, type Travel } from './player'

export class User extends Player {
  update(dt: number, level: Level): Travel {
    const keys = { right: pr.isKeyDown('KeyD'), left: pr.isKeyDown('KeyA'), up: pr.isKeyPressed('KeyW') }
    this.animate(dt)
    return this.move(dt, level, keys)
  }

  protected sprites() {
    return {
      still: textures.playerStill,
      run1: textures.playerRun1,
      run2: textures.playerRun2,
      jump: textures.playerJump,
    }
  }
}
