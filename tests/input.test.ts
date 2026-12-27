import { expect, test, vi } from 'vitest'
import { endInputFrame, initInput, isKeyDown, isKeyPressed, isKeyReleased } from '../src/engine/input'

test('a tap shorter than a frame is seen as a press, then a release', () => {
  const target = new EventTarget()
  vi.stubGlobal('window', target)
  initInput()
  const send = (type: string) => target.dispatchEvent(Object.assign(new Event(type), { code: 'Space' }))
  const state = () => [isKeyPressed('Space'), isKeyDown('Space'), isKeyReleased('Space')]

  send('keydown')
  send('keyup')
  expect(state()).toEqual([true, true, false])
  endInputFrame()
  expect(state()).toEqual([false, false, true])
  endInputFrame()
  expect(state()).toEqual([false, false, false])
})
