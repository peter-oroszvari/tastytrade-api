const express = require('express');
const { db, norm } = require('./db');
const importer = require('./import');

const app = express();
const PORT = process.env.PORT || 4000;
const REFRESH_MIN = Number(process.env.REFRESH_MIN ?? 10); // 0 = nincs automatikus újratöltés

const SORT = { nev: 'c.nev_norm', letszam: 'c.letszam', telepules: 'c.telepules_norm', adoszam: 'c.adoszam' };

function where(q) {
  const w = [], p = [];
  if (q.q) {
    const s = norm(String(q.q).trim());
    if (/^\d[\d-]*$/.test(s)) { w.push('c.adoszam LIKE ?'); p.push(s.replace(/-/g, '') + '%'); }
    else for (const part of s.split(/\s+/).filter(Boolean)) { w.push('c.nev_norm LIKE ?'); p.push('%' + part + '%'); }
  }
  if (q.minLetszam !== undefined && q.minLetszam !== '') { w.push('c.letszam >= ?'); p.push(Number(q.minLetszam)); }
  if (q.maxLetszam !== undefined && q.maxLetszam !== '') { w.push('c.letszam <= ?'); p.push(Number(q.maxLetszam)); }
  if (q.telepules) { w.push('c.telepules_norm LIKE ?'); p.push(norm(q.telepules) + '%'); }
  if (q.eljaras === 'nincs') w.push('c.eljaras IS NULL');
  if (q.eljaras === 'van') w.push('c.eljaras IS NOT NULL');
  if (q.teaor) {
    const t = String(q.teaor).trim();
    if (/^\d{1,4}$/.test(t)) { w.push('EXISTS (SELECT 1 FROM tevekenyseg t WHERE t.torzsszam=c.torzsszam AND t.teaor LIKE ?)'); p.push(t + '%'); }
    else { w.push('EXISTS (SELECT 1 FROM tevekenyseg t WHERE t.torzsszam=c.torzsszam AND t.nev LIKE ?)'); p.push('%' + t + '%'); }
  }
  if (q.vanTev === '1') w.push('EXISTS (SELECT 1 FROM tevekenyseg t WHERE t.torzsszam=c.torzsszam)');
  return { sql: w.length ? 'WHERE ' + w.join(' AND ') : '', p };
}

app.get('/api/cegek', (req, res) => {
  const { sql, p } = where(req.query);
  const size = Math.min(Math.max(Number(req.query.size) || 50, 1), 500);
  const page = Math.max(Number(req.query.page) || 0, 0);
  const col = SORT[req.query.sort] || 'c.letszam';
  const dir = req.query.dir === 'asc' ? 'ASC' : 'DESC';
  const total = db.prepare(`SELECT COUNT(*) n FROM ceg c ${sql}`).get(...p).n;
  const rows = db.prepare(`SELECT c.torzsszam, c.adoszam, c.nev, c.szekhely, c.telepules, c.letszam, c.letszam_datum, c.eljaras,
      (SELECT COUNT(*) FROM tevekenyseg t WHERE t.torzsszam=c.torzsszam) tev_db
    FROM ceg c ${sql} ORDER BY ${col} ${dir} NULLS LAST, c.torzsszam LIMIT ? OFFSET ?`).all(...p, size, page * size);
  res.json({ total, page, size, rows });
});

app.get('/api/cegek/:t', (req, res) => {
  const ceg = db.prepare('SELECT * FROM ceg WHERE torzsszam=?').get(req.params.t);
  if (!ceg) return res.status(404).json({ hiba: 'nincs ilyen cég' });
  const tevekenysegek = db.prepare('SELECT teaor, nev FROM tevekenyseg WHERE torzsszam=? ORDER BY teaor').all(req.params.t);
  const lek = db.prepare('SELECT talalat FROM tev_lekerdezve WHERE torzsszam=?').get(req.params.t);
  res.json({ ceg, tevekenysegek, tevLekerdezve: !!lek });
});

app.get('/api/export.csv', (req, res) => {
  const { sql, p } = where(req.query);
  const rows = db.prepare(`SELECT c.adoszam, c.nev, c.szekhely, c.letszam, c.eljaras,
      (SELECT group_concat(t.teaor || ' ' || t.nev, ' | ') FROM tevekenyseg t WHERE t.torzsszam=c.torzsszam) tev
    FROM ceg c ${sql} ORDER BY c.letszam DESC NULLS LAST LIMIT 100000`).all(...p);
  const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="cegek.csv"');
  res.send('\ufeffadoszam;nev;szekhely;letszam;eljaras;tevekenysegek\n' +
    rows.map(r => [r.adoszam, r.nev, r.szekhely, r.letszam, r.eljaras, r.tev].map(esc).join(';')).join('\n'));
});

app.get('/api/stat', (req, res) => {
  const one = s => db.prepare(s).get().n;
  const meta = Object.fromEntries(db.prepare('SELECT k, v FROM meta').all().map(r => [r.k, r.v]));
  res.json({
    osszes: one('SELECT COUNT(*) n FROM ceg'),
    otvenFelett: one('SELECT COUNT(*) n FROM ceg WHERE letszam >= 50'),
    tevLekerdezve: one('SELECT COUNT(*) n FROM tev_lekerdezve'),
    tevTalalat: one('SELECT COUNT(*) n FROM tev_lekerdezve WHERE talalat > 0'),
    meta,
  });
});

let busy = false;
async function refresh() {
  if (busy) return; busy = true;
  try { console.log('import', await importer.run()); } catch (e) { console.error('import hiba', e.message); }
  busy = false;
}
app.post('/api/import', async (req, res) => { await refresh(); res.json({ ok: true }); });

refresh().then(() => {
  if (REFRESH_MIN > 0) setInterval(refresh, REFRESH_MIN * 60000);
  app.listen(PORT, () => console.log(`backend: http://localhost:${PORT}`));
});
