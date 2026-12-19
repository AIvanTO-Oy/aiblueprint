import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Sisältö on erotettu sivupohjista neljäksi kokoelmaksi:
//   steps    – neljä askelta (Näe, Sovi, Ota käyttöön, Seuraa)
//   services – palvelut, jokainen kuuluu yhteen askeleeseen
//   themes   – teemat (esim. Projektityö), osoite = tiedostonimi
//   stories  – tarinat teeman alla, osoite = tiedostonimi
//   programs – kokonaispalvelut, jotka kulkevat kaikkien askelten läpi (Ratkaisut-osiossa)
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
		// Puuttuva hinta = "Tarjouksen mukaan": palvelu ei näy hintataulukossa eikä vaikuta etusivun alkaen-hintaan.
		price: z
			.object({
			display: z.string(), // näytettävä hintateksti
			basis: z.string(), // hinnoitteluperuste
			from: z.number(), // alin hinta euroina (etusivun "alkaen"-luku lasketaan tästä)
			priceType: z.enum(['kiinteä', 'porrastettu', 'alkaen', 'haarukka']),
			tableLabel: z.string().optional(), // hintataulukon palvelunimi, jos poikkeaa otsikosta
			tableDisplay: z.string().optional(), // hintataulukon teksti, jos poikkeaa display-tekstistä
			tiers: z.array(z.object({ label: z.string(), price: z.string() })).optional(),
			isProposal: z.boolean().default(false), // true = suuntaa antava hinta, tarkennetaan projektin määrittelyssä
			})
			.optional(),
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
		steps: z
			.array(
				z.object({
					step: reference('steps'),
					question: z.string(),
					benefit: z.string(),
				}),
			)
			.optional(),
		cta: z.object({ text: z.string(), button: z.string() }),
		otherLinkText: z.string(), // linkki toiseen tilanteeseen
		seo,
	}),
});

// Kokonaispalvelu: kulkee kaikkien neljän askeleen läpi, joten se ei sovi services-skeemaan
// (palvelu kuuluu yhteen askeleeseen ja sillä on hinta). Näytetään Ratkaisut-sivulla teemojen
// joukossa order-kentän mukaan. Ei hintoja. Sivu: src/pages/ratkaisut/<tiedostonimi>.astro.
const titledText = z.object({ title: z.string(), text: z.string() });
const programs = defineCollection({
	loader: glob({ pattern: '*.md', base: './src/content/programs' }),
	schema: z.object({
		order: z.number(), // järjestys Ratkaisut-sivulla teemojen kanssa
		name: z.string(),
		shortName: z.string(), // murupolku
		card: z.object({ lead: z.string(), button: z.string() }), // Ratkaisut-sivun kortti
		situationCard: z.object({ title: z.string(), text: z.string(), button: z.string() }).optional(), // etusivun tilannekortti
		servicesTeaser: z.object({
			heading: z.string(),
			text: z.string(),
			button: z.string(),
		}), // Palvelut-sivun nosto
		hero: z.object({
			tagline: z.string(),
			paragraphs: z.array(z.string()).min(1),
			primaryCta: z.string(),
			secondaryCta: z.string(), // ankkuri vaiheosioon
		}),
		promise: z.string().optional(), // palvelulupaus heron jälkeen
		why: z.object({
			heading: z.string(),
			text: z.string(),
			items: z.array(titledText),
		}),
		phases: z.object({
			heading: z.string(),
			items: z.array(
				z.object({
					step: reference('steps'),
					title: z.string(),
					text: z.string(),
					modules: z.array(z.object({ name: z.string(), items: z.array(z.string()) })),
					outputs: z.string(),
					leadershipRole: z.string(),
					limitation: z.string().optional(),
					related: z.object({ service: reference('services'), text: z.string() }).optional(),
				}),
			),
		}),
		workshop: z.object({
			heading: z.string(),
			text: z.string(),
			benefits: z.array(z.string()),
			practicalities: z.array(z.string()),
			themes: z.array(z.object({ title: z.string(), question: z.string() })),
			outputs: z.string(),
			service: reference('services').optional(), // erikseen tilattava työpaja (palvelusivu)
		}),
		deliverables: z.object({
			heading: z.string(),
			items: z.array(titledText),
			note: z.string().optional(),
		}),
		audience: z.object({
			heading: z.string(),
			text: z.string().optional(),
			items: z.array(titledText),
		}),
		packages: z.object({
			heading: z.string(),
			items: z.array(
				z.object({
					id: z.string().regex(/^[a-z0-9-]+$/),
					title: z.string(),
					audience: z.string(),
					content: z.string(),
					outputs: z.string().optional(),
					cta: z.string(), // vie aina yhteydenottolomakkeelle
					service: reference('services').optional(), // "Lue lisää" -linkki palvelusivulle
					highlighted: z.boolean().default(false),
				}),
			),
			chooser: z
				.object({
					heading: z.string(),
					items: z.array(z.object({ situation: z.string(), package: z.string() })),
				})
				.optional(),
		}),
		faq: z.array(z.object({ question: z.string(), answer: z.string() })).optional(),
		cta: z.object({
			heading: z.string(),
			text: z.string(),
			button: z.string(),
		}),
		seo,
	}),
});

export const collections = { steps, services, themes, stories, programs };
