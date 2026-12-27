// Lokális SQLite adatbázis (Node beépített node:sqlite modulja, Node 22.5+)
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'cegadat.db');
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS ceg (
    torzsszam TEXT PRIMARY KEY,
    adoszam TEXT, nev TEXT, nev_norm TEXT,
    szekhely TEXT, irsz TEXT, telepules TEXT, telepules_norm TEXT,
    letszam INTEGER, letszam_datum TEXT,
    felfuggesztett INTEGER, eljaras TEXT
  );
  CREATE INDEX IF NOT EXISTS ceg_letszam ON ceg(letszam);
  CREATE INDEX IF NOT EXISTS ceg_telepules ON ceg(telepules_norm);
  CREATE TABLE IF NOT EXISTS tevekenyseg (
    torzsszam TEXT, teaor TEXT, nev TEXT,
    PRIMARY KEY (torzsszam, teaor)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS tev_teaor ON tevekenyseg(teaor);
  CREATE TABLE IF NOT EXISTS tev_lekerdezve (torzsszam TEXT PRIMARY KEY, talalat INTEGER);
  CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
`);

// kisbetű + ékezetek nélkül: így a keresés nem érzékeny az ékezetre
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

module.exports = { db, norm };
