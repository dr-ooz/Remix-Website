// The Trainer AI Guide: a pop-up window opened from the calc's "Trainer AI Guide" box (remix_compact.js).
// Topics on the left, the picked topic's points on the right. The text lives in remix_ai_guide_data.js.
(function () {
	var G = window.REMIX_AI_GUIDE, pub = !window.RemixView || RemixView.pub;
	if (!G || (G.draft && pub)) return; // a draft is only for the dev view (the box keeps its "Coming soon" line)
	function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
	function txt(s) { return esc(s).replace(/\*([^*]+)\*/g, "<b>$1</b>"); }
	function part(label, cls, s) { return s ? "<div class='ag-part'><span class='ag-lab " + cls + "'>" + label + "</span><div>" + [].concat(s).map(function (l) { return "<p>" + txt(l) + "</p>"; }).join("") + "</div></div>" : ""; }
	function item(i) {
		return "<details class='ag-item'><summary><span>" + txt(i.t) + "</span></summary><div class='ag-body'>" +
			part("Vanilla", "ag-v", i.v) + part("Remix", "ag-r", i.r) + "</div></details>";
	}
	function page(n) {
		if (!n) return "<div class='ag-title'>Biggest changes</div><ul class='ag-big'>" + G.biggest.map(function (b) {
			return "<li><button type='button' class='ag-go' data-go='" + (titles.indexOf(b.go) + 1) + "' title='More about this'>" + txt(b.t) + "</button>" + b.n.map(function (s) { return "<p>" + txt(s) + "</p>"; }).join("") + "</li>";
		}).join("") + "</ul>";
		var g = G.groups[n - 1];
		return "<div class='ag-title'>" + esc(g.title) + (g.items.length ? "<button type='button' class='btn ag-all'>Open all</button>" : "") + "</div>" +
			(g.say ? "<p class='ag-say'>" + txt(g.say) + "</p>" : "") + (g.steps ? "<ol>" + g.steps.map(function (s) { return "<li>" + txt(s) + "</li>"; }).join("") + "</ol>" : "") + (g.doubles ? "<button type='button' class='btn ag-doubles'>Open Doubles AI Calc</button>" : "") + g.items.map(item).join("");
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
			["Biggest changes"].concat(titles).map(function (t) { return "<button type='button'>" + esc(t) + "</button>"; }).join("") +
			"</nav><div class='ag-main'></div></div></dialog>").appendTo("body");
		function label() { box.find(".ag-all").text(box.find("details:not([open])").length ? "Open all" : "Close all"); }
		box.on("click", ".ag-nav button", function () { pick($(this).index()); });
		box.on("click", ".ag-go", function () { pick(+$(this).attr("data-go")); });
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
