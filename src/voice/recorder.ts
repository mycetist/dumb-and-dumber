// Reopening the microphone takes long enough to swallow a short "прыгни", so it
// stays open for a while between commands.
const KEEP_OPEN_MS = 30_000

const CAPTURE_WORKLET = `registerProcessor('capture', class extends AudioWorkletProcessor {
  process([[channel]]) { if (channel) this.port.postMessage(channel.slice()); return true }
})`

interface Microphone { context: AudioContext; stream: MediaStream }

export class Recorder {
  /** True while audio is really being captured, which is when the mic icon shows. */
  recording = false

  private held = false
  private chunks: Float32Array<ArrayBuffer>[] = []
  private microphone: Promise<Microphone> | null = null
  private sampleRate = 0
  private closeTimer: ReturnType<typeof setTimeout> | undefined

  async start() {
    this.held = true
    this.chunks = []
    clearTimeout(this.closeTimer)
    try {
      this.microphone ??= this.open()
      this.sampleRate = (await this.microphone).context.sampleRate
      // The key may have been let go while the browser was asking for permission.
      this.recording = this.held
    } catch (error) {
      console.error('microphone unavailable:', error)
      this.microphone = null
    }
  }

  stop(): AudioBuffer | null {
    const wasRecording = this.recording
    this.held = false
    this.recording = false
    clearTimeout(this.closeTimer)
    this.closeTimer = setTimeout(() => this.close(), KEEP_OPEN_MS)

    const length = this.chunks.reduce((sum, chunk) => sum + chunk.length, 0)
    if (!wasRecording || length === 0) return null
    const audio = new AudioBuffer({ length, sampleRate: this.sampleRate })
    let offset = 0
    for (const chunk of this.chunks) {
      audio.copyToChannel(chunk, 0, offset)
      offset += chunk.length
    }
    return audio
  }

  private async open(): Promise<Microphone> {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } })
    const context = new AudioContext()
    const workletUrl = URL.createObjectURL(new Blob([CAPTURE_WORKLET], { type: 'text/javascript' }))
    await context.audioWorklet.addModule(workletUrl)
    URL.revokeObjectURL(workletUrl)

    const capture = new AudioWorkletNode(context, 'capture', { numberOfOutputs: 0 })
    capture.port.onmessage = ({ data }) => { if (this.recording) this.chunks.push(data) }
    context.createMediaStreamSource(stream).connect(capture)
    await context.resume()
    return { context, stream }
  }

  private async close() {
    const microphone = this.microphone
    this.microphone = null
    const opened = await microphone?.catch(() => null)
    opened?.stream.getTracks().forEach((track) => track.stop())
    await opened?.context.close()
  }
}
