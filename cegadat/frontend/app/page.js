'use client';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';

const fmt = n => (n == null ? '–' : Number(n).toLocaleString('hu-HU'));
const adoszam = a => (a && a.length === 11 ? `${a.slice(0, 8)}-${a[8]}-${a.slice(9)}` : a || '');
const START = { q: '', minLetszam: '50', maxLetszam: '', telepules: '', teaor: '', eljaras: '' };
const COLS = [
  { k: 'nev', t: 'Cégnév' }, { k: 'adoszam', t: 'Adószám' }, { k: 'telepules', t: 'Székhely' },
  { k: 'letszam', t: 'Létszám', num: true },
];

export default function Page() {
  const [f, setF] = useState(START);
  const [sort, setSort] = useState({ k: 'letszam', dir: 'desc' });
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [stat, setStat] = useState(null);
  const [err, setErr] = useState(null);
  const [open, setOpen] = useState(null);
  const [detail, setDetail] = useState({});
  const timer = useRef();
  const size = 50;

  const params = useCallback(() => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v !== '') p.set(k, v);
    return p;
  }, [f]);

  useEffect(() => { fetch('/api/stat').then(r => r.json()).then(setStat).catch(() => {}); }, []);

  useEffect(() => {
    clearTimeout(timer.current);
    const ctl = new AbortController();
    timer.current = setTimeout(() => {
      const p = params(); p.set('page', page); p.set('size', size); p.set('sort', sort.k); p.set('dir', sort.dir);
      fetch('/api/cegek?' + p, { signal: ctl.signal })
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(d => { setData(d); setErr(null); })
        .catch(e => { if (e.name !== 'AbortError') setErr('A backend nem érhető el (' + e.message + ').'); });
    }, 250);
    return () => { clearTimeout(timer.current); ctl.abort(); };
  }, [f, sort, page, params]);

  const set = (k, v) => { setF(o => ({ ...o, [k]: v })); setPage(0); setOpen(null); };
  const toggleSort = k => { setSort(s => (s.k === k ? { k, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { k, dir: k === 'letszam' ? 'desc' : 'asc' })); setPage(0); };
  const toggle = t => {
    setOpen(o => (o === t ? null : t));
    if (!detail[t]) fetch('/api/cegek/' + t).then(r => r.json()).then(d => setDetail(o => ({ ...o, [t]: d })));
  };
  const pages = data ? Math.max(1, Math.ceil(data.total / size)) : 1;

  return (
    <main>
      <h1>Cégkereső</h1>
      <div className="sub">Forrás: NAV nyilvános adatbázisai (áfaalanyok csoportos lekérdezése, tevékenységlekérdező). Nem hiteles adat.</div>

      {stat && (
        <div className="stats">
          <div className="stat"><b>{fmt(stat.osszes)}</b><span>cég az adatbázisban</span></div>
          <div className="stat"><b>{fmt(stat.otvenFelett)}</b><span>legalább 50 fős</span></div>
          <div className="stat"><b>{fmt(stat.tevTalalat)}</b><span>cégnél van tevékenységi lista</span></div>
          <div className="stat"><b>{stat.meta?.letszam_futas_pozicio ? fmt(stat.meta.letszam_futas_pozicio) : '–'}</b><span>törzsszámig jutott a lekérdezés (33 999 999-ig tart)</span></div>
        </div>
      )}

      <div className="filters">
        <label>Cégnév vagy adószám
          <input value={f.q} onChange={e => set('q', e.target.value)} placeholder="pl. gyógyszer, 10537914" autoFocus />
        </label>
        <label>Létszám legalább
          <input type="number" min="0" value={f.minLetszam} onChange={e => set('minLetszam', e.target.value)} />
        </label>
        <label>Létszám legfeljebb
          <input type="number" min="0" value={f.maxLetszam} onChange={e => set('maxLetszam', e.target.value)} />
        </label>
        <label>Település
          <input value={f.telepules} onChange={e => set('telepules', e.target.value)} placeholder="pl. Győr" />
        </label>
        <label>Tevékenység (TEÁOR-kód vagy név)
          <input value={f.teaor} onChange={e => set('teaor', e.target.value)} placeholder="pl. 62 vagy szoftver" />
        </label>
        <label>Eljárás alatt
          <select value={f.eljaras} onChange={e => set('eljaras', e.target.value)}>
            <option value="">mindegy</option>
            <option value="nincs">nincs eljárás alatt</option>
            <option value="van">eljárás alatt áll</option>
          </select>
        </label>
      </div>

      <div className="bar">
        <div className="count">{err ? err : data ? `${fmt(data.total)} találat` : 'Betöltés…'}</div>
        <div className="pager">
          <button onClick={() => { setF(START); setPage(0); }}>Szűrők törlése</button>
          <a className="btn" href={'/api/export.csv?' + params()}>Letöltés CSV-ben</a>
          <button disabled={page === 0} onClick={() => setPage(p => p - 1)}>‹ Előző</button>
          <span>{page + 1} / {fmt(pages)}</span>
          <button disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>Következő ›</button>
        </div>
      </div>

      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              {COLS.map(c => (
                <th key={c.k} className={'sortable' + (c.num ? ' num' : '')} onClick={() => toggleSort(c.k)}>
                  {c.t}{sort.k === c.k ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                </th>
              ))}
              <th className="num">Tevékenységek</th>
            </tr>
          </thead>
          <tbody>
            {data?.rows.map(r => (
              <Fragment key={r.torzsszam}>
                <tr className="row" onClick={() => toggle(r.torzsszam)}>
                  <td>{r.nev}{r.eljaras && <span className="tag">{r.eljaras}</span>}</td>
                  <td className="mono">{adoszam(r.adoszam)}</td>
                  <td>{r.szekhely}</td>
                  <td className="num">{fmt(r.letszam)}</td>
                  <td className="num">{r.tev_db ? r.tev_db + ' db' : <span className="muted">–</span>}</td>
                </tr>
                {open === r.torzsszam && (
                  <tr className="detail"><td colSpan={5}><Detail d={detail[r.torzsszam]} /></td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
        {data && data.rows.length === 0 && <div className="empty">Nincs a szűrőknek megfelelő cég.</div>}
      </div>
    </main>
  );
}

function Detail({ d }) {
  if (!d) return <span className="muted">Betöltés…</span>;
  return (
    <div>
      <div className="muted" style={{ marginBottom: 8 }}>
        Létszámadat dátuma: {d.ceg.letszam_datum || 'nincs'} · Törzsszám: {d.ceg.torzsszam}
      </div>
      {d.tevekenysegek.length ? (
        <div className="codes">
          {d.tevekenysegek.map(t => <span className="code" key={t.teaor}><b>{t.teaor}</b>{t.nev}</span>)}
        </div>
      ) : (
        <span className="muted">
          {d.tevLekerdezve ? 'A NAV tevékenységlekérdezője nem adott listát ehhez a céghez.' : 'A tevékenységek lekérdezése ennél a cégnél még nem történt meg.'}
        </span>
      )}
      <div className="muted" style={{ marginTop: 8 }}>A NAV nem jelöli a főtevékenységet; a lista kódsorrendben áll.</div>
    </div>
  );
}
