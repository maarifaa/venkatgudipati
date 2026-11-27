/**
 * Fetch public WordPress posts and write Markdown files into src/content/posts.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "..", "src", "content", "posts");

function decodeHtml(html) {
	return html
		.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
		.replace(/&nbsp;/gi, " ")
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#0?39;/g, "'")
		.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
		.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function htmlToMarkdown(html) {
	return decodeHtml(
		html
			.replace(/<script[\s\S]*?<\/script>/gi, "")
			.replace(/<style[\s\S]*?<\/style>/gi, "")
			.replace(/<\/(p|div|h[1-6]|li|tr|blockquote|section|article)>/gi, "\n\n")
			.replace(/<br\s*\/?>/gi, "\n")
			.replace(/<li[^>]*>/gi, "- ")
			.replace(/<h1[^>]*>/gi, "# ")
			.replace(/<h2[^>]*>/gi, "## ")
			.replace(/<h3[^>]*>/gi, "### ")
			.replace(/<strong[^>]*>|<b[^>]*>/gi, "**")
			.replace(/<\/strong>|<\/b>/gi, "**")
			.replace(/<em[^>]*>|<i[^>]*>/gi, "_")
			.replace(/<\/em>|<\/i>/gi, "_")
			.replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)")
			.replace(/<[^>]+>/g, "")
			.replace(/\r/g, ""),
	)
		.split("\n")
		.map((line) => line.replace(/^[ \t]+/, ""))
		.join("\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
}

function cleanBody(title, body) {
	const lines = body.split("\n");
	const cleaned = [];
	const titleNorm = title.toLowerCase().replace(/[^a-z0-9]+/g, "");

	for (const line of lines) {
		const trimmed = line.trim();
		if (!trimmed) {
			cleaned.push("");
			continue;
		}

		// Drop H1/H2 that only repeat the post title
		const headingText = trimmed.replace(/^#{1,6}\s+/, "").replace(/[*_]/g, "").trim();
		const headingNorm = headingText.toLowerCase().replace(/[^a-z0-9]+/g, "");
		if (/^#{1,6}\s+/.test(trimmed) && headingNorm === titleNorm) {
			continue;
		}

		// Drop italic/bold lead-ins that were imported as indented code blocks
		const plain = trimmed.replace(/[*_]+/g, "").trim();
		if (
			/^[*_]+/.test(trimmed) &&
			/lessons in entrepreneurship are not found in books/i.test(plain)
		) {
			continue;
		}

		cleaned.push(trimmed);
	}

	return cleaned.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function cleanDescription(title, description) {
	let text = description.replace(/\n+/g, " ").trim();
	if (text.toLowerCase().startsWith(title.toLowerCase())) {
		text = text.slice(title.length).trim();
	}
	return text.slice(0, 220).trim();
}

function yamlEscape(value) {
	return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

async function fetchAllPosts() {
	const posts = [];
	let page = 1;
	while (true) {
		const url = `https://venkatgudipati.com/wp-json/wp/v2/posts?per_page=50&page=${page}&_fields=id,slug,title,content,excerpt,date`;
		const res = await fetch(url);
		if (res.status === 400) break;
		if (!res.ok) throw new Error(`WP fetch failed: ${res.status}`);
		const batch = await res.json();
		if (!Array.isArray(batch) || batch.length === 0) break;
		posts.push(...batch);
		const totalPages = Number(res.headers.get("x-wp-totalpages") || "1");
		if (page >= totalPages) break;
		page += 1;
	}
	return posts;
}

mkdirSync(outDir, { recursive: true });
const posts = await fetchAllPosts();

for (const post of posts) {
	const title = decodeHtml(post.title.rendered).trim();
	const description = cleanDescription(title, htmlToMarkdown(post.excerpt.rendered));
	const body = cleanBody(title, htmlToMarkdown(post.content.rendered));
	const pubDate = new Date(post.date).toISOString();
	const md = `---
title: ${yamlEscape(title)}
description: ${yamlEscape(description)}
pubDate: ${pubDate}
---

${body}
`;
	writeFileSync(join(outDir, `${post.slug}.md`), md);
}

console.log(`Wrote ${posts.length} posts to ${outDir}`);
