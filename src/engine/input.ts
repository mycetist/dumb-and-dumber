// Keys are physical positions (KeyboardEvent.code), so WASD works on any layout.
const down = new Set<string>()
const pressed = new Set<string>()
const released = new Set<string>()
const tapped = new Set<string>() // let go in the same frame as pressed

export const isKeyDown = (code: string) => down.has(code)
export const isKeyPressed = (code: string) => pressed.has(code)
export const isKeyReleased = (code: string) => released.has(code)

/** Called after every frame: presses and releases are visible for one frame only. */
export function endInputFrame() {
  pressed.clear()
  released.clear()
  for (const code of tapped) release(code)
  tapped.clear()
}

function release(code: string) {
  // The game expects a release to come at least one frame after its press.
  if (pressed.has(code)) tapped.add(code)
  else if (down.delete(code)) released.add(code)
}

export function initInput() {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return // leave browser shortcuts alone
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault()
    tapped.delete(event.code)
    if (event.repeat || down.has(event.code)) return
    down.add(event.code)
    pressed.add(event.code)
  })
  window.addEventListener('keyup', (event) => release(event.code))
  // The browser stops reporting keyups once focus is lost, so let go of everything.
  window.addEventListener('blur', () => [...down].forEach(release))
}
