# Dumb and Dumber: web build

A browser port of the Python game on `main`, written by Claude. This branch exists only for
the web version: https://mycetist.github.io/dumb-and-dumber/

## What changed

| | Original | Web |
|---|---|---|
| Game | Python, raylib | TypeScript, a small raylib stand-in on WebGL 2 (`src/engine`) |
| Speech to text | Whisper large-v3-turbo | [Vosk small Russian](https://huggingface.co/alphacep/vosk-model-small-ru) (Apache 2.0) on ONNX Runtime, in a worker |
| Text to commands | Qwen3-4B | hand-written parser (`src/voice/commands.ts`) |

Physics, levels and art are the same, and `tests/original.test.ts` checks the port frame by frame
against recordings of the original. Everything runs client-side. `?voice=0` switches the bot to arrow keys.

## Running

`npm install`, then `npm run dev`. `npm test` runs the tests, and pushing to `web-port` deploys.
