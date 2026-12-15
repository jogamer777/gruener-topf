import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { mockApi } from './vite.mock.ts'

// https://vite.dev/config/
export default defineConfig({
  // Relative Pfade: der ESP liefert die App unter "/" aus (HashRouter).
  base: './',
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    mockApi(),   // nur im Dev-Server aktiv (apply: 'serve'), nicht im Build
  ],
  build: {
    target: 'es2022',
    // Ein einziges Bundle, keine Mini-Chunks (weniger Requests auf dem ESP)
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: { codeSplitting: false },
    },
  },
})
