// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
	// GitHub Pages omalla verkkotunnuksella, sivusto tarjoillaan juuresta.
	site: 'https://aivanto.fi',

	// Ei koodiesimerkkejä sisällössä; Shikin inline-tyylit eivät ole CSP-yhteensopivia.
	markdown: { syntaxHighlight: false },

	// Tietoturva: GitHub Pages ei salli omia HTTP-otsakkeita, joten CSP annetaan
	// <meta http-equiv="content-security-policy"> -elementtinä. Astro laskee
	// script-src- ja style-src-hashit automaattisesti omille skripteille ja tyyleille.
	// HUOM: CSP ei toimi dev-tilassa – testaa `npm run build && npm run preview`.
	// Jos lisäät uuden ulkoisen palvelun (upotus, analytiikka, fontti), lisää sen
	// domain tähän vain sille direktiiville, jota se oikeasti tarvitsee.
	security: {
		csp: {
			algorithm: 'SHA-256',
			directives: [
				"default-src 'self'",
				"base-uri 'self'",
				"object-src 'none'",
				"form-action 'self'",
				"img-src 'self' data:",
				"font-src 'self'",
				"connect-src 'self'",
				"manifest-src 'self'",
				// Yhteydenottolomake (Microsoft Forms) upotetaan iframena.
				'frame-src https://forms.cloud.microsoft https://forms.office.com',
				'upgrade-insecure-requests',
			],
		},
	},
});
