import type { APIRoute } from 'astro';
import { getServices, serviceUrl } from '../lib/services';
import { getPrograms, getStories, getThemes, programUrl, solutionsPage, storyUrl, themeUrl } from '../lib/content';

// Sivukartta hakukoneille. Oma staattinen endpoint (ei sitemap-pakettia): sivut luetaan
// sisältökokoelmista, joten uusi palvelu, teema tai tarina päätyy sivukarttaan automaattisesti.
// robots.txt (public/) viittaa tähän osoitteeseen.

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const GET: APIRoute = async ({ site }) => {
	if (!site) throw new Error('astro.config.mjs: site puuttuu, sivukarttaa ei voi muodostaa');
	const [services, themes, stories, programs] = await Promise.all([
		getServices(),
		getThemes(),
		getStories(),
		getPrograms(),
	]);

	const paths = [
		`${base}/`,
		solutionsPage,
		...themes.map((t) => themeUrl(t)),
		...stories.map((s) => storyUrl(s)),
		...programs.map((p) => programUrl(p)),
		`${base}/palvelut/`,
		...services.map((s) => serviceUrl(s)),
		`${base}/meista/`,
		`${base}/yhteydenotto/`,
		`${base}/tietosuoja/`,
	];

	const urls = paths.map((p) => `\t<url><loc>${new URL(p, site).href}</loc></url>`).join('\n');
	const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

	return new Response(xml, {
		headers: { 'Content-Type': 'application/xml; charset=utf-8' },
	});
};
