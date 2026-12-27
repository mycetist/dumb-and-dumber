import { fastRender, loadAssets, sounds, textures } from './assets'
import { Camera } from './camera'
import { VOICE } from './config'
import * as pr from './engine'
import { Bot } from './entities/bot'
import { Level, LEVEL_COUNT } from './entities/level'
import { User } from './entities/user'
import { Explosion } from './explosion'
import { Rope } from './rope'
import type { Command } from './voice/commands'
import { runPipeline, warmUp } from './voice/pipeline'
import { Recorder } from './voice/recorder'

pr.initWindow(document.querySelector('canvas')!)
pr.initInput()
pr.initAudioDevice()
await loadAssets()

type Status = 'dead' | 'playing'
let gameStatus: Status = 'playing'

const level = new Level()
let levelId = 1

const user = new User()
const bot = new Bot()
const rope = new Rope(user, bot, level)
const cam = new Camera(user, bot)
const explosion = new Explosion(0, 0, 250, 250)
user.setPartner(bot)
bot.setPartner(user)

function loadLevel() {
  const { spawn } = level.load(levelId)
  user.respawn(...spawn.user)
  bot.respawn(...spawn.bot)
  rope.reset()
  rope.cooldownAlpha = rope.cooldown
}

function restart() {
  loadLevel()
  explosion.done = true
  cam.reset()
}

function updateCharacters(dt: number) {
  const carried = bot.carried ? 'bot' : user.carried ? 'user' : null

  // Whoever stands on the other one's head moves first, then rides along.
  if (carried === 'bot') {
    bot.update(dt, level)
    const [userX, userY] = user.update(dt, level)
    if (bot.carried) bot.travel(level, userX, userY, true)
  } else {
    user.update(dt, level)
    const [botX, botY] = bot.update(dt, level)
    if (carried === 'user' && user.carried) user.travel(level, botX, botY, true)
  }
}

const recorder = new Recorder()
let voiceBusy = false
let voiceCommands: Command[] | null = null

function updateVoice() {
  if (pr.isKeyPressed('Space') && !voiceBusy) {
    recorder.start()
  } else if (pr.isKeyReleased('Space')) {
    const audio = recorder.stop()
    if (audio && audio.duration > 0.3) {
      voiceBusy = true
      runPipeline(audio)
        .then((result) => {
          console.log(result)
          voiceCommands = result.commands
        })
        .catch((error) => console.error('pipeline fail:', error))
        .finally(() => { voiceBusy = false })
    }
  }

  if (voiceCommands) {
    bot.execute(voiceCommands)
    voiceCommands = null
  }
}

function update(dt: number) {
  if (VOICE) updateVoice()

  if (gameStatus === 'playing') {
    if (user.finish || bot.finish) {
      levelId = levelId >= LEVEL_COUNT ? 1 : levelId + 1
      loadLevel()
    } else if (pr.isKeyPressed('KeyR')) {
      restart()
    } else if (user.dead || bot.dead) {
      gameStatus = 'dead'
      pr.playSound(sounds.death)
      const victim = user.dead ? user : bot
      explosion.start(victim.x + victim.w / 2, victim.y + victim.h / 2)
    } else {
      if (pr.isKeyPressed('KeyQ') && user.grounded) rope.use()
      if (!rope.active) updateCharacters(dt)
      rope.update(dt)
    }
  } else {
    explosion.update(dt)
    if (pr.isKeyPressed('KeyR')) {
      restart()
      gameStatus = 'playing'
    }
  }

  if (pr.isWindowResized()) cam.center()
  cam.update(dt, gameStatus === 'dead')
}

function draw() {
  pr.beginDrawing()
  pr.clearBackground(pr.RAYWHITE)

  fastRender(textures.bg, 0, 0, pr.getScreenWidth(), pr.getScreenHeight())
  pr.beginMode2D(cam)

  level.draw(user.grounded, true)
  if (rope.active && gameStatus === 'playing') rope.draw()

  if (!user.dead) user.draw()
  if (!bot.dead) bot.draw()
  level.draw(user.grounded)
  explosion.draw()
  pr.endMode2D()

  if (recorder.recording) {
    const micW = textures.mic.width * 3
    const micH = textures.mic.height * 3
    fastRender(textures.mic, pr.getScreenWidth() / 2 - micW / 2, pr.getScreenHeight() / 2 - micH / 2, micW, micH)
  }

  pr.drawFPS(10, 10)
}

restart()
if (VOICE) warmUp()

pr.setMainLoop(() => {
  update(pr.getFrameTime())
  draw()
})
