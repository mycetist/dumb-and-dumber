// Log-mel features as Kaldi computes them, which is what the speech model was trained on.
const SAMPLE_RATE = 16000
const FRAME_LENGTH = 400 // 25 ms
const FRAME_SHIFT = 160 // 10 ms
const FFT_SIZE = 512
const PREEMPHASIS = 0.97
const LOW_FREQ = 20
const HIGH_FREQ = SAMPLE_RATE / 2 - 400
const EPSILON = 1.1920928955078125e-7
export const MEL_BINS = 80

const mel = (freq: number) => 1127 * Math.log(1 + freq / 700)

const WINDOW = Float64Array.from({ length: FRAME_LENGTH }, (_, i) =>
  (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (FRAME_LENGTH - 1))) ** 0.85)

const MEL_FILTERS = Array.from({ length: MEL_BINS }, (_, bin) => {
  const low = mel(LOW_FREQ)
  const delta = (mel(HIGH_FREQ) - low) / (MEL_BINS + 1)
  const left = low + bin * delta, center = left + delta, right = center + delta
  const weights: [fftBin: number, weight: number][] = []
  for (let i = 0; i < FFT_SIZE / 2; i++) {
    const m = mel(i * SAMPLE_RATE / FFT_SIZE)
    if (m > left && m < right) weights.push([i, m <= center ? (m - left) / delta : (right - m) / delta])
  }
  return weights
})

/** Returns frames × MEL_BINS values. */
export function fbank(samples: Float32Array): Float32Array {
  const frames = Math.floor((samples.length + FRAME_SHIFT / 2) / FRAME_SHIFT)
  const features = new Float32Array(frames * MEL_BINS)
  const re = new Float64Array(FFT_SIZE)
  const im = new Float64Array(FFT_SIZE)

  for (let frame = 0; frame < frames; frame++) {
    re.fill(0)
    im.fill(0)
    const start = frame * FRAME_SHIFT + FRAME_SHIFT / 2 - FRAME_LENGTH / 2
    let mean = 0
    for (let i = 0; i < FRAME_LENGTH; i++) {
      re[i] = samples[mirror(start + i, samples.length)]
      mean += re[i] / FRAME_LENGTH
    }
    for (let i = 0; i < FRAME_LENGTH; i++) re[i] -= mean
    for (let i = FRAME_LENGTH - 1; i > 0; i--) re[i] -= PREEMPHASIS * re[i - 1]
    re[0] -= PREEMPHASIS * re[0]
    for (let i = 0; i < FRAME_LENGTH; i++) re[i] *= WINDOW[i]

    fft(re, im)
    MEL_FILTERS.forEach((weights, bin) => {
      let energy = 0
      for (const [i, weight] of weights) energy += weight * (re[i] ** 2 + im[i] ** 2)
      features[frame * MEL_BINS + bin] = Math.log(Math.max(energy, EPSILON))
    })
  }
  return features
}

/** Reflects out-of-range sample positions back into the recording. */
function mirror(index: number, length: number): number {
  while (index < 0 || index >= length) index = index < 0 ? -index - 1 : 2 * length - 1 - index
  return index
}

/** In-place radix-2 FFT. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2
    for (let k = 0; k < half; k++) {
      const angle = -2 * Math.PI * k / size
      const wr = Math.cos(angle), wi = Math.sin(angle)
      for (let a = k; a < n; a += size) {
        const b = a + half
        const tr = re[b] * wr - im[b] * wi
        const ti = re[b] * wi + im[b] * wr
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
      }
    }
  }
}
