import * as ort from 'onnxruntime-web/wasm'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { SpeechRecognizer } from './speech'

ort.env.wasm.wasmPaths = { wasm: wasmUrl }
ort.env.wasm.numThreads = 1 // threads need headers that GitHub Pages cannot send

let modelsUrl = ''

async function download(file: string): Promise<Uint8Array> {
  const response = await fetch(modelsUrl + file)
  if (!response.ok) throw new Error(`Could not load ${file}: ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

let recognizer: Promise<SpeechRecognizer> | null = null
function getRecognizer() {
  // Forget a failed download, so that the next command tries again.
  recognizer ??= SpeechRecognizer.load(ort, download).catch((error) => {
    recognizer = null
    throw error
  })
  return recognizer
}
// The first message says where the model files are, the rest are recordings.
self.onmessage = async ({ data }: MessageEvent<string | Float32Array>) => {
  if (typeof data === 'string') {
    modelsUrl = data
    getRecognizer().catch((error) => console.error('speech model:', error))
    return
  }
  try {
    self.postMessage({ text: await (await getRecognizer()).transcribe(data) })
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
