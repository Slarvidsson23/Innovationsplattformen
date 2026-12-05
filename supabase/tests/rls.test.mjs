// Testar schemat och åtkomstreglerna mot en riktig Postgres i minnet (PGlite).
// Supabases auth-schema simuleras: auth.uid() läser request.jwt.claim.sub, som i Supabase.
// Kör: node supabase/tests/rls.test.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
`);
await db.exec(readFileSync(new URL('../migrations/20261205000000_innovationsplattformen.sql', import.meta.url), 'utf8'));

const U = { lina: '00000000-0000-0000-0000-000000000001', erik: '00000000-0000-0000-0000-000000000002', anna: '00000000-0000-0000-0000-000000000003',
  sara: '00000000-0000-0000-0000-000000000004', david: '00000000-0000-0000-0000-000000000005', elin: '00000000-0000-0000-0000-000000000006' };
for (const [k, id] of Object.entries(U)) await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${k}@example.se`]);
await db.exec(`update profiles set is_coordinator = true, name = 'Erik' where id = '${U.erik}';
  update profiles set support_actor_id = 'system', name = 'Anna' where id = '${U.anna}';
  update profiles set level = 'verksamhetschef', name = 'Sara' where id = '${U.sara}';
  update profiles set stodroll_id = 'arkivarie' where id = '${U.elin}';`);

async function as(who, fn) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${who ? U[who] : ''}', false);`);
  try { return await fn(); } finally { await db.exec('reset role;'); }
}
const q = async (sql, p) => (await db.query(sql, p)).rows;
let passed = 0; const ok = (name) => { passed++; console.log('✓', name); };

// 1 Profiler skapas vid första inloggningen, och ingen kan göra sig själv till mottagning.
assert.equal((await q('select count(*)::int c from profiles')).at(0).c, 6);
await as('lina', () => q(`update profiles set is_coordinator = true, name = 'Lina' where id = $1`, [U.lina]));
assert.equal((await q('select is_coordinator, name from profiles where id = $1', [U.lina]))[0].is_coordinator, false);
ok('profil skapas vid inloggning och rollen mottagning kan inte tas själv');

// 2 Utkast är privata.
const draft = { id: 'b1', title: 'Föreningar har svårt att boka lokaler', status: 'utkast', authorId: U.lina, unit: 'Kultur och bildning', theme: 'Frigöra tid',
  answers: { vem: { text: 'Föreningar', unknown: false } }, formulations: [], participants: [], sharedWith: [], commitments: [], handovers: [], decisions: [], milestones: [] };
await as('lina', () => q('select public.save_need($1::jsonb, null)', [JSON.stringify(draft)]));
assert.equal((await as('erik', () => q('select * from public.visible_needs()'))).length, 0);
ok('utkast syns bara för den som skrivit det');

// 3 Inskick: servern sätter diarienummer och registrerar handlingen. Mottagningen ser behovet.
const v1 = (await as('lina', () => q('select public.save_need($1::jsonb, 1) r', [JSON.stringify({ ...draft, status: 'inskickat', submittedAt: new Date().toISOString(), participants: [{ personId: U.lina, role: 'helhetsagare' }] })])))[0].r;
assert.match(v1.registry.dnr, /^IP\d{4}-00001$/);
const erikSees = await as('erik', () => q('select * from public.visible_needs()'));
assert.equal(erikSees.length, 1); assert.equal(erikSees[0].visible_needs._access, 'full');
const diary = await as('elin', () => q('select dnr, handling from diarium'));
assert.deepEqual(diary.map((d) => d.handling), ['Inkommet behov']);
assert.equal((await as('david', () => q('select * from diarium'))).length, 0);
ok('diarienummer sätts av servern, registrator ser diariet, andra gör det inte');

// 4 Versionskontroll: två personer kan inte skriva över varandra.
await assert.rejects(as('lina', () => q('select public.save_need($1::jsonb, 1)', [JSON.stringify({ ...v1, title: 'Ändrad' })])), /konflikt/);
ok('en gammal version kan inte skriva över en nyare');

// 5 Besked och överlämning. Mottagaren ser bara sin fråga.
const withHandover = { ...v1, status: 'pagar', participants: [...v1.participants, { personId: U.erik, role: 'samordnare' }],
  besked: { type: 'coachning', reason: 'Viktigt', nextStep: 'Intervjuer', givenBy: U.erik, at: new Date().toISOString() },
  handovers: [{ id: 'h1', fromId: U.erik, toId: U.anna, status: 'skickad', due: '2026-12-20', question: 'Kan bokningssystemet visa lediga tider?', wantedAnswer: 'Ja eller nej', supplements: [], history: [{ at: new Date().toISOString(), by: U.erik, action: 'skickad' }] }],
  commitments: [{ id: 'c1', what: 'Intervjua tre föreningar', ownerId: U.lina, status: 'pagar', due: '2026-12-15' }] };
const v2 = (await as('erik', () => q('select public.save_need($1::jsonb, $2) r', [JSON.stringify(withHandover), v1._version])))[0].r;
const annaView = (await as('anna', () => q('select * from public.visible_needs()')))[0].visible_needs;
assert.equal(annaView._access, 'recipient'); assert.equal(annaView.handovers.length, 1); assert.deepEqual(annaView.answers, {}); assert.equal(annaView.commitments.length, 0);
assert.equal((await as('anna', () => q('select * from needs'))).length, 0);
ok('mottagaren ser frågan men inte behovskortet, och kan inte läsa tabellen direkt');

// 6 Mottagaren svarar och kan bara ändra sin egen överlämning.
const answered = { ...annaView.handovers[0], status: 'bekraftad', confirmedDue: '2026-12-18', question: 'Försök att ändra frågan', history: [...annaView.handovers[0].history, { at: new Date().toISOString(), by: U.anna, action: 'bekrafta' }] };
await as('anna', () => q('select public.update_handover($1, $2::jsonb)', ['b1', JSON.stringify(answered)]));
const after = (await as('lina', () => q('select * from public.visible_needs()')))[0].visible_needs;
assert.equal(after.handovers[0].status, 'bekraftad'); assert.equal(after.handovers[0].question, 'Kan bokningssystemet visa lediga tider?'); assert.equal(after.commitments.length, 1);
await assert.rejects(as('david', () => q('select public.update_handover($1, $2::jsonb)', ['b1', JSON.stringify(answered)])), /behorighet/);
ok('mottagaren bekräftar men kan inte ändra frågan, och ingen annan kan svara i hens ställe');

// 7 Ledningen ser flödet men inget innehåll och inga personer.
const sara = (await as('sara', () => q('select * from public.visible_needs()')))[0].visible_needs;
assert.equal(sara._access, 'summary'); assert.equal(sara.title, ''); assert.deepEqual(sara.answers, {});
assert.equal(sara.handovers[0].question, ''); assert.equal(sara.commitments[0].ownerId, 'anonym-verksamhet'); assert.equal(sara.handovers[0].toId, 'anonym-stod');
assert.equal(JSON.stringify(sara).includes(U.lina), false);
assert.equal((await as('david', () => q('select * from public.visible_needs()'))).length, 0);
ok('ledningen ser flöde utan innehåll och utan personer, en medarbetare utanför ser ingenting');

// 8 Notiser syns bara för mottagarna, och påminnelser kan inte skapas av klienter.
await as('erik', () => q(`insert into events (id, actor, need_id, text, notify) values ('e1', $1, 'b1', 'Besked lämnat', $2)`, [U.erik, [U.lina]]));
assert.equal((await as('lina', () => q('select id from events'))).length, 1);
assert.equal((await as('anna', () => q('select id from events'))).length, 0);
await assert.rejects(as('erik', () => q(`insert into events (id, actor, text, notify, kind) values ('e2', $1, 'x', $2, 'paminnelse')`, [U.erik, [U.lina]])));
await as('lina', () => q(`select public.mark_read(array['e1'])`));
assert.deepEqual((await as('lina', () => q('select read from events')))[0].read, [U.lina]);
ok('notiser syns bara för mottagarna och läsmarkeras säkert');

// 9 Kollegafrågor är privata mellan två personer.
await as('lina', () => q(`insert into shared_items (kind, id, data) values ('colleague_question', 'q1', $1::jsonb)`, [JSON.stringify({ fromId: U.lina, toId: U.anna, text: 'Hur gjorde ni?' })]));
assert.equal((await as('anna', () => q(`select id from shared_items where kind = 'colleague_question'`))).length, 1);
assert.equal((await as('david', () => q(`select id from shared_items where kind = 'colleague_question'`))).length, 0);
ok('kollegafrågor syns bara för frågande och mottagare');

// 10 Avslut och verifierat fall registreras i diariet, och öppna API:t visar bara verifierade fall.
const closed = { ...after, _access: undefined, status: 'avslutad', assignment: { closure: 'avslutat', nextTimeAnswer: 'Börja med kalendern', localLeadId: U.lina },
  caseInfo: { origin: 'demo', behaviourChange: 'x', followUp: 'y', investigate: 'z' }, tests: [] };
const v3 = (await as('lina', () => q('select public.save_need($1::jsonb, $2) r', [JSON.stringify(closed), after._version])))[0].r;
await as(null, async () => { await db.exec('set role anon;'); });
let open = (await as(null, () => q('select public.open_cases() r')))[0].r;
assert.equal(open.fall.length, 0); assert.equal(open.licens.namn, 'CC0 1.0 Universal');
await as('lina', () => q('select public.save_need($1::jsonb, $2)', [JSON.stringify({ ...v3, caseInfo: { ...v3.caseInfo, origin: 'dokumenterat', review: { status: 'verifierat', verifiedAt: new Date().toISOString(), reviewers: [U.lina], approvals: [], requestedBy: U.erik, requestedAt: new Date().toISOString() } } }), v3._version]));
open = (await as(null, () => q('select public.open_cases() r')))[0].r;
assert.equal(open.fall.length, 1); assert.equal(JSON.stringify(open).includes(U.lina), false); assert.match(open.fall[0].diarienummer, /^IP/);
const handlings = (await as('elin', () => q('select handling from diarium order by at'))).map((d) => d.handling);
assert.deepEqual(handlings, ['Inkommet behov', 'Besked', 'Avslut av stödet', 'Verifierat fall']);
ok('avslut och verifiering diarieförs, öppna API:t lämnar bara verifierade fall utan personer');

// 11 Personnummer flaggas för sekretessprövning.
const p2 = { ...draft, id: 'b2', status: 'inskickat', submittedAt: new Date().toISOString(), answers: { vem: { text: 'Patient 19850101-1234', unknown: false } } };
const r2 = (await as('lina', () => q('select public.save_need($1::jsonb, null) r', [JSON.stringify(p2)])))[0].r;
assert.equal(r2.registry.secrecyCheck, true); assert.match(r2.registry.dnr, /-00002$/);
ok('text som liknar personnummer flaggas för sekretessprövning');

console.log(`\n${passed} av 11 SQL-tester godkända`);
