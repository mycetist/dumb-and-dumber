export interface Sound { buffer: AudioBuffer; source: AudioBufferSourceNode | null }

let context: AudioContext | null = null

export function initAudioDevice() {
  context = new AudioContext()
  // Browsers keep audio muted until the player interacts with the page.
  const resume = () => void context?.resume()
  window.addEventListener('keydown', resume)
  window.addEventListener('pointerdown', resume)
}

export async function loadSound(url: string): Promise<Sound> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`)
  return { buffer: await context!.decodeAudioData(await response.arrayBuffer()), source: null }
}

/** Restarts the sound if it is already playing, like raylib. */
export function playSound(sound: Sound) {
  sound.source?.stop()
  sound.source = context!.createBufferSource()
  sound.source.buffer = sound.buffer
  sound.source.connect(context!.destination)
  sound.source.start()
}
