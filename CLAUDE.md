# AIvanTO – aivanto.fi

Yrityksen markkinointisivusto. Staattinen Astro 7 -sivusto kansiossa `dimensional-disk/`,
julkaistaan GitHub Actionsilla GitHub Pagesiin (`main`-haara → aivanto.fi).
Rakenne, työnkulku ja tietoturvakäytännöt: `KEHITTAJAOHJE.local.md` (paikallinen, ei repossa –
repo on julkinen, joten sisäistä dokumentaatiota ei commitoida; `*.local.md` on .gitignoressa).
README.md pidetään tarkoituksella geneerisenä.

## Komennot (aja kansiossa `dimensional-disk/`)

- `npm run build` – tuotantobuild `dist/`-kansioon. Aja aina ennen committia.
- `npm run preview` – esikatselu buildista. **CSP toimii vain tässä, ei dev-tilassa.**
- `npx astro dev --background` / `astro dev stop` – kehityspalvelin taustalla.
- `npx astro check` – tyyppitarkistus.
- `npm audit` – riippuvuuksien haavoittuvuudet (tavoite: 0).

## Konventiot

- Kieli: kaikki sivuston teksti suomeksi, sinuttelu/teitittely kuten olemassa olevassa sisällössä
  ("te"-muoto asiakkaasta). Koodikommentit suomeksi.
- Palvelut ovat Markdown-tiedostoja `src/content/services/`; skeema `src/content.config.ts`.
  Uusi palvelu = uusi `.md` + ikoni `src/lib/services.ts` → `serviceIcons`.
- Sisäiset linkit rakennetaan `BASE_URL`-pohjalla (`const base = import.meta.env.BASE_URL.replace(/\/$/, '')`).
- Värit ja fontit vain `Layout.astro`:n CSS-muuttujista (`--navy`, `--orange-dark`, …). Tekstissä
  käytetään `--orange-dark`, ei `--orange` (kontrasti).
- Toimintakehotukset vievät aina yhteydenottolomakkeelle (`/yhteydenotto/`), ei suoria sähköpostilinkkejä.
- Saavutettavuus: `alt`-tekstit, `aria-label` ikonipainikkeille, näkyvä fokus, `prefers-reduced-motion`.

## Tietoturva – ehdottomat säännöt

1. **Ei salaisuuksia repoon.** Ei API-avaimia, tokeneita, `.env`-tiedostoja eikä yksityisiä avaimia.
   Staattisella sivulla ei ole palvelinpuolta: kaikki `src/`- ja `public/`-sisältö on julkista.
2. **CSP** määritellään `dimensional-disk/astro.config.mjs` → `security.csp`. Älä lisää
   `'unsafe-inline'`- tai `'unsafe-eval'`-arvoja, inline-`style=""`-attribuutteja, `is:inline`-skriptejä
   äläkä `set:html`-käyttöä ilman katselmointia. Uusi ulkoinen palvelu → lisää domain vain
   tarvittavaan direktiiviin ja perustele commit-viestissä.
3. **Ulkoiset linkit** `target="_blank"` → aina `rel="noopener noreferrer"`.
4. **Ei kolmannen osapuolen skriptejä** (analytiikka, chat, CDN-kirjastot) ilman erillistä päätöstä:
   ne vaativat myös tietosuojaselosteen (`tietosuoja.astro`) päivityksen ja evästeiden arvioinnin.
5. **Riippuvuudet:** uusi npm-paketti vain perustellusta syystä; tarkista ylläpito ja `npm audit`.
   `package.json`:n `overrides` korjaa transitiiviset haavoittuvuudet – älä poista ilman tarkistusta.
6. **GitHub Actions:** actionit lukitaan commit-SHA:han (`uses: x/y@<sha> # vX.Y.Z`), oikeudet
   työkohtaisesti minimiin. Älä lisää `pull_request_target`-triggeriä.
7. **Git:** ei `--force`-pushia `main`-haaraan, ei `--no-verify`-ohituksia. Commitit allekirjoitetaan
   SSH-avaimella (ks. `scripts/setup-ssh-aivanto.ps1`).
8. Henkilötiedot (puhelinnumerot, kuvat) vain niiltä, jotka ovat antaneet luvan julkaisuun.

## Speksit (`speksit/`)

Muutospyynnöt ja mallikuvat tulevat kansioon `speksit/` (paikallinen, `.gitignore`ssa – **ei koskaan
julkiseen repoon**; älä käytä `git add -f`). Ohje: `speksit/README.md`, pohja: `speksit/_pohja.md`,
brändiviitteet: `speksit/yhteiset/brandi.md`.

- `speksit/aktiiviset/<VVVV-KK-PP-nimi>/speksi.md` + `kuvat/` – toteutettavat speksit.
- `speksit/arkisto/` – tuotannossa olevat, hyväksytyt speksit.
- `speksit/input/` – vapaamuotoiset toiveet. Skill `/speksaa` (`.claude/skills/speksaa/`)
  muuntaa ne speksiksi kansioon `aktiiviset/` ja siirtää käsitellyn inputin pois.
- Toteutus: lue speksi ja `yhteiset/brandi.md` → kirjaa avoimet kysymykset speksiin ja kysy
  käyttäjältä ennen kuin arvaat → omaan haaraan → päivitä speksin `tila`, `haara`, `pr` ja
  *Toteutusloki*. Täytä hyväksymisehdot ennen kuin merkitset `katselmoitavana`.
- Arkistointi: siirrä kansio `aktiiviset/` → `arkisto/` ja aseta `tila: tuotannossa` vasta, kun
  käyttäjä vahvistaa, että muutos on tuotannossa ja hyväksytty.
- Kuvat: "malli"-kuvat ovat vain tyyliviitteitä – älä kopioi niitä sivustolle. "Käyttöön"-kuvat
  kopioidaan kansioon `dimensional-disk/src/assets/` ja näytetään `astro:assets`-`<Image>`-
  komponentilla (koodaa uudelleen ja poistaa EXIF-metatiedot). Ei `public/`-kansioon. Tarkista,
  että speksissä on kuvan lähde/lisenssi; jos ei ole, kysy.
- Speksin sisältöä (tulevat hinnat, asiakasnimet) ei kopioida commit-viesteihin tai PR-kuvauksiin
  laajemmin kuin muutos vaatii.

## Agentit (`.claude/agents/`)

| Agentti | Milloin |
|---|---|
| `astro-kehittaja` | Uudet sivut, komponentit, tyylit, rakennemuutokset |
| `sisaltoeditori` | Palvelukuvaukset, sivutekstit, SEO-otsikot ja -kuvaukset |
| `laatutarkastaja` | Ennen julkaisua: build, linkit, saavutettavuus, SEO, riippuvuudet |
| `tietoturva-auditoija` | Ennen julkaisua ja aina kun lisätään ulkoinen palvelu, paketti tai workflow-muutos |
