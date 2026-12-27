import { readNumber, withFraction } from './numbers'

export type CommandType = 'Left' | 'Right' | 'Jump'
export interface Command { type: CommandType; duration: [start: number, end: number] }

const DEFAULT_DURATION = 1
const LONE_WORD_DURATION = 0.3 // just "вправо" is a nudge
const MIN_DURATION = 0.2
const MAX_DURATION = 5

// Step 1: words to meanings.

type Token =
  | { kind: 'action'; type: CommandType }
  | { kind: 'duration' | 'delay' | 'times'; value: number }
  | { kind: 'separator' | 'verb' | 'not' | 'continue' | 'back' | 'together' | 'before' }

const duration = (value: number): Token[] => [{ kind: 'duration', value }]
const action = (type: CommandType): Token[] => [{ kind: 'action', type }]

// The first match wins. Mostly word stems, because short commands are often transcribed
// slightly wrong: "вправый", "прыгня", "ипрыгни".
const PATTERNS: [RegExp, Token[]][] = [
  [/^очень (долго|далеко)/, duration(15)],
  [/^(долго|подольше|хорошенько|далеко|подальше|пока( не)?|до (упора|конца|края|стены))(?= |$)/, duration(8)],
  [/^(пар[ауы]|несколько) секунд\S*/, duration(2.5)],
  [/^(немно\S*|недолго|слегка|недалеко)/, duration(0.8)],
  [/^(чуть чуть|чуть\S*|чуточку|быстр\S*|мгновенно|капельку)/, duration(0.3)],
  [/^(перед этим|до этого|но сначала)/, [{ kind: 'before' }]],
  [/^(на (бегу|ходу)|продолжа\S*|не (останавлива|перестава|прекраща)\S*)/, [{ kind: 'continue' }]],
  [/^(одновременно|вместе с \S+|при этом)/, [{ kind: 'together' }]],
  [/^(и|а|но|потом|затем|после|дальше|далее|снова|опять|еще|теперь)(?= |$)/, [{ kind: 'separator' }]],
  [/^не(?= |$)/, [{ kind: 'not' }]],
  [/^\S*прыг(ая|ивая)(?= |$)/, [{ kind: 'together' }, ...action('Jump')]],
  [/^\S*(прыг|прыж|скач|скак|скок)\S*/, action('Jump')],
  [/^\S*лев\S*|^назад/, action('Left')],
  [/^\S*прав(?!ил|д|ь)\S*|^вперед/, action('Right')],
  [/^(вернись|вернуться|возвращ\S*|обратно)/, [{ kind: 'back' }]],
  [/^(по|про|при|за|до|от|пере|раз)?(бег|беж|ид[иеутя]|йд[иеу]|топа|шаг|двига|двин|ход|лети|лете)\S*/, [{ kind: 'verb' }]],
]

function tokenize(words: string[]): Token[] {
  const tokens: Token[] = []
  for (let i = 0; i < words.length;) {
    const delayed = words[i] === 'через'
    const amount = readAmount(words, delayed ? i + 1 : i)
    if (amount) {
      tokens.push({ kind: delayed && amount.kind === 'duration' ? 'delay' : amount.kind, value: amount.value })
      i += amount.length + (delayed ? 1 : 0)
      continue
    }
    const rest = words.slice(i).join(' ')
    const match = PATTERNS.map(([pattern, meaning]) => ({ text: rest.match(pattern)?.[0], meaning })).find(({ text }) => text)
    if (match) tokens.push(...match.meaning)
    i += match?.text?.split(' ').length ?? 1
  }
  return tokens
}

/** Reads "две с половиной секунды", "секунду", "три раза" or "дважды". */
function readAmount(words: string[], i: number): { kind: 'duration' | 'times'; value: number; length: number } | null {
  const word = words[i] ?? ''
  if (word === 'дважды') return { kind: 'times', value: 2, length: 1 }
  if (word === 'трижды') return { kind: 'times', value: 3, length: 1 }
  if (word === 'полсекунды') return { kind: 'duration', value: 0.5, length: 1 }
  if (/^сек(унд|$)/.test(word)) return { kind: 'duration', ...withFraction(words, i, 1, 1) }
  if (/^минут/.test(word)) return { kind: 'duration', value: 60, length: 1 }

  const number = readNumber(words, i)
  if (!number) return null
  const { value, length } = number
  const unit = words[i + length] ?? ''
  if (/^раз(а|ик|ика)?$/.test(unit)) return { kind: 'times', value: Math.min(value, 10), length: length + 1 }
  if (/^минут/.test(unit)) return { kind: 'duration', value: value * 60, length: length + 1 }
  return { kind: 'duration', value, length: length + (/^сек/.test(unit) ? 1 : 0) }
}

// Step 2: meanings to actions, one clause at a time.

interface Action {
  type: CommandType
  duration: number | null
  delay: number | null // "через секунду": counted from the start of the previous move
  together: boolean // at the same time as the previous move
}

const isMove = (item: Action) => item.type !== 'Jump'

function splitClauses(tokens: Token[]): Token[][] {
  const clauses: Token[][] = [[]]
  for (const token of tokens) {
    const clause = clauses.at(-1)!
    const has = (kind: Token['kind']) => clause.some((other) => other.kind === kind)
    // A second verb starts a new clause, except in "прыгни, продолжая идти вправо".
    if (token.kind === 'separator' || token.kind === 'before'
      || ((token.kind === 'verb' || token.kind === 'delay') && has('action') && !has('continue'))) clauses.push([])
    if (token.kind !== 'separator') clauses.at(-1)!.push(token)
  }
  return clauses
}

function readClause(tokens: Token[], previousMove: Action | undefined): { actions: Action[]; unused: number | null } {
  const actions: Action[] = []
  const has = (kind: Token['kind']) => tokens.some((token) => token.kind === kind)
  const together = has('together')
  let pending: number | null = null // a duration said before its direction
  let delay: number | null = null
  let repeat = 1
  let negated = false

  const add = (type: CommandType) => {
    actions.push({ type, duration: type === 'Jump' ? null : pending, delay, together: together && type === 'Jump' })
    if (type !== 'Jump') pending = null
    delay = null
  }

  for (const token of tokens) {
    if (token.kind === 'not') negated = true
    else if (token.kind === 'delay') delay = token.value
    else if (token.kind === 'times') repeat = token.value
    else if (token.kind === 'duration') {
      const last = actions.at(-1)
      if (last && isMove(last) && last.duration === null) last.duration = token.value
      else pending = token.value
    } else if (token.kind === 'action') {
      if (!negated) add(token.type)
      negated = false
    }
  }

  // "прыгни на бегу", "продолжай идти", "вернись": the direction follows from the last move.
  if (previousMove && !actions.some(isMove)) {
    if (has('continue')) add(previousMove.type)
    else if (has('back')) add(previousMove.type === 'Left' ? 'Right' : 'Left')
  }

  // "прыгни вправо два раза" repeats the jump.
  const repeated = actions.findIndex((item) => !isMove(item))
  const index = repeated === -1 ? 0 : repeated
  if (actions[index]) {
    for (let n = 1; n < repeat; n++) actions.splice(index, 0, { ...actions[index] })
  }
  return { actions, unused: pending }
}

/** Turns a Russian phrase such as "беги вправо две секунды и прыгни" into timed commands. */
export function extractCommands(text: string): Command[] {
  const words = text.toLowerCase().replaceAll('ё', 'е').replace(/(\d)[.,](\d)/g, '$1.$2')
    .replace(/[^а-я0-9.]+|\.(?!\d)/g, ' ').trim().split(' ')

  const actions: Action[] = []
  let lastClauseStart = 0
  for (const clause of splitClauses(tokenize(words))) {
    const found = readClause(clause, actions.findLast(isMove))
    const last = actions.at(-1)
    if (found.actions.length === 0) {
      // "беги вправо, и подольше"
      if (last && isMove(last)) last.duration ??= found.unused
      continue
    }
    if (clause[0].kind === 'before') {
      actions.splice(lastClauseStart, 0, ...found.actions)
    } else {
      lastClauseStart = actions.length
      actions.push(...found.actions)
    }
  }

  return schedule(actions, words.length === 1 ? LONE_WORD_DURATION : DEFAULT_DURATION)
}

function schedule(actions: Action[], defaultDuration: number): Command[] {
  const commands: Command[] = []
  let time = 0
  let moveStart = 0
  actions.forEach((item, i) => {
    const { type, delay } = item
    const hasMoved = actions.slice(0, i).some(isMove)
    if (type === 'Jump') {
      let start = time
      if (hasMoved && item.together) start = moveStart
      else if (delay !== null) start = moveStart + delay
      time = Math.max(time, start)
      commands.push({ type, duration: [round(start), round(start)] })
    } else {
      if (delay !== null) time = Math.max(time, moveStart + delay)
      moveStart = time
      // "беги вправо, через две секунды прыгни": keep running until the jump.
      const untilNext = actions[i + 1]?.delay ?? null
      const seconds = item.duration ?? untilNext ?? defaultDuration
      time += Math.max(MIN_DURATION, Math.min(MAX_DURATION, seconds))
      commands.push({ type, duration: [round(moveStart), round(time)] })
    }
  })
  return commands
}

const round = (value: number) => Math.round(value * 100) / 100
