// Top bar shared by every page: DoozDex logo (far left), the site's sections, Ultra Remix logo (far right).
// Live sections are links; the rest are greyed out until they're built (flip "live" when one is done).
// tip: what you read when you hover over the tab, no small text below it (Dooz 12-27; drafts, he rewords them).
// (abilities and items are searched in the DoozDex sidebar, so they have no tab: Dooz 12-28)
var REMIX_NAV = [
	{label: "Art Gallery", href: "./gallery.html", live: true,
		tip: "Every Doozian and new form: before and after, showcases, design notes, inspirations, videos and more"},
	{label: "PokéDex", href: "./pokedex.html", live: true, tip: "Every Pokémon change"},
	{label: "MoveDex", href: "./moveguide.html", live: true, tip: "Every move change, by type and by category"},
	{label: "Battle HQ", href: "./index.html", live: true, tip: "Your one-stop shop for battles: damage calculator, trainer rosters and boss fights, team layout maker and the trainer AI guide"},
	{label: "Adventure HQ", tip: "Coming soon: walkthrough, progression, level caps, TM and item locations"},
	{label: "Features & QoL", tip: "Coming soon"},
	{label: "Discord", href: "https://discord.com/invite/Wz9UYFFZhn", live: true, ext: true, tip: "Wanna see what I'm working on? Best place to see is here - I post a lot of stuff like updates, patch notes, streams, reveals and more. It's a chill community and I'd love for more people to join!"}
];
// one icon per tab, in the order above
var REMIX_NAV_ICONS = [
	"<svg class='rx-ti' aria-hidden='true' viewBox='0 0 24 24'><g fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect x='3' y='4' width='18' height='16' rx='2'/><circle cx='8.5' cy='9.5' r='1.6'/><path d='M21 16l-5-5-8.500 9'/></g></svg>",
	"<svg class='rx-ti' aria-hidden='true' viewBox='0 0 24 24'><g fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><circle cx='12' cy='12' r='9'/><path d='M3 12h5.500M15.500 12H21'/><circle cx='12' cy='12' r='3.300'/></g></svg>",
	"<img class='rx-ti2' alt='' src='./doozdex-sidebar/icons/Physical.webp'><img class='rx-ti2' alt='' src='./doozdex-sidebar/icons/Special.webp'>",
	"<svg class='rx-ti' aria-hidden='true' viewBox='0 0 24 24'><g fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M4 4l11.500 11.500M4 4v3.500l9.500 9.500M4 4h3.500l9.500 9.500M20 4l-7 7M20 4v3.500l-5.500 5.500M20 4h-3.500l-5.500 5.500M9.500 11.500L7 17M13 18.500l5.500-5.500M5.500 13l5.500 5.500M17 16.500l3 3M7 16.500l-3 3'/></g></svg>",
	"<svg class='rx-ti' aria-hidden='true' viewBox='0 0 24 24'><g fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14'/></g></svg>",
	"<svg class='rx-ti' aria-hidden='true' viewBox='0 0 24 24'><g fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M14.500 6.500a4.500 4.500 0 0 1 5.800-1.300l-3 3 .5 2 2 .5 1.200-1.200a4.500 4.500 0 0 1-6.200 4.300L8 20.500a2.100 2.100 0 0 1-3-3l6.700-6.800a4.500 4.500 0 0 1 2.800-4.200z' transform='translate(-.5 -.5)'/></g></svg>",
	"<svg class='rx-ti' aria-hidden='true' viewBox='0 0 24 24'><path fill='currentColor' d='M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z'/></svg>"
];
// purple on the left to teal on the right (Dooz 12-27: version A); also used by the gallery's top row
function remixBlend(i, n) { var a = [146, 84, 232], b = [34, 201, 176], k = n > 1 ? i / (n - 1) : 0; return a.map(function (x, j) { return Math.round(x + (b[j] - x) * k); }).join(","); }
(function () {
	var nav = document.getElementById("rx-nav");
	if (!nav) return;
	var here = location.pathname.split("/").pop() || "index.html";
	var cur = function (h) { var f = h.replace("./", "") || "index.html"; return f === here || (f === "index.html" && here === ""); };
	var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "&#39;"); };
	nav.innerHTML = "<div class='rx-nav'><a class='rx-nav-logo rx-nav-left' href='./' title='Remix DoozDex'><img src='./img/DoozDexLogo.png' alt='DoozDex'></a>" +
		"<div class='rx-nav-tabs'>" + REMIX_NAV.map(function (t, i) {
			var look = " style='--c:" + remixBlend(i, REMIX_NAV.length) + "' data-tip='" + esc(t.tip) + "' aria-description='" + esc(t.tip) + "'", icon = REMIX_NAV_ICONS[i] || "";
			var tab = !t.live ? "<span class='rx-tab rx-tab-soon'" + look + ">" + icon + esc(t.label) + "</span>" :
				"<a class='rx-tab" + (!t.ext && cur(t.href) ? " rx-tab-cur" : "") + "' href='" + esc(t.href) + "'" + look +
				(t.ext ? " target='_blank' rel='noopener'" : "") + ">" + icon + esc(t.label) + "</a>";
			return "<div class='rx-tabcol'>" + tab + "</div>";
		}).join("") + "</div>" +
		"<button type='button' class='rx-nav-logo rx-nav-right' title='Pokémon Ultra Remix'><img src='./img/UltraRemixLogo.png' alt='Pokémon Ultra Remix'></button></div>";
})();

// The bar is always there (Dooz 12-26): slimmer once you scroll. --rx-nav-h = its height, for whatever sticks below it.
(function () {
	var nav = document.getElementById("rx-nav");
	if (!nav) return;
	var ticking = false, pinned = false, small = matchMedia("(max-width: 700px)");
	function height() { nav.classList.toggle("rx-nav-small", nav.clientWidth < 1000); document.documentElement.style.setProperty("--rx-nav-h", nav.offsetHeight + "px"); }
	function update() {
		ticking = false;
		var y = window.scrollY, now = small.matches || (pinned ? y > 30 : y > 130); // a phone always gets the slim row; two limits, so it never flickers between its two sizes
		if (now === pinned) return;
		pinned = now;
		document.body.classList.toggle("rx-nav-pinned", pinned);
		height();
	}
	window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, {passive: true});
	small.addEventListener("change", update);
	if (window.ResizeObserver) new ResizeObserver(height).observe(nav);
	height(); update();
})();

// Keyboard and screen readers: Enter or Space presses what is otherwise only clickable, and the calc's number boxes say what they are. Nothing here changes the look.
document.addEventListener("keydown", function (e) {
	var t = e.target;
	if ((e.key !== "Enter" && e.key !== " ") || !t.matches || !t.matches(".bg-tpick, td.mg-hd")) return;
	e.preventDefault(); t.click();
});
window.addEventListener("load", function () {
	["p1", "p2"].forEach(function (id, n) {
		var p = document.getElementById(id), who = "Pokémon " + (n + 1);
		if (!p) return;
		function name(sel, text) { [].forEach.call(p.querySelectorAll(sel), function (el) { if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", typeof text === "string" ? text : text(el)); }); }
		[["base", "base stat"], ["ivs", "IVs"], ["evs", "EVs"]].forEach(function (k) {
			name("tr input." + k[0], function (el) { var l = el.closest("tr").querySelector("label"); return who + ", " + (l ? l.textContent.trim() + " " : "") + k[1]; });
		});
		name("input.percent-hp", who + ", HP in percent");
		name("input.move-bp", function (el) { return who + ", move " + ([].indexOf.call(p.querySelectorAll("input.move-bp"), el) + 1) + " power"; });
		name("select.boost", function (el) { var l = el.closest("tr"); l = l && l.querySelector("label"); return who + ", " + (l ? l.textContent.trim() + " " : "") + "stat change"; });
		[["move-type", "type"], ["move-cat", "category"], ["move-selector", "name"]].forEach(function (k) {
			name("select." + k[0], function (el) { return who + ", move " + ([].indexOf.call(p.querySelectorAll("select." + k[0]), el) + 1) + " " + k[1]; });
		});
		name("input.set-selector", who + ", choose a Pokémon");
		name(".select2-container.set-selector .select2-focusser", who + ", choose a Pokémon");
		name(".select2-container.move-selector .select2-focusser", function (el) { return who + ", move " + ([].indexOf.call(p.querySelectorAll(".select2-container.move-selector .select2-focusser"), el) + 1); });
	});
});
