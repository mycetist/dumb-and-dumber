import type * as Ort from 'onnxruntime-web/wasm'
import { fbank, MEL_BINS } from './fbank'

export const SAMPLE_RATE = 16000

const TAIL_SILENCE = SAMPLE_RATE / 2 // the model drops the last word without it
const BLANK = 0
const UNKNOWN = 2
const CONTEXT_SIZE = 2

/** Vosk's small Russian Zipformer transducer, decoded greedily. */
export class SpeechRecognizer {
  private ort: typeof Ort
  private encoder: Ort.InferenceSession
  private decoder: Ort.InferenceSession
  private joiner: Ort.InferenceSession
  private tokens: string[]

  private constructor(
    ort: typeof Ort, encoder: Ort.InferenceSession, decoder: Ort.InferenceSession,
    joiner: Ort.InferenceSession, tokens: string[],
  ) {
    this.ort = ort
    this.encoder = encoder
    this.decoder = decoder
    this.joiner = joiner
    this.tokens = tokens
  }

  static async load(ort: typeof Ort, read: (file: string) => Promise<Uint8Array>) {
    const files = await Promise.all(
      ['encoder.int8.onnx', 'decoder.int8.onnx', 'joiner.onnx', 'tokens.txt'].map(read))
    const sessions = []
    for (const file of files.slice(0, 3)) {
      sessions.push(await ort.InferenceSession.create(file, { executionProviders: ['wasm'] }))
    }
    const tokens = new TextDecoder().decode(files[3]).trim().split('\n').map((line) => line.split(/\s+/)[0])
    return new SpeechRecognizer(ort, sessions[0], sessions[1], sessions[2], tokens)
  }

  async transcribe(samples: Float32Array): Promise<string> {
    const { Tensor } = this.ort
    const padded = new Float32Array(samples.length + TAIL_SILENCE)
    padded.set(samples)
    const features = fbank(padded)
    const frames = features.length / MEL_BINS

    const encoded = await this.encoder.run({
      x: new Tensor('float32', features, [1, frames, MEL_BINS]),
      x_lens: new Tensor('int64', [BigInt(frames)], [1]),
    })
    const encoderOut = encoded[this.encoder.outputNames[0]]
    const [, steps, size] = encoderOut.dims
    const encoderData = encoderOut.data as Float32Array

    const history: number[] = Array(CONTEXT_SIZE).fill(BLANK)
    let decoderOut = await this.predict(history)
    for (let step = 0; step < steps; step++) {
      const joined = await this.joiner.run({
        encoder_out: new Tensor('float32', encoderData.slice(step * size, (step + 1) * size), [1, size]),
        decoder_out: decoderOut,
      })
      const logits = joined[this.joiner.outputNames[0]].data as Float32Array
      const token = logits.indexOf(logits.reduce((best, value) => Math.max(best, value), -Infinity))
      if (token === BLANK || token === UNKNOWN) continue
      history.push(token)
      decoderOut = await this.predict(history)
    }
    return history.slice(CONTEXT_SIZE).map((token) => this.tokens[token]).join('').replaceAll('▁', ' ').trim()
  }

  private async predict(history: number[]): Promise<Ort.Tensor> {
    const context = history.slice(-CONTEXT_SIZE).map(BigInt)
    const output = await this.decoder.run({ y: new this.ort.Tensor('int64', context, [1, CONTEXT_SIZE]) })
    return output[this.decoder.outputNames[0]]
  }
}
