// Top bar shared by every page: DoozDex logo (far left), the site's sections, Ultra Remix logo (far right).
// Live sections are links; the rest are greyed out until they're built (flip "live" when one is done).
// blurb: a short line under the tab (drafts from 12-27, Dooz rewords them).
var REMIX_NAV = [
	{label: "Art Gallery", href: "./gallery.html", live: true,
		tip: "Every Doozian form with its before and after", blurb: "Before and after"},
	{label: "PokéDex", href: "./pokedex.html", live: true, tip: "Every Pokémon change", blurb: "Pokémon changes"},
	{label: "MoveDex", href: "./moveguide.html", live: true, tip: "Every move change, by type and by category", blurb: "Move changes"},
	{label: "AbilityDex", tip: "Coming soon", blurb: ""},
	{label: "ItemDex", tip: "Coming soon", blurb: ""},
	{label: "Battle HQ", href: "./", live: true, tip: "Damage calc, Trainer Rosters (boss guide), Trainer AI guides and player team layouts", blurb: "Calc and trainers"},
	{label: "Adventure HQ", tip: "Coming soon: walkthrough, progression, level caps, TM and item locations", blurb: ""},
	{label: "Features & QoL", tip: "Coming soon", blurb: ""},
	{label: "Discord", href: "https://discord.com/invite/Wz9UYFFZhn", live: true, ext: true, tip: "Discord server", blurb: "Come say hi"}
];
(function () {
	var nav = document.getElementById("rx-nav");
	if (!nav) return;
	var here = location.pathname.split("/").pop() || "index.html";
	var cur = function (h) { var f = h.replace("./", "") || "index.html"; return f === here || (f === "index.html" && here === ""); };
	var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "&#39;"); };
	nav.innerHTML = "<div class='rx-nav'><a class='rx-nav-logo rx-nav-left' href='./' title='Remix DoozDex'><img src='./img/DoozDexLogo.png' alt='DoozDex'></a>" +
		"<div class='rx-nav-tabs'>" + REMIX_NAV.map(function (t) {
			var tab = !t.live ? "<span class='rx-tab rx-tab-soon' title='" + esc(t.soon || t.tip) + "'>" + esc(t.label) + "<small>soon</small></span>" :
				"<a class='rx-tab" + (!t.ext && cur(t.href) ? " rx-tab-cur" : "") + "' href='" + esc(t.href) + "' title='" + esc(t.tip) + "'" +
				(t.ext ? " target='_blank' rel='noopener'" : "") + ">" + esc(t.label) + "</a>";
			return "<div class='rx-tabcol'>" + tab + "<div class='rx-tab-blurb'>" + esc(t.blurb || "") + "</div></div>";
		}).join("") + "</div>" +
		"<button type='button' class='rx-nav-logo rx-nav-right' title='Pokémon Ultra Remix'><img src='./img/UltraRemixLogo.png' alt='Pokémon Ultra Remix'></button></div>";
})();

// The bar is always there (Dooz 12-26): slimmer once you scroll. --rx-nav-h = its height, for whatever sticks below it.
(function () {
	var nav = document.getElementById("rx-nav");
	if (!nav) return;
	var ticking = false, pinned = false;
	function height() { nav.classList.toggle("rx-nav-small", nav.clientWidth < 1000); document.documentElement.style.setProperty("--rx-nav-h", nav.offsetHeight + "px"); }
	function update() {
		ticking = false;
		var y = window.scrollY, now = pinned ? y > 30 : y > 130; // two limits, so it never flickers between its two sizes
		if (now === pinned) return;
		pinned = now;
		document.body.classList.toggle("rx-nav-pinned", pinned);
		height();
	}
	window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, {passive: true});
	if (window.ResizeObserver) new ResizeObserver(height).observe(nav);
	height(); update();
})();
