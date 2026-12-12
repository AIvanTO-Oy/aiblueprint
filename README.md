# aivanto.fi – AIvanTO Oy:n verkkosivusto

Staattinen markkinointisivusto, joka on rakennettu [Astro 7](https://docs.astro.build)lla ja julkaistaan
GitHub Pagesiin osoitteeseen **https://aivanto.fi**. Jokainen push `main`-haaraan julkaisee sivuston
automaattisesti.

## Pika-aloitus

```sh
cd dimensional-disk
npm ci                 # asenna riippuvuudet lukitustiedoston mukaan
npm run dev            # kehityspalvelin: http://localhost:4321
npm run build          # tuotantobuild -> dist/
npm run preview        # esikatsele buildia (CSP aktiivinen vain tässä)
```

Vaatimukset: Node.js ≥ 22.12, Git ja Windowsin OpenSSH Client.

### Ensimmäinen kerta: SSH-yhteys ja allekirjoitetut commitit

Repoon kirjoitetaan GitHub-tunnuksella **aimarkomaatta** salasanalla suojatun SSH-avaimen kautta.
Aja kerran PowerShell 7:ssä repon juuressa:

```powershell
pwsh -File scripts/setup-ssh-aivanto.ps1          # tai -Fido2 laiteavaimelle
```

Skripti luo avaimen `~/.ssh/id_ed25519_aivanto` ja lisää sen Windowsin ssh-agenttiin. Lisäksi se
lisää host-aliaksen `github-aivanto` ja tarkistaa GitHubin host-avaimen sormenjäljen. Avain lisätään
GitHubiin sekä autentikointi- että allekirjoitusavaimeksi. Lopuksi skripti asettaa repokohtaisesti:

- `origin` → `git@github-aivanto:AIvanTO-Oy/aiblueprint.git`
- commit-identiteetti `aimarkomaatta <marko.maatta@aivanto.fi>`
- commitien ja tagien SSH-allekirjoituksen (`commit.gpgsign=true`)

Globaaleihin git-asetuksiin ja koneen muihin SSH-avaimiin skripti ei koske.

## Projektin rakenne

```text
aiblueprint/
├── README.md                     ← tämä tiedosto
├── CLAUDE.md                     ← projektin säännöt Claude Codelle (konventiot + tietoturva)
├── .gitignore                    ← estää salaisuuksien ja avainten commitoinnin
├── .claude/
│   ├── settings.json             ← Claude Coden oikeudet: estää salaisuuksien luvun ja vaaralliset git-komennot
│   └── agents/                   ← projektin omat agentit (ks. alla)
├── .github/
│   ├── workflows/deploy.yml      ← build + julkaisu GitHub Pagesiin (SHA-lukitut actionit, minimioikeudet)
│   └── dependabot.yml            ← viikoittaiset päivitys-PR:t npm:lle ja actioneille
├── scripts/
│   └── setup-ssh-aivanto.ps1     ← SSH-avaimen ja commit-allekirjoituksen käyttöönotto
└── dimensional-disk/             ← Astro-sivusto
    ├── astro.config.mjs          ← sivuston URL, Content-Security-Policy
    ├── package.json              ← riippuvuudet; `overrides` korjaa transitiiviset haavoittuvuudet
    ├── public/                   ← staattiset tiedostot sellaisenaan
    │   ├── aivanto-logo*.png     ← logo (värillinen, musta, valkoinen)
    │   ├── brand/                ← brändikuvitus (fasettitekstuuri)
    │   ├── tiimi/                ← tiimikuvat
    │   └── favicon.*
    └── src/
        ├── layouts/Layout.astro  ← HTML-runko, meta-tagit, globaalit tyylit ja brändivärit
        ├── components/           ← Header, Footer, palvelukortit, hintataulukot, kuvitus (Crack, HeroVisual …)
        ├── content.config.ts     ← palvelujen sisältöskeema (Zod)
        ├── content/services/     ← yksi Markdown-tiedosto per palvelu
        ├── lib/
        │   ├── services.ts       ← palvelujen haku, URL:t, ikonit
        │   └── brand.ts          ← halkeama- ja fasettikuvion generointi
        └── pages/                ← reitit
            ├── index.astro                → /
            ├── palvelut/index.astro       → /palvelut/
            ├── palvelut/[slug].astro      → /palvelut/<palvelu>/
            ├── meista.astro               → /meista/
            ├── yhteydenotto.astro         → /yhteydenotto/  (Microsoft Forms -upotus)
            └── tietosuoja.astro           → /tietosuoja/
```

### Sisällön päivittäminen

- **Palvelu:** muokkaa tai lisää tiedosto `dimensional-disk/src/content/services/<slug>.md`.
  Kenttien kuvaus on tiedostossa `src/content.config.ts`. Järjestys tulee `order`-kentästä. Uusi
  palvelu tarvitsee lisäksi ikonin tiedostoon `src/lib/services.ts`.
- **Tiimi:** `src/pages/meista.astro` (`team`-taulukko) ja kuvat kansiossa `public/tiimi/`.
- **Yhteystiedot ja lomake:** `src/pages/yhteydenotto.astro`.

## Claude Code -agentit

Agentit ovat tiedostoja kansiossa `.claude/agents/`. Ne ovat käytettävissä, kun Claude Code avataan
repon juuressa. Kutsu agenttia nimeltä, esim. *"Käytä tietoturva-auditoijaa ja tarkista viimeisimmät
muutokset"*.

| Agentti | Tehtävä | Muokkaa tiedostoja |
|---|---|---|
| `astro-kehittaja` | Sivut, komponentit, tyylit ja Astro-konfiguraatio projektin konventioilla | Kyllä |
| `sisaltoeditori` | Suomenkieliset palvelukuvaukset, sivutekstit, SEO-tekstit; tarkistaa skeeman ja sävyn | Kyllä (vain sisältö) |
| `laatutarkastaja` | Julkaisukelpoisuus: build, linkit, saavutettavuus, SEO, kuvat, riippuvuudet | Ei, raportoi |
| `tietoturva-auditoija` | Salaisuudet, CSP, XSS, ulkoiset palvelut, npm, Actions, git-käytännöt | Ei, raportoi |

Suositeltu työnkulku: **kehittäjä/editori tekee muutoksen**, sen jälkeen **laatutarkastaja** ja
**tietoturva-auditoija** tarkistavat, ja vasta sitten commit ja push `main`-haaraan.

## Tietoturva

Sivuston tietoturva on ensisijainen. Käytössä olevat suojaukset:

| Alue | Toteutus |
|---|---|
| Selain | Content-Security-Policy hash-pohjaisena `<meta>`-tagina (`astro.config.mjs`). Ei `unsafe-inline`-arvoa. Iframena sallitaan vain Microsoft Forms. Lisäksi `referrer`-policy ja `upgrade-insecure-requests`. Ulkoisissa linkeissä `noopener noreferrer`. Generator-meta poistettu. |
| Riippuvuudet | `npm audit` 0 haavoittuvuutta. `overrides` korjaa svgo-ketjun (css-select/css-what). Dependabot luo päivitys-PR:t viikoittain. |
| Julkaisuputki | Actionit lukittu commit-SHA:han. Oikeudet työkohtaisesti (`permissions: {}` oletuksena). Checkout ilman tallennettuja tunnuksia. |
| Git | SSH-avain salasanalla ja ssh-agentilla. Host-avaimen sormenjälki tarkistetaan. Commitit allekirjoitetaan SSH:lla. |
| Salaisuudet | `.gitignore` ja `.claude/settings.json` estävät avainten ja `.env`-tiedostojen lukemisen ja commitoinnin. |

**GitHub-asetukset, jotka organisaation ylläpitäjän pitää ottaa käyttöön** (ei tehtävissä koodista):

1. Settings → Branches → suojaus `main`-haaralle: ei force pushia eikä poistoa, allekirjoitetut commitit pakollisia.
2. Settings → Pages → *Enforce HTTPS*. Lisäksi `aivanto.fi`-domainin vahvistus organisaatiotasolla (estää domain-kaappauksen).
3. Settings → Code security → *Dependabot alerts*, *Secret scanning* ja *Push protection* päälle.
4. Organisaatio → *Require two-factor authentication*.
5. Settings → Actions → *Allow select actions* (GitHub, withastro) ja workflow-oikeudet *Read repository contents*.

Rajoite: koska GitHub Pages ei salli omia HTTP-otsakkeita, `frame-ancestors`- ja HSTS-asetuksia
ei voi asettaa. Jos niitä tarvitaan, sivuston eteen tarvitaan CDN (esim. Cloudflare).
