import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './', // relative URLs, so it works from any GitHub Pages path
  build: { target: 'es2023', assetsInlineLimit: 0 },
  worker: { format: 'es' },
})
