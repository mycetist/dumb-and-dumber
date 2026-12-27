# Dumb and Dumber

A short cooperative game ~~for people without friends~~

![gameplay preview](preview.png)

You're given control of the second player through **voice commands**, accessible by holding `[SPACE]`. Characters can stand on one another, and the levels utilise this mechanic in interesting, and, occasionally, unapologetically difficult ways.

[Try it here!](https://mycetist.github.io/dumb-and-dumber)

## Backend

The game runs on [RayLib](https://www.raylib.com/) for Python. The second player first parses speech using Whisper, then prompts a tiny local LLM to command the character - code is in `voice/`, feel free to explore it!

All art, assets and code are original, with the exception of the web version, which, to improve performance, was rewritten in TypeScript by Claude (opus 5.6) in entirety (see `web-port` branch), and features a direct "natural language -> command" conversion script to avoid downloading a bulky model

Credits to Andrey (voice and command parsing) and Albert (level design)!