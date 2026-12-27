import { expect, test } from 'vitest'
import { extractCommands } from '../src/voice/commands'

const parse = (text: string) => extractCommands(text).map(({ type, duration }) => [type, ...duration])

// Answers given by the original game's Qwen3-4B.
test.each([
  ['Прыгай', [['Jump', 0, 0]]],
  ['Вправо', [['Right', 0, 0.3]]],
  ['Иди вперёд', [['Right', 0, 1]]],
  ['Беги налево', [['Left', 0, 1]]],
  ['Немного назад', [['Left', 0, 0.8]]],
  ['Беги вправо и прыгни', [['Right', 0, 1], ['Jump', 1, 1]]],
  ['Прыгни направо две секунды', [['Jump', 0, 0], ['Right', 0, 2]]],
  ['Две секунды вправо, три секунды влево', [['Right', 0, 2], ['Left', 2, 5]]],
  ['Вправо две секунды влево три секунды', [['Right', 0, 2], ['Left', 2, 5]]],
  ['Чуть-чуть вправо, потом прыгни, потом долго влево', [['Right', 0, 0.3], ['Jump', 0.3, 0.3], ['Left', 0.3, 5.3]]],
  ['Беги направо две с половиной секунды', [['Right', 0, 2.5]]],
  ['Беги вправо 10 секунд', [['Right', 0, 5]]],
  ['Прыгни три раза', [['Jump', 0, 0], ['Jump', 0, 0], ['Jump', 0, 0]]],
  ['Не беги влево', []],
  ['Привет, как дела', []],
  ['Стой', []],
])('matches the original LLM: %s', (text, expected) => {
  expect(parse(text)).toEqual(expected)
})

test.each([
  ['прыгни вправо', [['Jump', 0, 0], ['Right', 0, 1]]], // the LLM forgets one of the two
  ['не прыгай иди влево', [['Left', 0, 1]]],
  ['ипрыгни', [['Jump', 0, 0]]], // typical transcription slips
  ['быстро вправый прыжок', [['Right', 0, 0.3], ['Jump', 0.3, 0.3]]],
  ['это правильно', []],
  ['', []],
])('parses: %s', (text, expected) => {
  expect(parse(text)).toEqual(expected)
})
