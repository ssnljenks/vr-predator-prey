import { defineConfig } from 'vite';

// Relative paths, so the build works at github.io/<repo>/ without knowing the repo name.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
