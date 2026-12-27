import { extractCommands, type Command } from './commands'
import { SAMPLE_RATE } from './speech'

let worker: Worker | null = null

/** Starts downloading the speech model; commands given meanwhile wait for it. */
export function warmUp(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.postMessage(new URL('models/', document.baseURI).href)
  }
  return worker
}

export async function runPipeline(audio: AudioBuffer): Promise<{ message: string; commands: Command[] }> {
  const message = await transcribe(await resample(audio))
  return { message, commands: extractCommands(message) }
}

async function resample(audio: AudioBuffer): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, Math.ceil(audio.duration * SAMPLE_RATE), SAMPLE_RATE)
  const source = context.createBufferSource()
  source.buffer = audio
  source.connect(context.destination)
  source.start()
  return (await context.startRendering()).getChannelData(0)
}

// Only one command is processed at a time, so replies need no ids.
function transcribe(samples: Float32Array): Promise<string> {
  const target = warmUp()
  return new Promise((resolve, reject) => {
    target.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data.text)
    target.onerror = (event) => reject(new Error(event.message))
    target.postMessage(samples)
  })
}
