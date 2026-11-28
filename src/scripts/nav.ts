const MOBILE_QUERY = "(max-width: 720px)";

export function initMobileNav(): void {
	const header = document.querySelector<HTMLElement>("[data-site-header]");
	const toggle = document.querySelector<HTMLButtonElement>("[data-nav-toggle]");
	const nav = document.querySelector<HTMLElement>("[data-site-nav]");
	if (!header || !toggle || !nav) return;

	const media = window.matchMedia(MOBILE_QUERY);

	const setOpen = (open: boolean) => {
		header.classList.toggle("is-nav-open", open);
		toggle.setAttribute("aria-expanded", open ? "true" : "false");
		toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
		if (!media.matches) {
			document.body.style.removeProperty("overflow");
			return;
		}
		document.body.style.overflow = open ? "hidden" : "";
	};

	const close = () => setOpen(false);

	toggle.addEventListener("click", () => {
		setOpen(!header.classList.contains("is-nav-open"));
	});

	nav.querySelectorAll("a").forEach((link) => {
		link.addEventListener("click", () => {
			if (media.matches) close();
		});
	});

	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape") close();
	});

	media.addEventListener("change", () => {
		if (!media.matches) close();
	});
}
