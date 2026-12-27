export type CommandType = 'Left' | 'Right' | 'Jump'
export interface Command { type: CommandType; duration: [start: number, end: number] }

// Word stems rather than whole words, because short commands are often transcribed
// slightly wrong: "вправый", "прыгня", "ипрыгни".
const ACTIONS: [CommandType, RegExp][] = [
  ['Jump', /прыг|прыж|скач|скак|скок/],
  ['Left', /лев|назад/],
  ['Right', /прав(?!ил|д|ь)|впер[её]д/],
]
const MOVE_VERB = /^(по|про|при|за|до|от|пере)?(бег|беж|ид[иеёу]|йд[иеёу]|топа|шаг|двига|двин|ход)/
const SEPARATOR = /^(и|а|потом|затем|после|дальше|далее|снова|опять|еще|теперь)$/

const VAGUE_DURATIONS: [RegExp, number][] = [
  [/^очень (долго|далеко)/, 15],
  [/^(долго|подольше|хорошенько|далеко|подальше)/, 8],
  [/^(пар[ауы]|несколько) секунд/, 2.5],
  [/^(немно|недолго|слегка|недалеко)/, 0.8],
  [/^(чуть чуть|чуть|чуточку|быстр|мгновенно|капельку)/, 0.3],
]

const NUMBERS: Record<string, number> = {
  пол: 0.5, полсекунды: 0.5, полторы: 1.5, полтора: 1.5,
  один: 1, одна: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7,
  восемь: 8, девять: 9, десять: 10, пятнадцать: 15, двадцать: 20, тридцать: 30,
}

const DEFAULT_DURATION = 1
const LONE_WORD_DURATION = 0.3 // just "вправо" is a nudge
const MIN_DURATION = 0.2
const MAX_DURATION = 5

interface Action { type: CommandType; duration: number | null; clause: number }

/** Turns a Russian phrase such as "беги вправо две секунды и прыгни" into timed commands. */
export function extractCommands(text: string): Command[] {
  const words = text.toLowerCase().replaceAll('ё', 'е').replace(/(\d)[.,](\d)/g, '$1.$2')
    .replace(/[^а-я0-9.]+|\.(?!\d)/g, ' ').trim().split(' ')

  const actions: Action[] = []
  let clause = 0
  let clauseHasAction = false
  let negated = false
  let repeat = 1
  let pending: number | null = null // a duration said before its direction

  const nextClause = () => {
    clause++
    clauseHasAction = false
    negated = false
    repeat = 1
  }
  const setDuration = (seconds: number) => {
    const last = actions.at(-1)
    if (last && last.clause === clause && last.type !== 'Jump' && last.duration === null) last.duration = seconds
    else pending = seconds
  }

  for (let i = 0; i < words.length;) {
    const word = words[i]
    const rest = words.slice(i).join(' ')

    if (SEPARATOR.test(word)) { nextClause(); i++; continue }
    if (word === 'не') { negated = true; i++; continue }
    if (MOVE_VERB.test(word) && clauseHasAction) nextClause()

    const vague = VAGUE_DURATIONS.find(([pattern]) => pattern.test(rest))
    if (vague) {
      setDuration(vague[1])
      i += rest.match(vague[0])![0].split(' ').length
      continue
    }

    const amount = parseAmount(words, i)
    if (amount) {
      if (amount.unit === 'times') {
        const last = actions.at(-1)
        if (last?.clause === clause) for (let n = 1; n < amount.value; n++) actions.push({ ...last })
        else repeat = amount.value
      } else {
        setDuration(amount.value)
      }
      i += amount.length
      continue
    }

    const type = ACTIONS.find(([, stem]) => stem.test(word))?.[0]
    if (type) {
      if (!negated) {
        const duration = type === 'Jump' ? null : pending
        if (type !== 'Jump') pending = null
        for (let n = 0; n < repeat; n++) actions.push({ type, duration, clause })
      }
      clauseHasAction = true
      negated = false
      repeat = 1
    }
    i++
  }

  const fallback = words.length === 1 ? LONE_WORD_DURATION : DEFAULT_DURATION
  let time = 0
  return actions.map(({ type, duration }) => {
    const start = time
    if (type !== 'Jump') time += Math.max(MIN_DURATION, Math.min(MAX_DURATION, duration ?? fallback))
    return { type, duration: [round(start), round(time)] }
  })
}

/** Reads "две с половиной секунды", "5 секунд", "секунду", "три раза" or "дважды". */
function parseAmount(words: string[], i: number): { value: number; unit: 'seconds' | 'times'; length: number } | null {
  if (words[i] === 'дважды') return { value: 2, unit: 'times', length: 1 }
  if (words[i] === 'трижды') return { value: 3, unit: 'times', length: 1 }
  if (/^(секунд|сек$)/.test(words[i])) return { value: 1, unit: 'seconds', length: 1 }
  if (/^минут/.test(words[i])) return { value: 60, unit: 'seconds', length: 1 }

  let value = NUMBERS[words[i]] ?? (/^\d/.test(words[i]) ? parseFloat(words[i]) : NaN)
  if (Number.isNaN(value)) return null
  let length = 1
  if (words[i + length] === 'с' && /^половин/.test(words[i + length + 1] ?? '')) {
    value += 0.5
    length += 2
  }
  const unit = words[i + length] ?? ''
  if (/^раз/.test(unit)) return { value: Math.min(value, 10), unit: 'times', length: length + 1 }
  if (/^минут/.test(unit)) return { value: value * 60, unit: 'seconds', length: length + 1 }
  if (/^сек/.test(unit)) length++
  return { value, unit: 'seconds', length }
}

const round = (value: number) => Math.round(value * 100) / 100
