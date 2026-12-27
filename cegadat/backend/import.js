// A NAV-lekérdezések kimenetét (results.jsonl, teaor.jsonl) tölti az adatbázisba.
// Többször futtatható: a meglévő sorokat frissíti, az újakat hozzáadja.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { db, norm } = require('./db');

const DATA_DIR = process.env.DATA_DIR || '/tmp/claude-0/s/759494306668/scratchpad/nav';

const eljaras = nev => {
  const n = norm(nev);
  if (/kenyszertorles alatt|\bkt\.\s?a\.?/.test(n)) return 'kényszertörlés alatt';
  if (/vegelszamolas alatt|\bv\.\s?a\.?(\s|$|")/.test(n)) return 'végelszámolás alatt';
  if (/felszamolas alatt|\bf\.\s?a\.?(\s|$|")/.test(n)) return 'felszámolás alatt';
  if (/csodeljaras alatt|\bcs\.\s?a\.?(\s|$|")/.test(n)) return 'csődeljárás alatt';
  return null;
};
// "4025 DEBRECEN ANTALL JÓZSEF UTCA 5." -> irsz + település 
const cim = s => {
  const m = /^(\d{4})\s+(.+)$/.exec(s || '');
  if (!m) return [null, null];
  // a magyar településnevek egy szóból állnak, ezért az irányítószám utáni első szó a település
  return [m[1], m[2].split(/\s+/)[0].toUpperCase()];
};

async function lines(file, fn) {
  if (!fs.existsSync(file)) return 0;
  let n = 0;
  for await (const l of readline.createInterface({ input: fs.createReadStream(file) })) {
    if (!l) continue;
    try { fn(JSON.parse(l)); n++; } catch (e) { /* félbeírt utolsó sor */ }
  }
  return n;
}

async function run() {
  const t0 = Date.now();
  const upCeg = db.prepare(`INSERT INTO ceg VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(torzsszam) DO UPDATE SET adoszam=excluded.adoszam, nev=excluded.nev, nev_norm=excluded.nev_norm,
    szekhely=excluded.szekhely, irsz=excluded.irsz, telepules=excluded.telepules, telepules_norm=excluded.telepules_norm,
    letszam=excluded.letszam, letszam_datum=excluded.letszam_datum, felfuggesztett=excluded.felfuggesztett, eljaras=excluded.eljaras`);
  const upTev = db.prepare('INSERT OR IGNORE INTO tevekenyseg VALUES (?,?,?)');
  const upLek = db.prepare('INSERT OR REPLACE INTO tev_lekerdezve VALUES (?,?)');
  const setMeta = db.prepare('INSERT OR REPLACE INTO meta VALUES (?,?)');

  db.exec('BEGIN');
  const a = await lines(path.join(DATA_DIR, 'results.jsonl'), r => {
    const [irsz, tel] = cim(r.s);
    upCeg.run(r.t, r.a || null, r.n || null, norm(r.n), r.s || null, irsz, tel, norm(tel),
      r.l ?? null, r.d ? r.d.slice(0, 10) : null, r.f ? 1 : 0, eljaras(r.n));
  });
  const b = await lines(path.join(DATA_DIR, 'teaor.jsonl'), r => {
    upLek.run(r.t, r.c ? r.c.length : 0);
    for (const c of r.c || []) upTev.run(r.t, c.teaor, c.nev || null);
  });
  try {
    const st = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'state.json'), 'utf8'));
    setMeta.run('letszam_futas_pozicio', String(st.next * 10));
  } catch (e) {}
  setMeta.run('utolso_import', new Date().toISOString());
  db.exec('COMMIT');
  return { cegSor: a, tevSor: b, ms: Date.now() - t0 };
}

module.exports = { run };
if (require.main === module) run().then(r => console.log('import kész', r));
