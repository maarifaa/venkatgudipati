const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const EASTER_EGG_MESSAGE = "Clarity comes from being heard.";

export function prefersReducedMotion(): boolean {
	return window.matchMedia(REDUCED_MOTION).matches;
}

export function initReveals(): void {
	const nodes = document.querySelectorAll<HTMLElement>("[data-reveal]");
	if (!nodes.length) return;

	if (prefersReducedMotion()) {
		nodes.forEach((el) => el.classList.add("is-in"));
		return;
	}

	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (!entry.isIntersecting) continue;
				entry.target.classList.add("is-in");
				observer.unobserve(entry.target);
			}
		},
		{ rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
	);

	nodes.forEach((el) => observer.observe(el));
}

function showToast(message: string): void {
	const existing = document.querySelector(".delight-toast");
	existing?.remove();

	const toast = document.createElement("div");
	toast.className = "delight-toast";
	toast.setAttribute("role", "status");
	toast.textContent = message;
	document.body.appendChild(toast);

	requestAnimationFrame(() => toast.classList.add("is-visible"));

	window.setTimeout(() => {
		toast.classList.remove("is-visible");
		window.setTimeout(() => toast.remove(), 320);
	}, 3200);
}

export function initBrandEasterEgg(): void {
	const brand = document.querySelector<HTMLAnchorElement>(".brand");
	if (!brand) return;

	let activations = 0;
	let resetTimer: number | undefined;
	let navigateTimer: number | undefined;

	brand.addEventListener("click", (event) => {
		event.preventDefault();
		activations += 1;

		if (resetTimer) window.clearTimeout(resetTimer);
		if (navigateTimer) window.clearTimeout(navigateTimer);

		resetTimer = window.setTimeout(() => {
			activations = 0;
		}, 800);

		if (activations >= 3) {
			activations = 0;
			if (resetTimer) window.clearTimeout(resetTimer);
			showToast(EASTER_EGG_MESSAGE);
			return;
		}

		const href = brand.href;
		navigateTimer = window.setTimeout(() => {
			if (activations > 0 && activations < 3) {
				activations = 0;
				if (window.location.href !== href) {
					window.location.href = href;
				}
			}
		}, 280);
	});
}

export function initDelight(): void {
	initReveals();
	initBrandEasterEgg();
}

initDelight();
