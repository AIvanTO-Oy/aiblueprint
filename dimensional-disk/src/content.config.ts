import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Sisältö on erotettu sivupohjista neljäksi kokoelmaksi:
//   steps    – neljä askelta (Näe, Sovi, Ota käyttöön, Seuraa)
//   services – palvelut, jokainen kuuluu yhteen askeleeseen
//   themes   – teemat (esim. Projektityö), osoite = tiedostonimi
//   stories  – tarinat teeman alla, osoite = tiedostonimi
// Uusi teema tai tarina = yksi uusi Markdown-tiedosto, sivupohjiin ei tarvitse koskea.
//
// Säännöt:
// - Hinta kirjataan VAIN palvelun price-kenttään. Askelpolut, tarinasivut, hintataulukko ja
//   etusivun "alkaen"-luku lukevat sen sieltä. Ei hintoja SEO-teksteihin.
// - Valinnainen kenttä, joka puuttuu, piilottaa kohtansa sivulta (ei paikkamerkkejä).
// - Teema- ja tarinatiedostoissa ei mainita teknologioita tai tuotenimiä.

const seo = z.object({
	title: z.string(), // ≤ 60 merkkiä, päättyy "| AIvanTO"
	description: z.string(), // ≤ 155 merkkiä
});

const steps = defineCollection({
	loader: glob({ pattern: '*.md', base: './src/content/steps' }),
	schema: z.object({
		number: z.number().int().min(1),
		name: z.string(),
		question: z.string(), // yleinen kysymys
		benefit: z.string(), // yleinen hyöty
	}),
});

// Palvelut: yksi Markdown-tiedosto per palvelu (src/content/services/).
// Body-osa on palvelun pitkä kuvaus.
const services = defineCollection({
	loader: glob({ pattern: '*.md', base: './src/content/services' }),
	schema: z.object({
		order: z.number(),
		// Vain a–z, 0–9 ja väliviiva: osoite ja sivukartta pysyvät eheinä ilman escapointia.
		slug: z.string().regex(/^[a-z0-9-]+$/, 'slug: vain pienet kirjaimet a–z, numerot ja väliviivat'),
		step: reference('steps'),
		title: z.string(),
		subtitle: z.string(),
		badge: z.string().optional(), // esim. "Tästä kannattaa aloittaa"
		summary: z.string(), // korttiteksti, 1–2 lausetta
		benefits: z.array(z.string()), // "Mitä saatte"
		howItWorks: z.string(), // "Näin helppoa se on"
		inProjectWork: z.string().optional(), // "Projektityössä"
		duration: z.string().optional(), // "Kesto"
		excludes: z.string().optional(), // "Ei kuulu"
		expectFromYou: z.string().optional(), // "Odotamme teiltä"
		process: z.array(z.string()).optional(), // "Näin se etenee" (numeroitu lista)
		metrics: z
			.object({
				rows: z.array(z.object({ aspect: z.string(), metric: z.string() })),
				note: z.string().optional(),
			})
			.optional(),
		price: z.object({
			display: z.string(), // näytettävä hintateksti
			basis: z.string(), // hinnoitteluperuste
			from: z.number(), // alin hinta euroina (etusivun "alkaen"-luku lasketaan tästä)
			priceType: z.enum(['kiinteä', 'porrastettu', 'alkaen', 'haarukka']),
			tableLabel: z.string().optional(), // hintataulukon palvelunimi, jos poikkeaa otsikosta
			tableDisplay: z.string().optional(), // hintataulukon teksti, jos poikkeaa display-tekstistä
			tiers: z.array(z.object({ label: z.string(), price: z.string() })).optional(),
			isProposal: z.boolean().default(false), // true = suuntaa antava hinta, tarkennetaan projektin määrittelyssä
		}),
		// Toimintakehotus vie aina yhteydenottolomakkeelle (ei suoria sähköpostilinkkejä).
		cta: z.object({
			heading: z.string(),
			body: z.string(),
			button: z.string(),
		}),
		seo,
	}),
});

const themes = defineCollection({
	loader: glob({ pattern: '*.md', base: './src/content/themes' }),
	schema: z.object({
		order: z.number(),
		name: z.string(), // sivun otsikko
		shortName: z.string(), // murupolku ja listaus, esim. "Projektityö"
		lead: z.string(), // ingressi
		coreLine: z.string().optional(), // ydinlause
		workChanges: z
			.object({
				heading: z.string(),
				rows: z.array(z.object({ aspect: z.string(), now: z.string(), future: z.string() })),
			})
			.optional(),
		roleChanges: z
			.object({
				heading: z.string(),
				items: z.array(z.object({ title: z.string(), text: z.string() })),
			})
			.optional(),
		faq: z.array(z.object({ question: z.string(), answer: z.string() })).optional(),
		cta: z.object({ text: z.string(), button: z.string() }),
		seo,
	}),
});

const stories = defineCollection({
	loader: glob({ pattern: '*.md', base: './src/content/stories' }),
	schema: z.object({
		order: z.number(),
		theme: reference('themes'),
		// Lähtötilanteen kortti (etusivu, teemasivu, palvelusivut)
		card: z.object({ title: z.string(), text: z.string(), button: z.string() }),
		eyebrow: z.string(), // yläotsikko
		title: z.string(),
		highlight: z.string(), // korostettu lause
		highlights: z.array(z.object({ title: z.string().optional(), text: z.string() })).length(3),
		coreLine: z.string(), // ydinlause
		// Tarinan oma sisältölohko: taulukko ja/tai Markdown-body
		content: z.object({
			heading: z.string(),
			table: z
				.object({
					headers: z.tuple([z.string(), z.string()]),
					rows: z.array(z.tuple([z.string(), z.string()])),
				})
				.optional(),
		}),
		pathHeading: z.string(), // askelpolun otsikko
		// Tarinakohtaiset askelkysymykset ja -hyödyt (ohittavat askeleen yleiset)
		steps: z.array(z.object({ step: reference('steps'), question: z.string(), benefit: z.string() })).optional(),
		cta: z.object({ text: z.string(), button: z.string() }),
		otherLinkText: z.string(), // linkki toiseen tilanteeseen
		seo,
	}),
});

export const collections = { steps, services, themes, stories };
