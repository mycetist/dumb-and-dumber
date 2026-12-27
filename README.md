# Dumb and Dumber

A two-character platformer for the browser. You move one character with the keyboard and
tell the other one what to do, in Russian. Speech recognition runs entirely in the browser.

| Key | Action |
|---|---|
| A / D / W | move and jump |
| Space (hold) | talk to the bot: «беги вправо две секунды и прыгни» |
| Q | pull the bot over with the rope |
| Z (hold) | zoom out |
| R | restart the level |

Add `?voice=0` to the address to drive the bot with the arrow keys instead.

## Development

```
npm install
npm run dev     # local server
npm test        # includes a frame-by-frame comparison with the original Python game
npm run build   # production build in dist/
```

## Deployment

Every push to `web-port` builds and publishes the game through `.github/workflows/deploy.yml`.
In the repository settings, set Pages → Source to "GitHub Actions" once.

## Levels

Levels are `levels/1.json`, `levels/2.json` and so on; new files are picked up automatically.
A block is `[x, y, width, height, ...tags]`:

- `finish` - finish block
- `nograss` - block without grass
- `notouch` - no collision
- `spikes` - kills on touch
- `bg` - drawn faded, behind the characters
- `signrestart`, `signq`, `signzoom`, `signgg` - signs

## Credits

The speech model in `public/models` is [vosk-model-small-ru](https://huggingface.co/alphacep/vosk-model-small-ru)
by Alpha Cephei (Apache 2.0), in the
[ONNX int8 version](https://huggingface.co/csukuangfj/vosk-model-small-ru).
