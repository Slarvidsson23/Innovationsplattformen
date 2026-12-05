import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { seed } from './src/store/seed';
import { apiIndex, casesFeed, methodsFeed, openApiSpec } from './src/domain/openData';

/** Öppet API: fall och metoder som statiska JSON-filer i dist/api. */
function openData(): Plugin {
  return {
    name: 'oppna-data',
    generateBundle() {
      const db = seed();
      const emit = (fileName: string, data: unknown) => this.emitFile({ type: 'asset', fileName, source: JSON.stringify(data, null, 2) });
      emit('api/index.json', apiIndex());
      emit('api/fall.json', casesFeed(db));
      emit('api/metoder.json', methodsFeed());
      emit('api/openapi.json', openApiSpec());
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), openData()],
  test: { globals: true, environment: 'node', include: ['src/**/*.test.ts'] },
});
