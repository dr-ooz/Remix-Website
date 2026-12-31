// Battle HQ's parts (Dooz 12-30). Computer: a second row under the top tabs that jumps to a part ("should always stay there").
// Phone: one part at a time, the calc itself split into You, Field and Enemy with the result always on top.
// Also: how the calc fits next to the sidebar on small laptops, and the first-time note about the Trainer AI.
// Only Battle HQ has parts, every other tab just opens its page.
$(function () {
	if (!document.querySelector(".move-result-group")) return;
	var doc = document.documentElement, body = document.body, mobile = !!window.REMIX_PHONE;
	function $id(i) { return document.getElementById(i); }
	function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
	function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

	/* ---- the parts ---- */
	var PARTS = [
		{k: "calc", label: "Damage Calc", short: "Calc", at: function () { return document.querySelector(".rx-sec[data-sec=calc]"); }},
		{k: "boss", label: "Trainer Rosters", short: "Trainers", at: function () { return document.querySelector("#bg-row .rx-sec[data-sec=boss]"); }},
		{k: "mine", label: "Your Team", short: "Your Team", at: function () { return document.querySelector("#bg-row .bg-mine-bar"); }},
		{k: "ai", label: "Trainer AI Guide", short: "AI Guide", open: function () { if (window.remixOpenAiGuide) remixOpenAiGuide(); }}
	];
	function show(p) { // a part you folded away opens again when you jump to it
		var a = p.at(), hide = a && a.querySelector(".rx-sec-hide");
		if (a && a.classList.contains("rx-sec-closed") && hide) hide.click();
		return a;
	}
	function row(cls, act) {
		var r = document.createElement("div"); r.className = cls; r.setAttribute("role", "group"); r.setAttribute("aria-label", "Parts of Battle HQ");
		PARTS.forEach(function (p) {
			var b = document.createElement("button"); b.type = "button"; b.textContent = mobile ? p.short : p.label; b.setAttribute("data-k", p.k);
			b.onclick = function () { act(p); }; r.appendChild(b);
		});
		return r;
	}
	function mark(r, k) { [].forEach.call(r.children, function (b) { if (b.getAttribute("data-k") === k) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); }); }

	if (!mobile) {
		var nav = $id("rx-nav");
		if (nav) {
			var bar = row("hq-parts", function (p) {
				if (p.open) return p.open();
				var a = show(p); if (!a) return;
				window.scrollTo({top: p.k === "calc" ? 0 : a.getBoundingClientRect().top + scrollY - nav.offsetHeight - 8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
			});
			nav.appendChild(bar);
			var busy = false, where = function () { // the part you are looking at
				busy = false; var now = "calc", line = nav.offsetHeight + 120;
				PARTS.forEach(function (p) { var a = p.at && p.at(); if (a && a.offsetParent && a.getBoundingClientRect().top < line) now = p.k; });
				if (scrollY + innerHeight > doc.scrollHeight - 4 && scrollY > 200) now = "mine";
				mark(bar, now);
			};
			addEventListener("scroll", function () { if (!busy) { busy = true; requestAnimationFrame(where); } }, {passive: true});
			where();
		}
		/* ---- room for the calc next to the sidebar: all three columns, all three a bit smaller (down to 85%), or two columns with the field below ---- */
		var THREE = 1196, TWO = 896, fit = function () {
			var phone = matchMedia("(max-width: 820px)").matches, w = body.clientWidth - 30, two = !phone && w < THREE * .85;
			doc.classList.toggle("rx-fit", !phone); doc.classList.toggle("rx-two", two);
			doc.style.setProperty("--rx-z", phone ? 1 : Math.min(1, Math.floor(w / (two ? TWO : THREE) * 1000) / 1000));
		};
		if (window.ResizeObserver) new ResizeObserver(fit).observe(body);
		addEventListener("resize", fit); fit();
	} else {
		var top = document.createElement("div"); top.id = "hq-top";
		var sides = [["you", "You"], ["field", "Field"], ["foe", "Enemy"]], res = document.createElement("div"), seg = document.createElement("div");
		var part = function (k) { PARTS.forEach(function (p) { body.classList.toggle("hq-" + p.k, p.k === k); }); mark(parts, k); };
		var parts = row("hq-parts", function (p) { if (p.open) return p.open(); show(p); part(p.k); scrollTo(0, 0); dispatchEvent(new Event("resize")); });
		var side = function (k) { sides.forEach(function (s) { body.classList.toggle("hq-" + s[0], s[0] === k); }); [].forEach.call(seg.children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-k") === k ? "true" : "false"); }); };
		res.id = "hq-res"; seg.id = "hq-seg";
		sides.forEach(function (s) { var b = document.createElement("button"); b.type = "button"; b.textContent = s[1]; b.setAttribute("data-k", s[0]); b.onclick = function () {
			side(s[0]); dispatchEvent(new Event("resize"));
			var g = document.querySelector(".main-result-group"), y = g.getBoundingClientRect().bottom + scrollY - top.offsetHeight; if (scrollY > y) scrollTo(0, y);
		}; seg.appendChild(b); });
		top.appendChild(parts); top.appendChild(res); top.appendChild(seg);
		body.insertBefore(top, body.firstChild);
		var main = $id("mainResult"), copy = function () { res.textContent = main.textContent; };
		if (main) { new MutationObserver(copy).observe(main, {childList: true, characterData: true, subtree: true}); copy(); }
		part("calc"); side("you");
	}

	/* ---- the first time in Battle HQ: the Trainer AI has changed. The words are a draft, Dooz reads them first ---- */
	var NOTE = {
		title: "The Trainer AI has changed!",
		text: "Trainers in Remix think differently than in the original games. They go for the KO whenever they see one, they don't cheat on immunities, and you can predict when they switch. It's worth a quick look before your first big fight.",
		again: mobile ? "You can always come back to it: tap \"AI Guide\" at the top of Battle HQ." : "You can always come back to it: click \"Trainer AI Guide\" at the top of Battle HQ."
	}, KEY = "remixAiNoteSeen";
	function note() {
		if (load(KEY) || $id("hq-note") || (mobile && !body.classList.contains("dz-calc"))) return;
		var n = document.createElement("div"); n.id = "hq-note"; n.setAttribute("role", "dialog"); n.setAttribute("aria-label", NOTE.title);
		[["b", NOTE.title], ["p", NOTE.text], ["p", NOTE.again]].forEach(function (x) { var e = document.createElement(x[0]); e.textContent = x[1]; n.appendChild(e); });
		n.lastChild.className = "hq-again";
		var x = document.createElement("button"), go = document.createElement("button"), key = function (e) { if (e.key === "Escape") close(); };
		function close() { save(KEY, "1"); n.remove(); removeEventListener("keydown", key); }
		x.type = go.type = "button"; x.className = "hq-x"; x.textContent = "\u2715"; x.title = "Close"; x.setAttribute("aria-label", "Close"); x.onclick = close;
		go.className = "hq-go"; go.textContent = "Show me what changed"; go.onclick = function () { close(); if (window.remixOpenAiGuide) remixOpenAiGuide(); };
		n.insertBefore(go, n.lastChild); n.appendChild(x); body.appendChild(n); addEventListener("keydown", key);
	}
	setTimeout(note, 900);
	if (mobile) new MutationObserver(note).observe(body, {attributes: true, attributeFilter: ["class"]}); // the calc is a tab there
});
