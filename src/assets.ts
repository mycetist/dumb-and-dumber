import * as pr from './engine'

const FILES = {
  blood: 'blood', block: 'block', finish: 'fin', grass: 'grass', spikes: 'spikes', bg: 'bg', mic: 'mic',
  playerStill: 'player/still', playerRun1: 'player/run1', playerRun2: 'player/run2', playerJump: 'player/jump',
  botStill: 'bot/still', botRun1: 'bot/run1', botRun2: 'bot/run2', botJump: 'bot/jump',
  signRestart: 'signs/restart', signQ: 'signs/q', signQGreen: 'signs/q_green', signZoom: 'signs/zoom', signGG: 'signs/gg',
}

export const textures = {} as Record<keyof typeof FILES, pr.Texture>
export const sounds = {} as { death: pr.Sound }

export async function loadAssets() {
  const base = import.meta.env.BASE_URL
  await Promise.all([
    ...Object.entries(FILES).map(async ([name, file]) => {
      textures[name as keyof typeof FILES] = await pr.loadTexture(`${base}textures/${file}.png`)
    }),
    pr.loadSound(`${base}sfx/vine-boom.mp3`).then((sound) => { sounds.death = sound }),
  ])
}

export function fastRender(texture: pr.Texture, x: number, y: number, w: number, h: number, opacity = 1) {
  pr.drawTexturePro(
    texture,
    { x: 0, y: 0, width: texture.width, height: texture.height },
    { x, y, width: w, height: h },
    { x: 0, y: 0 },
    0,
    [255, 255, 255, Math.trunc(opacity * 255)],
  )
}
