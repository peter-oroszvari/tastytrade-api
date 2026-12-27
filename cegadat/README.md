# Cégkereső

A NAV nyilvános adatbázisaiból lekérdezett cégadatok (név, adószám, székhely, létszám, tevékenységi körök) listázása és keresése.

- `backend/` – Node.js (Express) API, lokális SQLite adatbázissal (`backend/cegadat.db`, a Node beépített `node:sqlite` modulja; Node 22.5 vagy újabb kell)
- `frontend/` – Next.js felület; a `/api/*` kéréseket a backendnek továbbítja

## Indítás

```bash
cd backend && npm install && npm start        # http://localhost:4000
cd frontend && npm install && npm run dev     # http://localhost:3000
```

## Adatok betöltése

A backend induláskor és utána 10 percenként beolvassa a lekérdezések kimenetét a `DATA_DIR` mappából
(`results.jsonl`: létszám, `teaor.jsonl`: tevékenységek, `state.json`: a futás állása). Kézzel: `npm run import`.

Környezeti változók: `DATA_DIR`, `DB_PATH`, `PORT`, `REFRESH_MIN` (0 = nincs automatikus betöltés), a frontendnél `BACKEND_URL`.

## API

- `GET /api/cegek?q=&minLetszam=&maxLetszam=&telepules=&teaor=&eljaras=van|nincs&sort=nev|letszam|telepules|adoszam&dir=asc|desc&page=&size=`
- `GET /api/cegek/:torzsszam` – egy cég a tevékenységeivel
- `GET /api/export.csv` – ugyanazokkal a szűrőkkel, CSV-ben
- `GET /api/stat`, `POST /api/import`
