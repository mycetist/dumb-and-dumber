import { Block } from './block'

type Spawn = [x: number, y: number]
export interface LevelData {
  spawn: { user: Spawn; bot: Spawn }
  map: [x: number, y: number, w: number, h: number, ...flags: string[]][]
}

const files = import.meta.glob<LevelData>('../../levels/*.json', { eager: true, import: 'default' })

export const LEVEL_COUNT = Object.keys(files).length

export class Level {
  layout: Block[] = []

  load(id: number): LevelData {
    const levelData = files[`../../levels/${id}.json`]
    this.layout = levelData.map.map(([x, y, w, h, ...flags]) => new Block(x, y, w, h, flags))
    return levelData
  }

  draw(userGrounded: boolean, bg = false) {
    for (const obj of this.layout) {
      if (obj.flags.includes('bg') === bg) obj.draw(userGrounded)
    }
  }
}
