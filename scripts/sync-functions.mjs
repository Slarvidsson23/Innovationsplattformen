// Kopierar påminnelsereglerna och typerna till Edge Functions, så att demonstrationen och servern använder samma regler.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const out = new URL('../supabase/functions/_shared/', import.meta.url);
mkdirSync(out, { recursive: true });
const head = '// GENERERAD av scripts/sync-functions.mjs från src/domain. Ändra i originalet och kör npm run sync:functions.\n';
const types = readFileSync(new URL('../src/domain/types.ts', import.meta.url), 'utf8').replace(/import\('\.\.\/content\/organisation'\)\.Niva/g, 'string');
writeFileSync(new URL('types.ts', out), head + types);
writeFileSync(new URL('reminders.ts', out), head + readFileSync(new URL('../src/domain/reminders.ts', import.meta.url), 'utf8').replace("from './types';", "from './types.ts';"));
writeFileSync(new URL('emailIntake.ts', out), head + readFileSync(new URL('../src/domain/emailIntake.ts', import.meta.url), 'utf8').replace("from './types';", "from './types.ts';"));
console.log('Kopierade types.ts, reminders.ts och emailIntake.ts till supabase/functions/_shared');
