import { getCollection, type CollectionEntry } from 'astro:content';

export type Service = CollectionEntry<'services'>;
export type Step = CollectionEntry<'steps'>;

/** Askel palveluineen. Kysymys ja hyöty voivat olla tarinakohtaisia. */
export interface StepGroup {
	step: Step;
	question: string;
	benefit: string;
	services: Service[];
}

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const contactPage = `${base}/yhteydenotto/`;

/** Palvelut `order`-kentän mukaisessa järjestyksessä. */
export async function getServices(): Promise<Service[]> {
	const services = await getCollection('services');
	return services.sort((a, b) => a.data.order - b.data.order);
}

/** Askeleet numerojärjestyksessä. */
export async function getSteps(): Promise<Step[]> {
	const steps = await getCollection('steps');
	return steps.sort((a, b) => a.data.number - b.data.number);
}

/**
 * Palvelut ryhmiteltynä askelittain. `overrides` korvaa askeleen yleisen kysymyksen ja hyödyn
 * (tarinasivut). Askel, jolla ei ole palveluja, jätetään pois (tyhjä kohta ei näy).
 */
export async function getStepGroups(
	overrides?: { step: { id: string }; question: string; benefit: string }[],
): Promise<StepGroup[]> {
	const [steps, services] = await Promise.all([getSteps(), getServices()]);
	return steps
		.map((step) => {
			const o = overrides?.find((x) => x.step.id === step.id);
			return {
				step,
				question: o?.question ?? step.data.question,
				benefit: o?.benefit ?? step.data.benefit,
				services: services.filter((s) => s.data.step.id === step.id),
			};
		})
		.filter((g) => g.services.length > 0);
}

/** Palvelut askeljärjestyksessä (askel → order), esim. hintataulukkoa varten. */
export async function getServicesInStepOrder(): Promise<{ service: Service; step: Step }[]> {
	const groups = await getStepGroups();
	return groups.flatMap((g) => g.services.map((service) => ({ service, step: g.step })));
}

/** Hintataulukon rivit: vain palvelut, joilla on hinta. */
export async function getPricedServicesInStepOrder(): Promise<{ service: Service; step: Step }[]> {
	return (await getServicesInStepOrder()).filter((r) => r.service.data.price);
}

/** Alin hinta kaikista palveluista (etusivun "alk. … €"). Luetaan palvelujen price.from-kentästä. */
export async function getLowestPrice(): Promise<number> {
	const services = await getServices();
	return Math.min(...services.flatMap((s) => (s.data.price ? [s.data.price.from] : [])));
}

/** Euromäärä suomalaisittain: 1800 → "1 800 €". */
export function formatEur(value: number): string {
	return `${value.toLocaleString('fi-FI').replace(/\s/g, ' ')} €`;
}

export function serviceUrl(service: Service): string {
	return `${base}/palvelut/${service.data.slug}/`;
}

/** Ankkuri askeleen palveluryhmään palvelut-sivulla. */
export function stepAnchor(step: Step): string {
	return `askel-${step.id}`;
}

export function stepUrl(step: Step): string {
	return `${base}/palvelut/#${stepAnchor(step)}`;
}

/** Hintateksti listauksiin (hintataulukko, askelpolut). */
export function priceText(service: Service): string {
	const { price } = service.data;
	return price ? (price.tableDisplay ?? price.display) : quotePriceText;
}

/** Näytetään palvelulle, jolla ei ole hintaa (price puuttuu). */
export const quotePriceText = 'Tarjouksen mukaan';

/** Näytetään hinnan yhteydessä, kun `price.isProposal` on true. */
export const indicativePriceNote =
	'Hinta on suuntaa antava. Hinnoittelu tarkennetaan aina projektin määrittelyn yhteydessä.';

/** Yksinkertaiset viivaikonit (24×24) palvelukohtaisesti. */
export const serviceIcons: Record<string, string> = {
	'ai-lahtopiste': 'M4 16a8 8 0 1 1 16 0M12 16l4-5M12 16h.01',
	'johdon-strategiatyopaja':
		'M3 20h18M5 20v-6h14v6M8 14v-2a4 4 0 0 1 8 0v2M12 4v2M6.5 6.5l1.4 1.4M17.5 6.5l-1.4 1.4',
	'ai-tiekartta':
		'M5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 17h8a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h8',
	tekoalyvaatimukset: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4',
	'digitaalinen-tyokaveri':
		'M7 9h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM12 9V5M12 5h.01M9.5 14h.01M14.5 14h.01M2 14h1M21 14h1',
	'alykkaat-prosessit':
		'M4 5h5v5H4zM15 14h5v5h-5zM9 7.5h4a2 2 0 0 1 2 2v4.5M17.5 10V4M15 6.5l2.5-2.5 2.5 2.5',
	'ai-osaamispassi': 'M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v6',
	seuraa: 'M4 20h16M7 17v-4M12 17V9M17 17v-6M5 9l4-4 4 3 6-5',
};
