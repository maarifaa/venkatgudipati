/**
 * Assign Elementor hero images to Astro posts.
 * Primary: keyword heuristics from filenames/titles.
 * Fallback: nearest upload YYYY-MM to post pubDate (greedy).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const postsDir = join(root, "src/content/posts");
const cssDir = join(root, "wp-content-venkatgudipati/wp-content/uploads/elementor/css");
const uploadsDir = join(root, "public/uploads");

function toLocal(wpPath) {
	return wpPath.replace(/^\/wp-content\/uploads\//, "/uploads/");
}

function diskPath(localUrl) {
	return join(uploadsDir, localUrl.replace(/^\/uploads\//, ""));
}

function upsertFrontmatterImage(md, image) {
	if (/^image:\s*/m.test(md)) {
		return md.replace(/^image:\s*.*$/m, `image: "${image}"`);
	}
	if (/^pubDate:\s*.*$/m.test(md)) {
		return md.replace(/^(pubDate:\s*.*)$/m, `$1\nimage: "${image}"`);
	}
	return md.replace(/^---\n/, `---\nimage: "${image}"\n`);
}

function loadHeroes() {
	/** @type {{ id: number, local: string, ym: string, file: string }[]} */
	const heroes = [];
	for (const file of readdirSync(cssDir).filter((f) => /^post-\d+\.css$/.test(f))) {
		const id = Number(file.match(/post-(\d+)/)[1]);
		const css = readFileSync(join(cssDir, file), "utf8");
		const matches = [
			...css.matchAll(
				/background-image:url\("(https:\/\/venkatgudipati\.com)?(\/wp-content\/uploads\/[^"]+)"\)/g,
			),
		].map((m) => toLocal(m[2]));
		// Prefer later background if multiple; skip tiny brand assets when another exists
		const preferred =
			matches.find((p) => !/Untitled-design|courses-01|logo/i.test(p)) || matches[0];
		if (!preferred || !existsSync(diskPath(preferred))) continue;
		const ymMatch = preferred.match(/\/uploads\/(\d{4})\/(\d{2})\//);
		heroes.push({
			id,
			local: preferred,
			ym: ymMatch ? `${ymMatch[1]}-${ymMatch[2]}` : "9999-99",
			file: preferred.split("/").pop(),
		});
	}
	// Dedupe by image path keeping lowest id (original post)
	const byImage = new Map();
	for (const h of heroes.sort((a, b) => a.id - b.id)) {
		if (!byImage.has(h.local)) byImage.set(h.local, h);
	}
	return [...byImage.values()].sort((a, b) => a.id - b.id);
}

function loadPosts() {
	return readdirSync(postsDir)
		.filter((f) => f.endsWith(".md"))
		.map((f) => {
			const slug = f.replace(/\.md$/, "");
			const md = readFileSync(join(postsDir, f), "utf8");
			const title = (md.match(/^title:\s*"?(.*?)"?\s*$/m) || [])[1] || slug;
			const pubDate = (md.match(/^pubDate:\s*(.+)$/m) || [])[1]?.trim() || "";
			return { slug, title, pubDate, md, file: join(postsDir, f) };
		})
		.sort((a, b) => a.pubDate.localeCompare(b.pubDate));
}

/** Explicit filename / title anchors when dates alone are ambiguous */
const KEYWORD_RULES = [
	{ slugIncludes: "monkey-the-banana", fileIncludes: ["monkey-and-pain"] },
	{ slugIncludes: "we-are-more-powerful", fileIncludes: ["jane-nightbird", "nightbird"] },
	{ slugIncludes: "sometimes-the-best-way", fileIncludes: ["pause"] },
	{ slugIncludes: "dont-confuse-your-children", fileIncludes: ["daughter-ignoring"] },
	{ slugIncludes: "relationships-are-mutual", fileIncludes: ["woman-carry-her-pet"] },
	{ slugIncludes: "love-without-a-list", fileIncludes: ["newsletter-3"] },
	{ slugIncludes: "the-art-of-not-panicking", fileIncludes: ["newsletter-29"] },
	{ slugIncludes: "the-nest-that-must-empty", fileIncludes: ["jplenio", "1642770"] },
	{ slugIncludes: "the-hardest-person-to-question", fileIncludes: ["dabatepatfotos", "7581966"] },
	{ slugIncludes: "you-are-not-who-you-want", fileIncludes: ["65b1205f"] },
	{ slugIncludes: "the-300-days", fileIncludes: ["annie-spratt"] },
	{ slugIncludes: "i-refuse-to-carry", fileIncludes: ["treesan", "82ch5mvnaru"] },
	{ slugIncludes: "when-no-is-not-rejection", fileIncludes: ["ian-keefe"] },
	{ slugIncludes: "dont-convince-your-parents", fileIncludes: ["rdne-8489622"] },
	{ slugIncludes: "trust-takes-time", fileIncludes: ["cottonbro-7181902"] },
	{ slugIncludes: "why-its-time-you-drive", fileIncludes: ["yankrukov"] },
];

function scoreKeyword(post, hero) {
	const file = hero.file.toLowerCase();
	for (const rule of KEYWORD_RULES) {
		if (!post.slug.includes(rule.slugIncludes)) continue;
		if (rule.fileIncludes.some((k) => file.includes(k.toLowerCase()))) return 1000;
	}
	return 0;
}

function monthsBetween(a, b) {
	const [ay, am] = a.split("-").map(Number);
	const [by, bm] = b.split("-").map(Number);
	return Math.abs(ay * 12 + am - (by * 12 + bm));
}

const heroes = loadHeroes();
const posts = loadPosts();

/** @type {Map<string, string>} */
const assigned = new Map();
const usedHeroes = new Set();

// Pass 1: strong keyword matches
for (const post of posts) {
	let best = null;
	let bestScore = 0;
	for (const hero of heroes) {
		if (usedHeroes.has(hero.local)) continue;
		const score = scoreKeyword(post, hero);
		if (score > bestScore) {
			bestScore = score;
			best = hero;
		}
	}
	if (best && bestScore >= 1000) {
		assigned.set(post.slug, best.local);
		usedHeroes.add(best.local);
	}
}

// Pass 2: nearest upload month to pubDate among remaining
const remainingPosts = posts.filter((p) => !assigned.has(p.slug));
const remainingHeroes = heroes.filter((h) => !usedHeroes.has(h.local));

/** @type {{ post: typeof posts[0], hero: typeof heroes[0], dist: number }[]} */
const pairs = [];
for (const post of remainingPosts) {
	const postYm = post.pubDate.slice(0, 7);
	for (const hero of remainingHeroes) {
		pairs.push({ post, hero, dist: monthsBetween(postYm, hero.ym) });
	}
}
pairs.sort((a, b) => a.dist - b.dist || a.hero.id - b.hero.id);

for (const { post, hero, dist } of pairs) {
	if (assigned.has(post.slug) || usedHeroes.has(hero.local)) continue;
	if (dist > 3) continue; // don't stretch more than ~3 months
	assigned.set(post.slug, hero.local);
	usedHeroes.add(hero.local);
}

// Pass 3: remaining by chronological WP id ↔ chronological posts
const stillPosts = posts.filter((p) => !assigned.has(p.slug));
const stillHeroes = heroes.filter((h) => !usedHeroes.has(h.local)).sort((a, b) => a.id - b.id);
const n = Math.min(stillPosts.length, stillHeroes.length);
for (let i = 0; i < n; i++) {
	assigned.set(stillPosts[i].slug, stillHeroes[i].local);
	usedHeroes.add(stillHeroes[i].local);
}

for (const post of posts) {
	const image = assigned.get(post.slug);
	if (!image) continue;
	writeFileSync(post.file, upsertFrontmatterImage(post.md, image));
}

const unresolved = posts.filter((p) => !assigned.has(p.slug)).map((p) => p.slug);
const map = Object.fromEntries(assigned);
writeFileSync(join(__dirname, "post-image-map.json"), JSON.stringify({ mapped: map, unresolved }, null, 2));

console.log(`Mapped ${assigned.size}/${posts.length}`);
for (const [slug, image] of [...assigned.entries()].sort()) {
	console.log(`  ${slug}\n    → ${image}`);
}
if (unresolved.length) console.log("Unresolved:", unresolved.join(", "));
console.log(
	"Unused heroes:",
	heroes.filter((h) => !usedHeroes.has(h.local)).map((h) => `${h.id}:${h.file}`),
);
