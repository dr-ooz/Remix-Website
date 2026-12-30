// The Trainer AI Guide: a pop-up window opened from the calc's "Trainer AI Guide" box (remix_compact.js).
// Topics on the left, the picked topic's points on the right. The text lives in remix_ai_guide_data.js.
(function () {
	var G = window.REMIX_AI_GUIDE, pub = !window.RemixView || RemixView.pub;
	if (!G || (G.draft && pub)) return; // a draft is only for the dev view (the box keeps its "Coming soon" line)
	// the example fight with Gladion, for everybody (Dooz 12-29: okay to show)
	var X = null;
	$.getScript("./js/remix_ai_example_data.js", function () { X = window.REMIX_AI_EXAMPLE; });
	function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
	function txt(s) { return esc(s).replace(/\*([^*]+)\*/g, "<b>$1</b>"); }
	function part(label, cls, s) { return s ? "<div class='ag-part'><span class='ag-lab " + cls + "'>" + label + "</span><div>" + [].concat(s).map(function (l) { return "<p>" + txt(l) + "</p>"; }).join("") + "</div></div>" : ""; }
	// every bullet has its own colour, mixed up on purpose so that neighbours never blend into each other (Dooz 12-29: not a gradient)
	var PALETTE = ["#c6a0ff", "#ffd25e", "#5fe3d6", "#ff8fb0", "#7fb2ff", "#ffab6b", "#93e07c", "#ee8cf5"];
	function shade(i) { return " style='--k:" + PALETTE[i % PALETTE.length] + "'"; }
	var KNOW = [["now", "<path d='M2 12c3-5 6.500-7.500 10-7.500S19 7 22 12c-3 5-6.500 7.500-10 7.500S5 17 2 12z'/><circle cx='12' cy='12' r='3'/>"], ["out", "<circle cx='10.500' cy='10.500' r='6.500'/><path d='M15.500 15.500L21 21'/>"], ["never", "<path d='M4 4l16 16M9.500 5a10 10 0 0 1 2.500-.4c3.500 0 7 2.400 10 7.400a19 19 0 0 1-3 3.800M6 7.500A19 19 0 0 0 2 12c3 5 6.500 7.400 10 7.400a10 10 0 0 0 4-.9'/>"]];
	function sign(j) { return "<svg viewBox='0 0 24 24' aria-hidden='true'>" + KNOW[j][1] + "</svg>"; }
	function know() { return "<div class='ag-know'>" + KNOW.map(function (k, j) { return "<div class='ag-k-" + k[0] + "'><b>" + sign(j) + esc(G.know[k[0]][0]) + "</b><p>" + txt(G.know[k[0]][1]) + "</p></div>"; }).join("") + "</div>"; }
	function items(l) {
		if (!l.some(function (i) { return i.k; })) return l.map(item).join("");
		var rest = l.filter(function (i) { return !i.k; });
		return KNOW.map(function (k, j) { return "<section class='ag-kpart ag-k-" + k[0] + "'><h4>" + sign(j) + esc(G.know[k[0]][0]) + "</h4><p>" + txt(G.know[k[0]][1]) + "</p>" + l.filter(function (i) { return i.k === k[0]; }).map(function (i) { return item(i); }).join("") + "</section>"; }).join("") + (rest.length ? "<section class='ag-kpart'><h4>Also</h4>" + rest.map(item).join("") + "</section>" : "");
	}
	function box1(s) { return "<div class='ag-ex'><b>Example</b><p>" + txt(s) + "</p></div>"; }
	function item(i, at, all) {
		return "<details class='ag-item'" + (all ? shade(at) : "") + "><summary><span>" + txt(i.t) + "</span></summary><div class='ag-body'>" +
			part("Vanilla", "ag-v", i.v) + part("Remix", "ag-r", i.r) + (X && X.lines[i.t] ? box1(X.lines[i.t]) : "") + "</div></details>";
	}
	function link(t) { return "<button type='button' class='ag-go' data-go='" + (titles.indexOf(t) + 1) + "'>" + esc(t) + "</button>"; }
	function fightPart(p, i) {
		var max = Math.max.apply(null, p.rows.map(function (r) { return r[1]; }).concat(p.unit ? [p.hp] : []));
		return "<section class='ag-fp' id='ag-fp" + (i + 1) + "'><h4><i>" + (i + 1) + "</i>" + esc(p.t) + "</h4>" +
			"<div class='ag-who'>" + (p.foe ? "<b>" + esc(p.foe) + "</b> against your " : "Against your ") + "<b>" + esc(p.you) + "</b> <span>" + p.hp + "% HP left</span></div>" +
			(p.head ? "<div class='ag-cap'>" + esc(p.head) + "</div>" : "") +
			"<div class='ag-dmg'>" + p.rows.map(function (r, k) {
				var ko = p.unit && r[1] >= p.hp;
				return "<div class='ag-row" + (p.hit.indexOf(k) >= 0 ? " ag-pick" : "") + "'><span>" + esc(r[0]) + (r[2] ? " <small>" + esc(r[2]) + "</small>" : "") + "</span>" +
					"<span class='ag-bar'><i style='width:" + (r[1] / max * 100).toFixed(1) + "%'></i></span><b>" + r[1] + p.unit + (ko ? " <em>KO</em>" : "") + "</b></div>";
			}).join("") + "</div>" +
			"<div class='ag-vs'><div><b class='ag-v'>Vanilla</b><p>" + txt(p.v) + "</p></div><div class='ag-new'><b class='ag-r'>Remix</b><p>" + txt(p.r) + "</p></div></div>" +
			"<p class='ag-why'>" + txt(p.why) + " " + link(p.go) + "</p></section>";
	}
	function fight() {
		return "<div class='ag-title'>" + esc(X.title) + "</div><p class='ag-note'>" + txt(X.note) + "</p><p class='ag-say'>" + txt(X.say) + "</p>" + X.parts.map(fightPart).join("");
	}
	function short(t) { // a small example at the bottom of a topic
		var s = X && X.short[t];
		return s ? "<div class='ag-ex'><b>Example</b><p>" + txt(s[0]) + (s[1] ? " <button type='button' class='ag-go' data-go='" + (titles.length + 1) + "' data-part='" + s[1] + "'>See it in the fight</button>" : "") + "</p></div>" : "";
	}
	function page(n) {
		if (X && n > titles.length) return fight();
		if (!n) return "<div class='ag-title'>Biggest changes</div><ul class='ag-big'>" + G.biggest.map(function (b, i) {
			return "<li" + shade(i) + "><button type='button' class='ag-go' data-go='" + (titles.indexOf(b.go) + 1) + "' title='More about this'>" + txt(b.t) + "</button>" + (b.know ? know() : "") + b.n.map(function (s) { return "<p>" + txt(s) + "</p>"; }).join("") + "</li>";
		}).join("") + "</ul>";
		var g = G.groups[n - 1];
		return "<div class='ag-title'>" + esc(g.title) + (g.items.length ? "<button type='button' class='btn ag-all'>Open all</button>" : "") + "</div>" +
			(g.say ? "<p class='ag-say'>" + txt(g.say) + "</p>" : "") + (g.steps ? "<ol>" + g.steps.map(function (s) { return "<li>" + txt(s) + "</li>"; }).join("") + "</ol>" : "") + (g.doubles ? "<button type='button' class='btn ag-doubles'>Open Doubles AI Calc</button>" : "") + items(g.items) + short(g.title) + (X && X.steps[g.title] || []).map(box1).join("");
	}
	var titles = G.groups.map(function (g) { return g.title; });
	var box = null;
	function pick(n) {
		box.find(".ag-nav button").each(function (i) { $(this).toggleClass("ag-cur", i === n).attr("aria-current", i === n ? "true" : null); });
		box.find(".ag-main").html(page(n)).scrollTop(0);
		box.scrollTop(0); // on a phone the whole window scrolls
	}
	function build() {
		box = $("<dialog id='ai-guide' aria-label='Trainer AI Guide'><div class='ag-head'><b>Trainer AI Guide</b>" + (G.draft ? "<i>Draft: only you can see this</i>" : "") +
			"<button type='button' class='ag-close' title='Close' aria-label='Close'>&times;</button></div><div class='ag-cols'><nav class='ag-nav'>" +
			["Biggest changes"].concat(titles, X ? [X.title] : []).map(function (t) { return "<button type='button'>" + esc(t) + "</button>"; }).join("") +
			"</nav><div class='ag-main'></div></div></dialog>").appendTo("body");
		function label() { box.find(".ag-all").text(box.find("details:not([open])").length ? "Open all" : "Close all"); }
		box.on("click", ".ag-nav button", function () { pick($(this).index()); });
		box.on("click", ".ag-go", function () { pick(+$(this).attr("data-go")); var p = $(this).attr("data-part"); if (p) document.getElementById("ag-fp" + p).scrollIntoView(); });
		box.on("click", ".ag-all", function () { box.find("details").prop("open", box.find("details:not([open])").length > 0); label(); });
		box[0].addEventListener("toggle", label, true); // "toggle" doesn't bubble
		box.on("click", ".ag-doubles", function () { box[0].close(); if (!$("#dai-open").hasClass("on")) $("#dai-open").click(); });
		box.on("click", ".ag-close", function () { box[0].close(); });
		box.on("mousedown", function (e) { if (e.target === box[0]) box[0].close(); }); // a click outside the window
		pick(0);
	}
	// the window is as tall as "Biggest changes" needs, so all of it shows at once (a small screen gets smaller text first);
	// the other topics keep that height, then it goes back to the topic you were reading
	function fit() {
		var cur = box.find(".ag-cur").index(), el = box[0], main = box.find(".ag-main")[0], size = 16;
		if (window.matchMedia("(max-width: 700px)").matches) { el.style.height = el.style.fontSize = ""; return; } // phones: a fixed size from main.css, the window scrolls
		pick(0);
		main.style.overflowY = "hidden"; // a scrollbar left over from the last size would throw the measuring off
		do { el.style.height = ""; el.style.fontSize = size + "px"; } while (main.scrollHeight > main.clientHeight + 1 && --size >= 12);
		el.style.height = el.offsetHeight + "px";
		main.style.overflowY = "";
		pick(cur);
	}
	$(window).on("resize", function () { if (box && box[0].open) fit(); });
	window.remixOpenAiGuide = function () {
		if (!box) build();
		if (box[0].open) return;
		box[0].showModal();
		fit();
	};
})();
