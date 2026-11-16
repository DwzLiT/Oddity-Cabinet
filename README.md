# Oddity Cabinet

Interaktyvus internetinis keistenybių ir optinių iliuzijų muziejus. Lankytojai atranda tikras pasaulio keistenybes iš viešų muziejų ir mokslo duomenų bazių, išbando interaktyvias iliuzijas ir kuria savo asmeninį muziejų iš salių ir eksponatų. Išsaugojus eksponatą, vartotojas automatiškai gauna laišką su panašiais eksponatais.

- **Gyva nuoroda:** https://oddity-cabinet.vercel.app/
- **Repo:** https://github.com/DwzLiT/Oddity-Cabinet

## Ką galima daryti

| Ekranas | Adresas | Kas jame yra |
|---|---|---|
| Atrasti | `/` | „Ar žinojai?“ – kaskart naujas eksponatas su aprašymu (Klivlando meno muziejus, Wellcome Collection ar iNaturalist); atsitiktinis eksponatas ar iliuzija |
| Keistenybės | `/keistenybes` | 4 muziejų katalogai (CMA, Wellcome, iNaturalist, Met): temos, paieška, filtrai, puslapiai. Peržiūros lange – aprašymas, susiję eksponatai, vertimas į lietuvių, retumo įvertinimas, išsaugojimas į salę |
| Iliuzijos | `/iliuzijos` | 23 interaktyvios optinės iliuzijos su paaiškinimu, paieška ir kategorijos |
| Muziejai | `/muziejai` | 13 tikrų keistenybių muziejų (Mütter, Hunterian, Sedlec kaulinė ir kt.) su Wikipedia aprašymu ir Wikimedia Commons nuotraukomis |
| Mano muziejus | `/mano-muziejus` | Tik prisijungus: savo salės ir jose išsaugoti eksponatai, filtrai, kolekcijos istorijos grafikas |
| Prisijungti | `/prisijungti` | Registracija ir prisijungimas el. paštu ir slaptažodžiu |

Ekranai, kurie krauna duomenis (Atrasti, Keistenybės, Muziejai, Mano muziejus, eksponato puslapis), turi 4 būsenas: **Loading**, **Error** (su „Bandyti dar kartą“), **Empty** ir **Success**. Bendri komponentai – [`src/components/Status.jsx`](src/components/Status.jsx).

## Automatizacija: laiškas po išsaugojimo

```text
Vartotojas išsaugo eksponatą → INSERT į museum_items
  → Supabase Database Webhook → Zapier Catch Hook
  → Filter: type = INSERT ir first_save_today = true
  → Paths: type = illusion → Gmail laiškas apie iliuziją
           type = oddity   → Gmail laiškas apie keistenybę
  → Error handler: klaidos atveju laiškas savininkui
```

- Laiške: eksponato nuotrauka, šaltinis, autorius, licencija ir **5 panašūs eksponatai su nuotraukomis** (nuorodos veda į šios svetainės eksponatų puslapius).
- Laiškas siunčiamas **ne dažniau kaip kartą per dieną** vienam vartotojui: DB trigeris pažymi `first_save_today = true` tik pirmam tos dienos (Vilniaus laiku) išsaugojimui, o Zapier Filter praleidžia tik tokius įrašus.

## Technologijos

| Dalis | Įrankis |
|---|---|
| Sąsaja | React + Vite (JavaScript), React Router |
| Duomenys | Supabase: Auth, Postgres, Row Level Security |
| Diegimas | Vercel (+ viena funkcija [`api/translate.js`](api/translate.js) vertimo raktui paslėpti) |
| Automatizacija | Supabase Webhook → Zapier (Filter → Paths) → Gmail |
| Dokumentacija | Notion (projekto puslapis, užduotys, sprendimų logas) + šis README |

## Kaip paleisti lokaliai

Reikia Node.js 20.19+ (arba 22.12+) ir Supabase projekto.

```bash
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local; įrašykite savo reikšmes
npm run dev                  # http://localhost:5173
```

- **Duomenų bazė:** Supabase → SQL Editor → įvykdykite [`supabase/schema.sql`](supabase/schema.sql). Joje visa schema. Failai `supabase/2026-11-*.sql` – tie patys pakeitimai jau veikiančiai DB, jie jau įtraukti į `schema.sql`.
- **Vertimas lokaliai:** `npm run dev` pats paleidžia `api/translate.js` (žr. [`vite.config.js`](vite.config.js)), jei `.env.local` yra `AZURE_TRANSLATOR_*` reikšmės. Be jų veikia viskas, išskyrus vertimą.
- **Patikra prieš commit:** `npm run lint` ir `npm run build`.

## Aplinkos kintamieji

Reikšmės niekada nekeliamos į repo (`.env.local` yra `.gitignore`). Pavyzdys be reikšmių – [`.env.example`](.env.example).

| Kintamasis | Kur naudojamas | Vercel tipas |
|---|---|---|
| `VITE_SUPABASE_URL` | naršyklė (viešas) | Config |
| `VITE_SUPABASE_ANON_KEY` | naršyklė (viešas, duomenis saugo RLS) | Config |
| `AZURE_TRANSLATOR_KEY` | tik serverio funkcija `api/translate.js` (slaptas) | Secret |
| `AZURE_TRANSLATOR_REGION` | tik serverio funkcija `api/translate.js` | Secret |

`VITE_` reikšmės įrašomos į naršyklės kodą build metu, todėl jos niekada nėra slaptos. Slapti raktai rašomi be `VITE_`, kad Vite jų neperduotų naršyklei.

## Diegimas į Vercel

1. Vercel → **Add New → Project** → importuoti šį repo (Framework: Vite).
2. **Environment Variables:** du `VITE_` kintamieji kaip **Config**, du `AZURE_` kaip **Secret**. Pakeitus kintamuosius – **Redeploy**.
3. Supabase → **Authentication → URL Configuration:** Site URL = Vercel adresas, Redirect URLs – Vercel adresas ir `http://localhost:5173/**`.
4. [`vercel.json`](vercel.json) visus adresus, išskyrus `/api/`, nukreipia į `index.html`, todėl atnaujinus `/iliuzijos/...` nebūna 404.

Kiekvienas push į `main` automatiškai įdiegia naują versiją.

## Duomenų modelis

| Lentelė | Paskirtis | Svarbiausi laukai |
|---|---|---|
| `collections` (A) | vartotojo salės | `user_id`, `name`, `description` |
| `museum_items` (B) | salėse išsaugoti eksponatai; čia paleidžiamas webhook | `collection_id` → `collections`, **`type` = `illusion` / `oddity`** (skirstymo laukas), eksponato kopija (`title`, `image_url`, `source`, `license`, `creator`), `note`, `similar_cards`, `similar_html`, `first_save_today` |
| `ratings` | retumo įvertinimas 1–5 | `user_id`, `item_key` (`šaltinis:id`), `score`; vienas balsas eksponatui |
| `rating_stats` (vaizdas) | viešas vidurkis | `item_key`, `avg_score`, `votes` (be vartotojų ID) |

Eksponato duomenys kopijuojami į `museum_items` išsaugojimo metu, nes webhook į Zapier siunčia tik šią eilutę.

## Saugumas

- **RLS visose lentelėse:** kiekvienas vartotojas mato, keičia ir trina tik savo eilutes. Į `museum_items` galima dėti tik į savo salę.
- **Ko naršyklė negali suklastoti:** `user_id` (numatytasis `auth.uid()`), `user_email` (nustato DB trigeris, kad niekas negalėtų siųsti mūsų laiškų svetimais adresais), `first_save_today`, `source_name` ir `similar_html` – juos nustato Postgres.
- **Laiško HTML kuria tik DB trigeris:** pavadinimai paverčiami saugiu tekstu, leidžiamos tik `https://` nuorodos ir nuotraukos (testams – ir `http://localhost`).
- **Raktai:** programoje nėra `service_role` rakto. Azure raktą mato tik Vercel funkcija; kitų svetainių puslapiams ji neatsako, o vienoje užklausoje priima ne daugiau 20 tekstų ir 6000 simbolių (saugo nemokamą kvotą).
- **Išoriniai duomenys:** muziejų HTML paverčiamas tekstu (be `<script>`), Wellcome, iNaturalist ir Wikimedia nuotraukų adresai tikrinami, užklausos siunčiamos su `referrerPolicy: no-referrer`.

## Turinio šaltiniai ir licencijos

Prie kiekvieno eksponato ir nuotraukos rodomas šaltinis, autorius ir licencija. Rodomos tik viešojo domeno, CC0, CC BY ir CC BY-SA nuotraukos.

| Šaltinis | Kas imama | Licencija |
|---|---|---|
| [Cleveland Museum of Art Open Access](https://openaccess-api.clevelandart.org/) | keistenybės ir kuratorių aprašymai | CC0 |
| [Wellcome Collection](https://developers.wellcomecollection.org/) | medicinos ir anatomijos keistenybės | tik PDM, CC0, CC BY, CC BY-SA (kitos atmetamos) |
| [iNaturalist](https://api.inaturalist.org/v1/docs/) | keisti gyvūnai, augalai ir grybai (tyrimų lygio stebėjimai) | CC0, CC BY, CC BY-SA (pagal nuotrauką) |
| [The Met Collection API](https://metmuseum.github.io/) | keistenybės | tik viešasis domenas (CC0) |
| [Wikipedia](https://www.wikipedia.org/) | aprašymai | CC BY-SA 4.0 |
| [Wikimedia Commons](https://commons.wikimedia.org/) | muziejų ir klasikinių iliuzijų nuotraukos | PD, CC0, CC BY, CC BY-SA |
| [Microsoft Azure Translator](https://learn.microsoft.com/azure/ai-services/translator/) | vertimas į lietuvių (tik paspaudus mygtuką) | mašininis vertimas pažymimas |

Iliuzijos nupieštos šiam projektui (SVG / CSS / JavaScript). Muziejų nuotraukų iš jų svetainių neimame – jos saugomos autorių teisių.

Svetainės ikonėlė (žalvarinė akis su rakto skylute) ir nuorodos kortelės paveikslėlis nupiešti šiam projektui. Šoninės lentynos plataus ekrano kraštuose sugeneruotos projekto autoriaus su Krea 2 Turbo modeliu (Forge Neo); prompt'ai, nustatymai ir licencija – `public/decor/SOURCE.txt`.

## Projekto struktūra

```text
api/translate.js      Vercel funkcija: vertimas, Azure raktas paslėptas
src/pages/            ekranai (Atrasti, Keistenybės, Iliuzijos, Muziejai, Mano muziejus…)
src/components/       bendri komponentai (būsenos, peržiūros langas, įvertinimas, išsaugojimas…)
src/sources/          muziejų API klientai (cma, wellcome, inaturalist, met, wikipedia, museums)
src/lib/              Supabase, prisijungimas, panašūs eksponatai, vertimas, talpykla
src/illusions/        23 iliuzijos ir jų sąrašas (list.js)
supabase/             schema.sql ir vėlesni DB pakeitimai
public/decor/         šoninės lentynos ir jų kreditai (SOURCE.txt)
scripts/              pagalbiniai skriptai: Ouchi iliuzijos PNG, nuorodos kortelės paveikslėlis
                      ir ikonėlė (make-og-image), faktų kortelė Notion puslapiui (make-facts-card)
```

## Pull requests

| PR | Šaka | Kas padaryta |
|---|---|---|
| [#1](https://github.com/DwzLiT/Oddity-Cabinet/pull/1) | `met-catalog` | Met muziejaus katalogas |
| [#2](https://github.com/DwzLiT/Oddity-Cabinet/pull/2) | `aic-source` | antras šaltinis: AIC pakeistas Klivlando meno muziejumi |
| [#3](https://github.com/DwzLiT/Oddity-Cabinet/pull/3) | `wellcome-inaturalist` | Wellcome, iNaturalist ir muziejų skiltis |
| [#4](https://github.com/DwzLiT/Oddity-Cabinet/pull/4) | `save-to-hall` | išsaugojimas į salę |
| [#5](https://github.com/DwzLiT/Oddity-Cabinet/pull/5) | `similar-items` | panašūs eksponatai laiškui |
