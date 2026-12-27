import { expect, test, vi } from 'vitest'

test.each([59.94, 60, 75, 120, 144, 240])('runs 60 game frames per second on a %s Hz display', async (refreshRate) => {
  vi.resetModules()
  let callback = (_now: number) => {}
  vi.stubGlobal('requestAnimationFrame', (next: typeof callback) => { callback = next })
  vi.stubGlobal('performance', { now: () => 0 })
  const { setMainLoop, getFPS } = await import('../src/engine/loop')

  let frames = 0
  setMainLoop(() => { frames++ })
  for (let i = 1; i <= refreshRate * 10; i++) {
    const jitter = Math.sin(i * 7) * 0.5
    callback(i * 1000 / refreshRate + jitter)
  }
  expect(Math.abs(frames - 600)).toBeLessThanOrEqual(1)
  expect(Math.abs(getFPS() - 60)).toBeLessThanOrEqual(2)
})
