# Oddity Cabinet

Interaktyvus internetinis keistenybių ir optinių iliuzijų muziejus. Lankytojai atranda tikras pasaulio keistenybes iš viešų muziejų ir mokslo duomenų bazių, išbando interaktyvias iliuzijas ir kuria savo asmeninį muziejų iš salių ir eksponatų. Išsaugojus eksponatą, vartotojas automatiškai gauna laišką su panašiais eksponatais.

**Gyva nuoroda:** https://oddity-cabient.vercel.app/

## Technologijos

| Dalis | Įrankis |
|---|---|
| Sąsaja | React + Vite (JavaScript), React Router |
| Duomenys | Supabase: Auth, Postgres, Row Level Security |
| Diegimas | Vercel (+ viena Function išorinio API raktui paslėpti) |
| Automatizacija | Supabase Webhook → Zapier (Filter → Paths) → Gmail |
| Dokumentacija | Notion + šis README |

## Kaip paleisti lokaliai

```bash
npm install
cp .env.example .env.local   # įrašykite savo reikšmes
npm run dev                  # http://localhost:5173
```

Duomenų bazė: Supabase → SQL Editor → įvykdykite [`supabase/schema.sql`](supabase/schema.sql).

## Aplinkos kintamieji

Reikšmės niekada nekeliamos į repo (`.env.local` yra `.gitignore`).

| Kintamasis | Kur naudojamas | Vercel tipas |
|---|---|---|
| `VITE_SUPABASE_URL` | naršyklė (viešas) | Config |
| `VITE_SUPABASE_ANON_KEY` | naršyklė (viešas, apsaugotas RLS) | Config |
| `AZURE_TRANSLATOR_KEY` | tik serverio funkcija `api/translate.js` (slaptas) | Secret |
| `AZURE_TRANSLATOR_REGION` | tik serverio funkcija `api/translate.js` | Secret |

## Duomenų modelis

- **collections** (A): vartotojo salės
- **museum_items** (B): išsaugoti eksponatai; čia paleidžiamas webhook; skirstymo laukas `type` = `illusion` / `oddity`
- **ratings**: Rarity Rating (1–5), viešai rodomas tik vidurkis per `rating_stats`

## Turinio šaltiniai

The Met Museum, Cleveland Museum of Art, Wikipedia / Wikimedia, iNaturalist, Smithsonian Open Access. Prie kiekvieno eksponato rodomas šaltinis, autorius ir licencija. Iliuzijos sukurtos pačių (CSS / SVG / JavaScript).
