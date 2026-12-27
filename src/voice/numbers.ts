const NUMBERS: Record<string, number> = {
  ноль: 0, один: 1, одна: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7,
  восемь: 8, девять: 9, десять: 10, пятнадцать: 15, двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50,
}
const FRACTIONS: Record<string, number> = {
  пол: 0.5, половину: 0.5, половина: 0.5, полторы: 1.5, полтора: 1.5, четверть: 0.25,
}

/** Reads a spoken number at words[i]: "две с половиной", "ноль пять", "одну целую две десятых". */
export function readNumber(words: string[], i: number): { value: number; length: number } | null {
  const word = words[i] ?? ''
  if (word in FRACTIONS) return { value: FRACTIONS[word], length: 1 }
  if (/^\d/.test(word)) return withFraction(words, i, parseFloat(word), 1)

  const whole = readInteger(words, i)
  if (!whole) return null
  let next = i + whole.length
  if (/^четверт/.test(words[next] ?? '')) return { value: whole.value / 4, length: whole.length + 1 }
  const divisor = readDivisor(words[next])
  if (divisor) return { value: whole.value / divisor, length: whole.length + 1 }

  // People often say just "ноль пять", or "две и пять секунды".
  const point = /^(цел|точка$|запятая$)/.test(words[next] ?? '')
  const and = words[next] === 'и'
  if (point || and) next++
  const digits = point || and || whole.value === 0 ? readInteger(words, next) : null
  if (digits) {
    const end = next + digits.length
    const named = readDivisor(words[end])
    if (!and || named || /^сек/.test(words[end] ?? '')) {
      const value = whole.value + digits.value / (named ?? (digits.value < 10 ? 10 : 100))
      return { value, length: end - i + (named ? 1 : 0) }
    }
  }
  return withFraction(words, i, whole.value, whole.length + (point ? 1 : 0))
}

/** Adds the end of "две с половиной" or "секунду с четвертью". */
export function withFraction(words: string[], i: number, value: number, length: number) {
  if (words[i + length] === 'с') {
    if (/^половин/.test(words[i + length + 1] ?? '')) return { value: value + 0.5, length: length + 2 }
    if (/^четверт/.test(words[i + length + 1] ?? '')) return { value: value + 0.25, length: length + 2 }
  }
  return { value, length }
}

function readInteger(words: string[], i: number): { value: number; length: number } | null {
  const value = NUMBERS[words[i]]
  if (value === undefined) return null
  const unit = NUMBERS[words[i + 1]]
  if (value >= 20 && unit > 0 && unit < 10) return { value: value + unit, length: 2 }
  return { value, length: 1 }
}

const readDivisor = (word = '') => /^десят(ых|ая|ую|ые)$/.test(word) ? 10 : /^сот(ых|ая|ую|ые)$/.test(word) ? 100 : null
