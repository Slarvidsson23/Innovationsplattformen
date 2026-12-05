import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { saveFile } from '../components/share';
import { useStore } from '../store/StoreContext';
import { CoordinationNav } from '../components/SubNav';
import { FilterBar, PageHeader, Tag, useFacets, useViewState } from '../components/kit';
import { Icon } from '../components/ui';
import { DNR_PREFIX, diaryCsv } from '../domain/diarium';
import { formatDate } from '../domain/util';
import type { DiaryEntry, Person } from '../domain/types';

/** Diariet med rubriker och namn: registrator och stödteamet. Ledningen ser sammanställningar, inte enskilda ärenden,
 *  och kan begära ut handlingar som alla andra. */
export function canSeeDiary(p: Person | null | undefined) {
  return !!p && (!!p.isCoordinator || p.stodrollId === 'arkivarie');
}

function download(name: string, text: string, type: string) {
  void saveFile(name, text, type);
}

/** Diariet: registrerade handlingar per ärende, med export till regionens diarium. */
export default function DiariumPage() {
  const { db, me, person } = useStore();
  const entries = useMemo(() => [...(db.diarium ?? [])].sort((a, b) => b.at.localeCompare(a.at)), [db.diarium]);
  const [state, set] = useViewState('diarium', { q: '', sel: {}, sort: 'nyast', group: 'ingen', view: 'lista' });
  const defs = useMemo(() => [
    { id: 'handling', label: 'Handling', icon: 'doc' as const, get: (e: DiaryEntry) => [e.handling] },
    { id: 'forv', label: 'Förvaltning', icon: 'building' as const, get: (e: DiaryEntry) => [e.unit], color: true },
    { id: 'ar', label: 'År', icon: 'clock' as const, get: (e: DiaryEntry) => [e.at.slice(0, 4)] },
    { id: 'sekretess', label: 'Sekretessprövning', icon: 'shield' as const, get: (e: DiaryEntry) => [e.secrecyCheck ? 'Behövs' : 'Behövs inte'] },
  ], []);
  const text = useCallback((e: DiaryEntry) => `${e.dnr} ${e.title} ${e.unit} ${e.handling}`, []);
  const { shown, facets } = useFacets(entries, state, defs, text);

  if (!canSeeDiary(me)) {
    return <div className="page page-narrow"><PageHeader eyebrow="Diarium" icon="doc" title="För registrator och stödteamet" lead="Diariet visar registrerade handlingar med rubriker och namn. Ditt eget behov visar sitt diarienummer i behovet och i kvittensen. Ledningen ser sammanställningar under Översikt, och kan begära ut handlingar som alla andra." /></div>;
  }
  const cases = new Set(entries.map((e) => e.dnr)).size;
  const nameOf = (id: string) => person(id)?.name ?? (id === 'system' ? 'Verktyget' : id);
  const sorted = state.sort === 'dnr' ? [...shown].sort((a, b) => a.dnr.localeCompare(b.dnr) || a.at.localeCompare(b.at)) : shown;

  return (
    <div className="page stack-lg">
      <CoordinationNav />
      <PageHeader eyebrow="Diarium" icon="doc" title={`${cases} ärenden, ${entries.length} handlingar`}
        lead={<>Ett inskickat behov kan vara en allmän handling och registreras därför med diarienummer. Besked, avslut av stödet och verifierade fall registreras i samma ärende. Ärendeserien heter <b>{DNR_PREFIX}</b> i demonstrationen. Registraturen avgör den riktiga serien.</>}
        primary={<button className="btn btn-primary" onClick={() => download('arendeforteckning.csv', '﻿' + diaryCsv(shown, nameOf), 'text/csv;charset=utf-8')}><Icon name="save" size={18} /> Exportera för diariet (CSV)</button>}
        secondary={<><Link to="/admin/logg" className="btn btn-ghost">Logg över ändringar</Link><button className="btn" onClick={() => download('arendeforteckning.json', JSON.stringify(shown, null, 2), 'application/json')}>JSON</button></>} />
      <FilterBar label="Sök i diariet" state={state} set={set} facets={facets} total={entries.length} shown={shown.length} placeholder="Sök på diarienummer, rubrik eller förvaltning"
        sorts={[['nyast', 'Senast registrerad'], ['dnr', 'Diarienummer']]} />
      {shown.length === 0 ? <p className="tertiary">Inga handlingar matchar. Handlingar registreras när ett behov skickas in.</p> : (
        <div className="table-wrap">
          <table className="ntable table-cards">
            <thead><tr><th>Diarienummer</th><th>Datum</th><th>Handling</th><th>Rubrik</th><th>Förvaltning</th><th>Registrerad av</th><th><span className="sr-only">Lämna ut</span></th></tr></thead>
            <tbody>
              {sorted.map((e, i) => (
                <tr key={e.dnr + e.handling + i}>
                  <td data-label="Diarienummer" className="tabular" style={{ fontWeight: 700 }}>{e.dnr}</td>
                  <td data-label="Datum" className="tabular small">{formatDate(e.at)}</td>
                  <td data-label="Handling" className="small">{e.handling}{e.secrecyCheck && <span className="chip chip-wait" style={{ marginLeft: 6 }}><Icon name="shield" size={12} /> Sekretessprövas</span>}</td>
                  <td data-label="Rubrik" className="t-title"><Link to={`/behov/${e.needId}`}>{e.title}</Link></td>
                  <td data-label="Förvaltning"><Tag value={e.unit} /></td>
                  <td data-label="Registrerad av" className="small">{nameOf(e.by)}</td>
                  <td data-label="">{e.handling === 'Inkommet behov' && <Link className="btn btn-small btn-ghost" to={`/behov/${e.needId}/utskrift/allman`} aria-label={`Lämna ut ${e.dnr} som allmän handling`}><Icon name="doc" size={14} /> Lämna ut</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="tertiary"><Icon name="shield" size={14} /> Diariet visar rubrik, förvaltning och handling. Själva behovskortet lämnas ut efter sekretessprövning: välj Lämna ut, pröva varje uppgift och ladda ned en PDF. Exporten är en ärendeförteckning som registraturen kan läsa in i regionens diarium.</p>
    </div>
  );
}
