import { getCollection, type CollectionEntry } from 'astro:content';

// Teemat ja tarinat. Osoite muodostuu tiedostonimestä:
//   src/content/themes/projektityo.md         → /ratkaisut/projektityo/
//   src/content/stories/aloittamassa.md        → /ratkaisut/<teema>/aloittamassa/

export type Theme = CollectionEntry<'themes'>;
export type Story = CollectionEntry<'stories'>;
export type Program = CollectionEntry<'programs'>;

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const solutionsPage = `${base}/ratkaisut/`;

export async function getThemes(): Promise<Theme[]> {
	const themes = await getCollection('themes');
	return themes.sort((a, b) => a.data.order - b.data.order);
}

/** Kaikki tarinat teemojen ja oman järjestyksensä mukaan. */
export async function getStories(): Promise<Story[]> {
	const [themes, stories] = await Promise.all([getThemes(), getCollection('stories')]);
	const themeOrder = new Map(themes.map((t, i) => [t.id, i]));
	return stories.sort(
		(a, b) =>
			(themeOrder.get(a.data.theme.id) ?? 0) - (themeOrder.get(b.data.theme.id) ?? 0) || a.data.order - b.data.order,
	);
}

export async function getStoriesByTheme(theme: Theme): Promise<Story[]> {
	return (await getStories()).filter((s) => s.data.theme.id === theme.id);
}

export function themeUrl(theme: Theme | string): string {
	const id = typeof theme === 'string' ? theme : theme.id;
	return `${base}/ratkaisut/${id}/`;
}

export function storyUrl(story: Story): string {
	return `${base}/ratkaisut/${story.data.theme.id}/${story.id}/`;
}

/** Kokonaispalvelut order-kentän mukaan. Osoite: /ratkaisut/<tiedostonimi>/. */
export async function getPrograms(): Promise<Program[]> {
	const programs = await getCollection('programs');
	return programs.sort((a, b) => a.data.order - b.data.order);
}

export function programUrl(program: Program | string): string {
	const id = typeof program === 'string' ? program : program.id;
	return `${base}/ratkaisut/${id}/`;
}
