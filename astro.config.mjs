import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
	site: "https://venkatgudipati.com",
	trailingSlash: "always",
	integrations: [sitemap()],
	redirects: {
		"/educate/": "/training/",
	},
	server: {
		host: "127.0.0.1",
		port: 4321,
	},
	vite: {
		server: {
			watch: {
				ignored: ["**/_trash_*/**", "**/node_modules/**", "**/.git/**"],
			},
		},
	},
});
