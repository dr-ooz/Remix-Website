// Public view / dev view. Loaded first on every page (and inside the sidebar's iframe), right after remix_reveals.js.
//  - The live site is ALWAYS the public view. There is no unlock there on purpose.
//  - On this computer (localhost) it's the dev view: everything shows. The corner button previews the public view.
// Each Pokemon's state (remix_reveals.js, written by reveals.html): "done" = everything shows, "progress" = shows what it
// has plus a badge, "secret" = "???" with no name / types / art, nothing written = unrevealed (types + icon only).
var RemixView = (function () {
	var KEY = "remixPublicPreview";
	var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname), preview = false;
	try { if (local && /^#(edit|build)\b/.test(location.hash)) localStorage.removeItem(KEY); } catch (e) {} // the editor shortcuts: always the dev view
	try { preview = localStorage.getItem(KEY) === "1"; } catch (e) {}
	var pub = !local || preview;
	var data = typeof REMIX_REVEALS === "object" && REMIX_REVEALS || {};
	var MESSAGE = "Pokémon Trainer Teams will be completed and revealed after Pokémon Changes are finished.";

	function id(n) { return String(n || "").normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, ""); }
	// names only the calc uses -> the dex entry whose state they follow
	function alias(i) {
		i = i.replace(/totem$/, "").replace(/^(deerling|sawsbuck)(summer|autumn|winter)$/, "$1");
		return {aegislashshield: "aegislash", miniormeteor: "minior", basculinbluestriped: "basculinblue", zygarde: "zygarde50"}[i] || i;
	}
	var states = {}, k;
	for (k in data.states || {}) states[id(k)] = data.states[k];
	function state(name) { var i = id(name); return states[i] || states[alias(i)] || ""; }
	function open(name) { var s = state(name); return s === "done" || s === "progress"; }

	// Secret names turn into "???" wherever text mentions them (item descriptions, guides, hover text...)
	var hide = pub ? (data.hide || []).slice().sort(function (a, b) { return b.length - a.length; }) : [];
	var LETTER = "A-Za-z0-9\\u00C0-\\u024F";
	var re = hide.length ? new RegExp("(^|[^" + LETTER + "])(?:" + hide.map(function (n) {
		return n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	}).join("|") + ")(?![" + LETTER + "])", "gi") : null;
	function scrub(t) { return re && t ? String(t).replace(re, "$1???") : t; }
	if (re && window.MutationObserver) {
		var ATTRS = ["title", "alt", "data-tip", "aria-label", "placeholder"];
		var fixText = function (n) {
			if (n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) return;
			var s = scrub(n.data); if (s !== n.data) n.data = s;
		};
		var fixEl = function (el) {
			ATTRS.forEach(function (a) { var v = el.getAttribute(a), s = v && scrub(v); if (v && s !== v) el.setAttribute(a, s); });
		};
		var walk = function (n) {
			if (n.nodeType === 3) return fixText(n);
			if (n.nodeType !== 1) return;
			fixEl(n);
			for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
		};
		new MutationObserver(function (list) {
			list.forEach(function (m) {
				if (m.type === "characterData") fixText(m.target);
				else if (m.type === "attributes") fixEl(m.target);
				else m.addedNodes.forEach(walk);
			});
		}).observe(document.documentElement, {childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS});
		walk(document.documentElement);
	}

	// the corner switch: this computer only, and only on the page itself (not in the sidebar's frame)
	if (local && window === window.top) document.addEventListener("DOMContentLoaded", function () {
		var box = document.createElement("div");
		box.id = "rx-view";
		box.style.cssText = "position:fixed;right:10px;bottom:46px;z-index:3000;display:flex;gap:6px;font:bold 12px/1 sans-serif";
		var css = "border:2px solid " + (pub ? "#ffb347" : "#8a5ab8") + ";border-radius:6px;background:#221d2a;color:" +
			(pub ? "#ffcf8a" : "#c9a6ef") + ";padding:6px 9px;cursor:pointer;text-decoration:none";
		var b = document.createElement("button");
		b.type = "button"; b.style.cssText = css;
		b.textContent = pub ? "Switch to dev view" : "Switch to public view";
		b.title = pub ? "You are on the public view (what visitors see)" : "You are on the dev view (only you can see it)";
		b.onclick = function () { try { localStorage.setItem(KEY, pub ? "0" : "1"); } catch (e) {} location.reload(); };
		box.appendChild(b);
		if (!/reveals\.html$/.test(location.pathname)) {
			var a = document.createElement("a");
			a.href = "./reveals.html"; a.textContent = "Reveals"; a.style.cssText = css;
			a.title = "Mark which Pokémon are revealed";
			box.appendChild(a);
		}
		document.body.appendChild(box);
		document.body.style.paddingBottom = "90px"; // room to scroll page content clear of these buttons
	});

	// Signature items (remix_item_reveal.js, from remix-data/item_teasers.json): parts of the text stay "???" until the
	// Pokemon they belong to are revealed, and so do the names of holders that aren't revealed yet (unless the item shows
	// them anyway). Other items' text is never touched.
	function items() { return typeof REMIX_ITEM_REVEAL === "object" && REMIX_ITEM_REVEAL || {}; }
	function itemMasked(item) { var r = items()[item]; return pub && !!r && !r.holders.some(open); }
	function itemText(item, text) {
		var r = items()[item];
		if (!pub || !r || !text) return text;
		text = String(text).replace(/\u2019/g, "'");
		for (var i = 0; i < (r.hide || []).length; i++) {
			var h = r.hide[i];
			if (h[2].some(open)) continue;
			if (text.indexOf(h[0]) === -1) return "Unrevealed"; // reworded since: the build warns about it
			text = text.split(h[0]).join(h[1]);
		}
		var names = Object.keys(r.names).filter(function (n) { return (r.show || []).indexOf(n) === -1; })
			.sort(function (a, b) { return b.length - a.length; });
		if (names.length) text = text.replace(new RegExp("(^|[^A-Za-z])((?:Alolan |Kanto |Zen |Totem |A-)?)(" + names.map(function (n) {
			return n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
		}).join("|") + ")(?![A-Za-z])", "g"), function (all, before, form, n) { return r.names[n].some(open) ? all : before + "\u2063???"; }); // (invisible mark: a hidden name, the sidebar shows it bold)
		return text.replace(/\?\?\?\.( \?\?\?\.)+/g, "???.");
	}

	// May the public see one Pokemon's own text for an item (REMIX_ITEM_BY_MON)? Only once nothing in the item is hidden any
	// more: a Pokemon's text can repeat effects that another holder still keeps secret. mon = "" for a Pokemon that isn't a holder.
	function itemMonOpen(item, mon) {
		var r = items()[item];
		return !pub || !r || ((r.hide || []).every(function (h) { return h[2].some(open); }) && (mon ? open(mon) : r.holders.every(open)));
	}

	return {
		itemMonOpen: itemMonOpen,
		itemTotal: function (item) { return pub && items()[item] ? items()[item].shown.length : 0; }, // 0 = don't show a total
		// is this Pokemon listed under the item: revealed, or one the item shows anyway (never a secret one)
		itemLists: function (item, name) { var r = items()[item]; return !pub || open(name) || !!(r && r.listed && r.listed.indexOf(name) !== -1 && state(name) !== "secret"); },
		itemIconHidden: function (item) { var r = items()[item]; return !!(r && r.hideIcon && itemMasked(item)); },
		itemMasked: itemMasked, itemText: itemText,
		local: local, pub: pub, state: state, id: id, scrub: scrub, trainerMessage: MESSAGE,
		// is this Pokemon's data hidden right now? / is the Pokemon itself hidden?
		masked: function (name) { return pub && !open(name); },
		secret: function (name) { return pub && state(name) === "secret"; }
	};
})();
