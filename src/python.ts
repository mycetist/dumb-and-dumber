// Python semantics the original relies on.

/** `a // b` for floats, which is not always Math.floor(a / b): 800 // 1.6 is 499. */
export function floorDiv(a: number, b: number): number {
  let mod = a % b
  let div = (a - mod) / b
  if (mod !== 0 && (b < 0) !== (mod < 0)) div -= 1
  const floor = Math.floor(div)
  return div - floor > 0.5 ? floor + 1 : floor
}

/** Python's `random` module (MT19937), so grass and spikes get the same variations. */
export class Random {
  private state = new Uint32Array(624)
  private index = 624

  constructor(seed: number) {
    const mt = this.state
    mt[0] = 19650218
    for (let i = 1; i < 624; i++) mt[i] = Math.imul(1812433253, mt[i - 1] ^ (mt[i - 1] >>> 30)) + i
    let i = 1
    for (let k = 0; k < 624; k++) {
      mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1664525)) + seed
      if (++i >= 624) { mt[0] = mt[623]; i = 1 }
    }
    for (let k = 0; k < 623; k++) {
      mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1566083941)) - i
      if (++i >= 624) { mt[0] = mt[623]; i = 1 }
    }
    mt[0] = 0x80000000
  }

  private next(): number {
    const mt = this.state
    if (this.index >= 624) {
      for (let k = 0; k < 624; k++) {
        const y = (mt[k] & 0x80000000) | (mt[(k + 1) % 624] & 0x7fffffff)
        mt[k] = mt[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0)
      }
      this.index = 0
    }
    let y = mt[this.index++]
    y ^= y >>> 11
    y ^= (y << 7) & 0x9d2c5680
    y ^= (y << 15) & 0xefc60000
    y ^= y >>> 18
    return y >>> 0
  }

  randint(low: number, high: number): number {
    const range = high - low + 1
    const bits = 32 - Math.clz32(range)
    let value
    do value = this.next() >>> (32 - bits)
    while (value >= range)
    return low + value
  }
}

export const random = new Random(0)
