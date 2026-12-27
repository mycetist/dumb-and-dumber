import { endInputFrame } from './input'

// The physics depend on the frame rate (at 120 fps jumps are half as high), so the
// game always advances in steps of 1/60 s, whatever the display's refresh rate.
const STEP = 1 / 60
const JITTER = 0.002 // lets a slightly early 60 Hz callback still count as a full step
const MAX_LAG = 0.1 // after a stall or a hidden tab, carry on instead of catching up

const FPS_SAMPLES = 30
const frameTimes: number[] = []

export const getFrameTime = () => STEP

export function getFPS(): number {
  if (frameTimes.length === 0) return 0
  return Math.round(frameTimes.length / frameTimes.reduce((sum, time) => sum + time, 0))
}

export function setMainLoop(frame: () => void) {
  let last = performance.now()
  let lastStep = last
  let lag = 0

  const onAnimationFrame = (now: number) => {
    requestAnimationFrame(onAnimationFrame)
    lag = Math.min(lag + (now - last) / 1000, MAX_LAG)
    last = now

    const steps = Math.floor((lag + JITTER) / STEP)
    if (steps <= 0) return
    lag -= steps * STEP
    for (let i = 0; i < steps; i++) {
      frameTimes.push((now - lastStep) / 1000 / steps)
      if (frameTimes.length > FPS_SAMPLES) frameTimes.shift()
      frame()
      endInputFrame()
    }
    lastStep = now
  }
  requestAnimationFrame(onAnimationFrame)
}
