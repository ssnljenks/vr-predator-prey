import { defineConfig } from 'vite';
import { existsSync, readdirSync } from 'node:fs';

// Which animal models have been added, so the game doesn't go looking for ones that aren't there.
const folder = new URL('./public/models/', import.meta.url), models = existsSync(folder) ? readdirSync(folder).filter(f => f.endsWith('.glb')) : [];

// Relative paths, so the build works at github.io/<repo>/ without knowing the repo name.
export default defineConfig({
  base: './',
  define: { MODEL_FILES: JSON.stringify(models) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1100 },
});
