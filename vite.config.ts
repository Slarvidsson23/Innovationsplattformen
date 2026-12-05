import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { seed } from './src/store/seed';
import { apiIndex, casesFeed, methodsFeed, openApiSpec } from './src/domain/openData';

/** Öppet API: fall och metoder som statiska JSON-filer i dist/api. */
function openData(): Plugin {
  return {
    name: 'oppna-data',
    generateBundle() {
      // Öppna data visar bara de utvalda fallen, inte demonstrationens genererade behov.
      const db = seed(undefined, { scale: false });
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
  // Demonstrationen behöver ingen Supabase-klient. Den byts mot en tom modul så att första laddningen blir mindre.
  resolve: process.env.VITE_DEMO === '1' ? { alias: { '@supabase/supabase-js': '/src/store/supabaseStub.ts' } } : undefined,
  build: {
    rollupOptions: {
      output: {
        // React och sidnavigeringen ändras sällan. I en egen fil ligger de kvar i webbläsarens cache när plattformen uppdateras.
        manualChunks: (id) => (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id) ? 'react' : undefined),
      },
    },
  },
  test: { globals: true, environment: 'node', include: ['src/**/*.test.ts'] },
});
