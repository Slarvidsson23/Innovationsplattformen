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
import { readdirSync } from 'node:fs';
const dir = new URL('../migrations/', import.meta.url);
for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8'));

const U = { lina: '00000000-0000-0000-0000-000000000001', erik: '00000000-0000-0000-0000-000000000002', anna: '00000000-0000-0000-0000-000000000003',
  sara: '00000000-0000-0000-0000-000000000004', david: '00000000-0000-0000-0000-000000000005', elin: '00000000-0000-0000-0000-000000000006' };
for (const [k, id] of Object.entries(U)) await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${k}@example.se`]);
await db.exec(`update profiles set is_coordinator = true, name = 'Erik' where id = '${U.erik}';
  update profiles set support_actor_id = 'system', name = 'Anna' where id = '${U.anna}';
  update profiles set level = 'verksamhetschef', name = 'Sara' where id = '${U.sara}';
  update profiles set stodroll_id = 'arkivarie' where id = '${U.elin}';`);

async function as(who, fn) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${who ? U[who] : ''}', false);`);
  try { return await fn(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);"); }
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

// 12 Roller ges bara av administratörer, och ändringen loggas.
await db.exec(`update profiles set is_admin = true where id = '${U.sara}'`);
await assert.rejects(as('lina', () => q('select public.set_roles($1, true, false)', [U.anna])), /behorighet/);
await as('sara', () => q('select public.set_roles($1, true, false)', [U.anna]));
assert.equal((await q('select is_coordinator from profiles where id = $1', [U.anna]))[0].is_coordinator, true);
const rollLogg = await as('sara', () => q(`select beskrivning from audit_log where tabell = 'profiles' and handling = 'roll' and rad = $1`, [U.anna]));
assert.match(rollLogg.at(-1).beskrivning, /Fick rollen mottagning/);
await assert.rejects(as('sara', () => q('select public.set_roles($1, false, false)', [U.sara])), /minst en administratör/);
ok('roller ges bara av administratörer, loggas och den sista administratören kan inte tas bort');

// 13 Loggen visar vilka fält som ändrats, men bara för administratör och registrator.
const needLog = await as('sara', () => q(`select handling, falt, beskrivning from audit_log where tabell = 'needs' and rad = 'b1' order by id`));
assert.equal(needLog[0].handling, 'skapad'); assert.ok(needLog.some((r) => r.falt.includes('handovers')));
assert.ok(needLog.some((r) => /utkast → inskickat/.test(r.beskrivning)));
assert.equal((await as('lina', () => q('select * from audit_log'))).length, 0);
assert.ok((await as('elin', () => q('select * from audit_log'))).length > 0);
await assert.rejects(as('sara', () => q('delete from audit_log')));
ok('loggen visar vem som ändrade vilka fält, bara för administratör och registrator, och går inte att radera');

// 14 Registerutdrag och borttaget konto.
const mine = (await as('lina', () => q('select public.my_data() r')))[0].r;
assert.equal(mine.profil.id, U.lina); assert.ok(mine.behov.length >= 1); assert.ok(mine.notiser.length >= 1);
await as('anna', () => q('select public.delete_my_account()'));
const annaRow = (await q('select name, email from profiles where id = $1', [U.anna]))[0];
assert.equal(annaRow.name, 'Borttagen användare'); assert.equal(annaRow.email, null);
assert.equal((await q('select count(*)::int c from auth.users where id = $1', [U.anna]))[0].c, 0);
assert.ok((await q(`select 1 from needs where id = 'b1'`)).length === 1);
ok('registerutdrag ger allt om personen, borttaget konto anonymiseras men handlingarna finns kvar');

// 15 Gallring tar gamla utkast och notiser men aldrig inskickade behov.
await as('lina', () => q('select public.save_need($1::jsonb, null)', [JSON.stringify({ ...draft, id: 'gammal' })]));
await db.exec(`set session_replication_role = replica; update needs set updated_at = now() - interval '13 months' where id in ('gammal', 'b2'); update events set at = now() - interval '25 months'; set session_replication_role = origin;`);
await assert.rejects(as('lina', () => q('select public.run_gallring()')), /behorighet/);
const g = (await as('sara', () => q('select public.run_gallring() r')))[0].r;
assert.equal(g.utkast, 1); assert.equal(g.notiser, 1);
assert.equal((await q(`select id from needs where id in ('gammal','b2')`)).map((r) => r.id).join(), 'b2');
ok('gallring tar bort gamla utkast och notiser men aldrig inskickade behov');

// 16 Redaktör: bara administratören ger rollen, och bara redaktörer ändrar innehållet.
await as('lina', () => q(`update profiles set is_editor = true where id = $1`, [U.lina]));
assert.equal((await q('select is_editor from profiles where id = $1', [U.lina]))[0].is_editor, false);
const content = JSON.stringify({ id: 'method:intervju', kind: 'method', targetId: 'intervju', fields: { tip: 'Fråga om senaste gången.' }, by: U.lina, at: new Date().toISOString(), history: [] });
await assert.rejects(as('lina', () => q(`insert into shared_items (kind, id, data) values ('content', 'method:intervju', $1::jsonb)`, [content])));
await as('sara', () => q('select public.set_roles($1, false, false, true)', [U.lina]));
assert.match((await as('sara', () => q(`select beskrivning from audit_log where handling = 'roll' and rad = $1 order by id desc limit 1`, [U.lina])))[0].beskrivning, /Fick rollen redaktör/);
await as('lina', () => q(`insert into shared_items (kind, id, data) values ('content', 'method:intervju', $1::jsonb)`, [content]));
assert.equal((await as('david', () => q(`select count(*)::int c from shared_items where kind = 'content'`)))[0].c, 1);
await as('david', () => q(`update shared_items set data = '{}' where kind = 'content'`));
assert.equal((await q(`select data->'fields'->>'tip' t from shared_items where kind = 'content'`))[0].t, 'Fråga om senaste gången.');
await as('sara', () => q('select public.set_roles($1, true, true)', [U.sara]));
assert.equal((await q('select is_editor from profiles where id = $1', [U.lina]))[0].is_editor, true);
ok('bara administratören ger rollen redaktör, och bara redaktörer ändrar metodkort och stödkatalog');

// 17 Utmaningsfrågor ställs av ledningen eller stödteamet. Scenarier kan alla dela.
const ch = JSON.stringify({ id: 'utm1', question: 'Hur påverkar tätare störningar tillgången?', why: 'Beredskapsplanen', horizon: '1–3 år', status: 'oppen', by: U.sara, at: new Date().toISOString() });
await assert.rejects(as('david', () => q(`insert into shared_items (kind, id, data) values ('challenge', 'utm1', $1::jsonb)`, [ch])));
await as('sara', () => q(`insert into shared_items (kind, id, data) values ('challenge', 'utm1', $1::jsonb)`, [ch]));
await as('david', () => q(`insert into shared_items (kind, id, data) values ('scenario', 'sc1', '{"id":"sc1","title":"Längre avbrott"}'::jsonb)`));
await as('lina', () => q(`update shared_items set data = data || '{"needId":"b1"}' where kind = 'scenario' and id = 'sc1'`));
assert.equal((await q(`select data->>'needId' n from shared_items where id = 'sc1'`))[0].n, 'b1');
ok('utmaningsfrågor ställs av ledningen, scenarier delas och kopplas till behov av alla');

// 18 Utlämnande: registratorn ser den diarieförda delen, och utlämnandet loggas.
await assert.rejects(as('david', () => q('select public.disclosure_view($1)', ['b1'])), /behorighet/);
const rec = (await as('elin', () => q('select public.disclosure_view($1) r', ['b1'])))[0].r;
assert.equal(rec.answers.vem.text, 'Föreningar'); assert.match(rec.registry.dnr, /^IP/); assert.deepEqual(rec.commitments, []);
await assert.rejects(as('david', () => q('select public.log_disclosure($1, $2)', ['b1', 'test'])), /behorighet/);
await as('elin', () => q('select public.log_disclosure($1, $2)', ['b1', 'IP2026-00001: 1 uppgift maskerad']));
assert.equal((await as('elin', () => q(`select count(*)::int c from audit_log where handling = 'utlamnad' and rad = 'b1'`)))[0].c, 1);
ok('registratorn ser bara den diarieförda delen, och varje utlämnande loggas');

// 19 Beslutsmandat för hinder: verksamhetschefen kan skicka och begära komplettering, men bara direktören i rätt förvaltning beslutar.
await db.exec(`update profiles set level = 'direktor', forvaltning_id = 'trafik' where id = '${U.david}'; update profiles set level = 'verksamhetschef' where id = '${U.lina}';`);
const hinder = { id: 'h1', description: 'Biljettsystemet saknar stöd för byten', owningFunction: 'IT-centrum', level: 'forvaltning', forvaltningId: 'trafik', status: 'nytt', needIds: ['b1'], createdBy: U.erik, at: new Date().toISOString() };
await as('erik', () => q(`insert into shared_items (kind, id, data) values ('obstacle', 'h1', $1::jsonb)`, [JSON.stringify(hinder)]));
await assert.rejects(as('lina', () => q(`update shared_items set data = data || $1::jsonb where kind = 'obstacle' and id = 'h1'`, [JSON.stringify({ decision: { text: 'Vi gör så', at: 'x', by: U.lina } })])), /mandat/);
await as('lina', () => q(`update shared_items set data = data || $1::jsonb where kind = 'obstacle' and id = 'h1'`, [JSON.stringify({ requests: [{ kind: 'komplettering', text: 'Hur många berörs?', by: U.lina, at: 'x' }] })]));
await as('david', () => q(`update shared_items set data = data || $1::jsonb where kind = 'obstacle' and id = 'h1'`, [JSON.stringify({ decision: { text: 'IT prioriterar byten i nästa version', at: 'x', by: U.david } })]));
assert.equal((await q(`select data->'decision'->>'by' b from shared_items where id = 'h1'`))[0].b, U.david);
await assert.rejects(as('lina', () => q(`update shared_items set data = data || $1::jsonb where kind = 'obstacle' and id = 'h1'`, [JSON.stringify({ deciderId: U.lina })])), /stödteamet/);
ok('bara den som har mandat sparar ett beslut om ett hinder, andra kan begära komplettering');

// 20 Registrering: med regeln domäner hamnar andra adresser i kön och ser inget förrän en administratör godkänner.
await as('sara', () => q(`update signup_policy set mode = 'domaner', domains = array['example.se']`));
const U2 = { kim: '00000000-0000-0000-0000-000000000011', ola: '00000000-0000-0000-0000-000000000012' };
await db.query('insert into auth.users (id, email) values ($1, $2)', [U2.kim, 'kim@gmail.com']);
await db.query('insert into auth.users (id, email) values ($1, $2)', [U2.ola, 'ola@example.se']);
assert.equal((await q('select approval from profiles where id = $1', [U2.kim]))[0].approval, 'vantar');
assert.equal((await q('select approval from profiles where id = $1', [U2.ola]))[0].approval, 'godkand');
const asKim = async (fn) => { await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${U2.kim}', false);`); try { return await fn(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);"); } };
assert.equal((await asKim(() => q('select * from public.visible_needs()'))).length, 0);
assert.equal((await asKim(() => q('select id from profiles'))).length, 1);
await asKim(() => q(`update profiles set approval = 'godkand' where id = $1`, [U2.kim]));
assert.equal((await q('select approval from profiles where id = $1', [U2.kim]))[0].approval, 'vantar');
await assert.rejects(as('lina', () => q(`select public.set_approval($1, 'godkand')`, [U2.kim])), /behorighet/);
await as('sara', () => q(`select public.set_approval($1, 'godkand', 'Konsult i projektet')`, [U2.kim]));
assert.ok((await asKim(() => q('select id from profiles'))).length > 1);
assert.ok((await q(`select count(*)::int c from audit_log where rad = $1`, [U2.kim]))[0].c >= 1);
ok('registrering: andra domäner väntar, ser inget och godkänns bara av en administratör');

// 21 Portföljen: bara stödteamet kopplar ihop behov och fattar portföljbeslut. Genomgångarna ser stödteamet och ledningen.
const cur21 = async () => (await q('select data, version from needs where id = $1', [v1.id]))[0];
let c21 = await cur21();
await as('lina', () => q('select public.save_need($1::jsonb, $2)', [JSON.stringify({ ...c21.data, portfolio: [{ choice: 'driv', reason: 'Jag bestämmer själv' }], groupId: 'grupp-x' }), c21.version]));
c21 = await cur21();
assert.equal(c21.data.portfolio, undefined); assert.equal(c21.data.groupId, undefined);
await as('erik', () => q('select public.save_need($1::jsonb, $2)', [JSON.stringify({ ...c21.data, portfolio: [{ choice: 'vanta', reason: 'Kapaciteten räcker inte i vår', reviewAt: '2027-03-01' }], groupId: 'grupp-1' }), c21.version]));
c21 = await cur21();
assert.equal(c21.data.portfolio[0].choice, 'vanta'); assert.equal(c21.data.groupId, 'grupp-1');
await assert.rejects(as('lina', () => q(`insert into shared_items (kind, id, data, created_by) values ('need_group', 'grupp-2', '{}', $1)`, [U.lina])));
await as('erik', () => q(`insert into shared_items (kind, id, data, created_by) values ('need_group', 'grupp-1', '{"title":"Ombokning"}', $1), ('portfolio_review', 'g-1', '{"note":"Kvartal"}', $1)`, [U.erik]));
assert.equal((await as('elin', () => q(`select id from shared_items where kind = 'need_group'`))).length, 1);
assert.equal((await as('elin', () => q(`select id from shared_items where kind = 'portfolio_review'`))).length, 0);
assert.equal((await as('sara', () => q(`select id from shared_items where kind = 'portfolio_review'`))).length, 1);
assert.equal((await as('erik', () => q(`update shared_items set data = '{}' where kind = 'portfolio_review' returning id`))).length, 0);
ok('portföljen: bara stödteamet kopplar ihop och beslutar, genomgångarna ändras aldrig i efterhand');

console.log(`\n${passed} av 21 SQL-tester godkända`);
