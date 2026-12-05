/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' gör att appen fungerar oavsett vilken undermapp den publiceras i,
// till exempel https://<konto>.github.io/innovationsplattformen/
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { globals: true, environment: 'node' },
});
