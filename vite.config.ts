/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative asset paths, so the build works from any GitHub Pages path.
  base: './',
  plugins: [react()],
  test: {
    include: ['src/**/*.test.ts'],
    // Spellbook's own tests need its extraction's packages, which Masterwork doesn't install.
    exclude: ['coac-spellbook/**', 'node_modules/**'],
  },
})
