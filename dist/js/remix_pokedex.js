// Pokémon Changes page (pokedex.html): one collapsible window per family, each its own little sheet.
//  - src/pokedex/pokemon_changes.json holds the windows: {families: [{id, title, mons, cols: [px], rows: [{k, h, c: [[cls, colspan, rowspan, html, {st, auto}]]}]}]}
//  - A cell with "auto" is a live block (stats, abilities, moves, signature item...) drawn from the site's data, so it follows
//    the game. Type over it and it becomes your own text; the Blocks menu puts a live block in any cell.
//  - Localhost: Edit uses the same Sheets-style editor as the Move Guide (remix_sheet_editor.js), one window at a time.
//  - Links: pokedex.html#mon=Dhelmise opens that Pokémon's window; remixDexJump(name) does it without loading the page again.
//  - Public view: a window only shows its contents once every Pokémon in it is revealed.
(function () {
	var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), PUB = RemixView.pub;
	var FILE = "pokedex/pokemon_changes.json", K_DRAFT = "remixPokedexDraft";
	var doc = null, dex = {}, moves = {}, vanilla = {}, abNotes = {}, editing = false, dirty = false, cur = "", editor = null, open = {};
	var $ = function (s, r) { return (r || document).querySelector(s); };
	var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
	var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
	var id = RemixView.id;
	// this page only: Fire and Psychic lean toward the Scrambled Scarlet sheet's colors (F6B26B, D5A6BD), so Fire can't be mistaken for Fighting
	var T = Object.assign({}, REMIX_TYPE_COLORS, {Fire: "#fb9638", Psychic: "#e391ca"});
	var copy = function (x) { return JSON.parse(JSON.stringify(x)); };
	var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };

	// ---- live blocks ----
	function mon(name) { return dex[id(name)]; }
	function sprite(name, scale) {
		var p = mon(name); if (!p) return "";
		return "<span class='pd-sprite' style=\"width:" + (p.spriteW || 40) * scale + "px;height:" + 30 * scale + "px;background-image:url('./doozdex-sidebar/calcsprites/" + id(name) + ".png')\"></span>";
	}
	function art(name) {
		var slug = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9 -]/g, "").replace(/ +/g, "-"), i = id(name);
		var urls = ["https://img.pokemondb.net/artwork/vector/large/" + slug + ".png", "https://img.pokemondb.net/artwork/vector/" + slug + ".png", "./doozdex-sidebar/calcsprites/" + i + ".png"];
		if (REMIX_ART.indexOf(i) >= 0) urls.unshift("./img/art/" + i + ".webp");
		return "<img class='pd-art' src='" + urls[0] + "' data-fb='" + urls.slice(1).join("|") + "' alt='" + esc(name) + "'>";
	}
	document.addEventListener("error", function (e) {
		var im = e.target; if (!im.classList || !im.classList.contains("pd-art")) return;
		var fb = (im.getAttribute("data-fb") || "").split("|").filter(Boolean); if (!fb.length) return;
		im.setAttribute("data-fb", fb.slice(1).join("|")); im.src = fb[0];
	}, true);
	function typeBox(t) { return "<span class='pd-type' style='background:linear-gradient(" + remixTypeTop(T[t]) + "," + T[t] + ");color:" + remixTypeText(T[t], t) + "'><img src='./doozdex-sidebar/icons/" + t + ".svg?v=2' alt=''><b>" + t + "</b></span>"; }
	// a type mentioned in a text takes that type's color ("50% Grass boost", "Steel-type"); names like Fire Fang or Water Absorb don't
	var TYPE_OR = Object.keys(T).join("|"), TYPE_WORD = new RegExp("\\b(" + TYPE_OR + ")(?=$|[^A-Za-z\\s]|\\s+(?:$|[^A-Z\\s]|[Tt]ype|(?:" + TYPE_OR + ")\\b))|\\b(" + TYPE_OR.toLowerCase() + ")(?=[- ]types?\\b)", "g");
	function typeWords(text) {
		return esc(text).replace(TYPE_WORD, function (w) { return "<span class='pd-ty' style='color:" + T[w[0].toUpperCase() + w.slice(1)] + "'>" + w + "</span>"; });
	}
	// "Matches user type" moves (Rapid Spin, Hyper Drill...) show as the Pokémon's own first type
	var MATCHES = /match(?:es)? (?:the )?(?:user(?:'s)?(?: primary)? type|type of the user)/i;
	function moveType(v, p) { return p && p.types && MATCHES.test(v.desc || "") ? p.types[0] : v.type; }
	function moveHtml(m, p) {
		var v = moves[m[0]]; if (!v) return esc(m[0]);
		return "<a class='pd-mv' data-mv=\"" + esc(m[0]) + "\" data-ty='" + moveType(v, p) + "' style='color:" + T[moveType(v, p)] + "'>" + esc(v.name) + "</a>";
	}
	function famMoves(who, how) {
		var by = {}, out = [], kind = function (m) { return how === "level" ? typeof m[1] === "number" : m[1] === how; };
		who = who.filter(function (n) { return ((mon(n) || {}).learntMoves || []).some(kind); });
		// the last evolution's list, at its levels; a move only a pre-evolution gets joins in at that one's level. Stars = who never gets it
		var knows = {}; who.forEach(function (n) { mon(n).learntMoves.forEach(function (m) { if (kind(m)) { var l = knows[m[0]] = knows[m[0]] || []; if (l.indexOf(n) < 0) l.push(n); } }); });
		who.slice().reverse().forEach(function (n) {
			mon(n).learntMoves.forEach(function (m) {
				var l = knows[m[0]], k = m[0] + ":" + m[1]; if (!kind(m) || l[l.length - 1] !== n || by[k]) return;
				out.push(by[k] = {m: m, has: l});
			});
		});
		if (how === "level") out.sort(function (a, b) { return a.m[1] - b.m[1]; });
		// the stars: the most common "can't learn it" gets one star, the next one two...
		var count = {}; out.forEach(function (o) { o.no = who.filter(function (n) { return o.has.indexOf(n) < 0; }).join("/"); if (o.no) count[o.no] = (count[o.no] || 0) + 1; });
		var sets = Object.keys(count).sort(function (a, b) { return count[b] - count[a]; });
		var MARK = ["*", "**", "***", "†", "††", "†††"];
		out.forEach(function (o) { o.star = !o.no ? "" : MARK[sets.indexOf(o.no)] || "†††"; });
		return {list: out, key: sets.map(function (x, i) { // "No Chimchar/Monferno" is shorter as "Only Infernape"
			var no = x.split("/"), has = who.filter(function (n) { return no.indexOf(n) < 0; });
			return (MARK[i] || "†††") + (has.length < no.length ? "Only " + esc(has.join("/")) : "No " + esc(x));
		})};
	}
	function moveList(who, how, cols) {
		var f = famMoves(who, how), p = mon(who[who.length - 1]); if (!f.list.length) return "<span class='pd-none'>None</span>";
		return "<div class='pd-list' style='--n:" + Math.ceil((f.list.length + f.key.length + cols - 1) / cols) + ";columns:" + cols + "'>" + f.list.map(function (o) {
			return "<div>" + (how === "level" ? "<b class='pd-lv'>" + lv(o.m[1]) + "</b> " : "") + moveHtml(o.m, p) + o.star + "</div>";
		}).join("") + f.key.map(function (k) { return "<div class='pd-key'>" + k + "</div>"; }).join("") + "</div>";
	}
	function lv(n) { return n === 0 ? "Ev." : (n < 10 ? "0" : "") + n + "."; }
	function abil(p, i) {
		var a = p.abilities[i]; if (!a || p.abilities.indexOf(a) < i) return "";
		if (doc.abilities && doc.abilities[a]) return doc.abilities[a]; // your own text for it
		return "<span class='pd-ab'>" + esc(a) + "</span>" + (abNotes[a] ? "<span class='pd-abn'>(" + esc(abNotes[a]) + ")</span>" : "");
	}
	// the sheet's own graph: "HP (+30)" beside a flat bar with the number written in it
	var STATS = ["HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed"];
	function diff(n) { return " <i class='pd-diff'>(<u class='" + (n > 0 ? "up" : n < 0 ? "down" : "") + "'>" + (n < 0 ? "" : "+") + n + "</u>)</i>"; }
	function van(p, n) { return p.doozianNew ? null : vanilla[id(n)]; }
	function statNames(p, n) {
		var v = van(p, n);
		return "<div class='pd-st'>" + p.baseStats.map(function (x, i) { return "<span style='color:" + remixMixHex(remixStatColor(x), "#ffffff", 0.35) + "'>" + STATS[i] + (v ? diff(x - v[i]) : "") + "</span>"; }).join("") + "</div>";
	}
	function statBars(p) {
		return "<div class='pd-st pd-sb'>" + p.baseStats.map(function (x) { return "<span><i style='width:" + Math.min(100, Math.max(16, Math.round(x / 1.6))) + "%;background:" + remixStatColor(x) + (x < 30 ? ";color:#fff" : "") + "'>" + x + "</i></span>"; }).join("") + "</div>";
	}
	function total(p, n) { var v = van(p, n); return "<span class='pd-tot'>Total" + (v ? diff(sum(p.baseStats) - sum(v)) : "") + "</span>"; }
	function sigItems(names) {
		var want = names.map(id);
		return Object.keys(REMIX_SIGNATURE_ITEMS).filter(function (it) { return REMIX_SIGNATURE_ITEMS[it].holders.some(function (h) { return want.indexOf(id(h)) >= 0; }); });
	}
	function itemIcon(it) { var n = REMIX_ITEM_ICON_IDS[id(it)]; return n ? "<img class='pd-item' src='./img/items/bitem_" + n + ".png' alt=''>" : ""; }
	var BLOCKS = {
		name: ["Name", function (p, n) { return "<span class='pd-name'>" + esc(n) + "</span>"; }],
		mini: ["Minisprite", function (p, n) { return sprite(n, 2.1); }],
		statname: ["Minisprite + New Stats", function (p, n) { return sprite(n, 2.1) + "New Stats"; }],
		art: ["Artwork", function (p, n) { return art(n); }],
		type1: ["First type", function (p) { return typeBox(p.types[0]); }],
		type2: ["Second type", function (p) { return p.types[1] ? typeBox(p.types[1]) : ""; }],
		types: ["Both types", function (p) { return "<span class='pd-types'>" + p.types.map(typeBox).join("") + "</span>"; }],
		statnames: ["Stat names + changes", statNames],
		stats: ["Stat graph", statBars],
		total: ["Total + change", total],
		bst: ["Total number", function (p) { return "<span class='pd-bst'>" + sum(p.baseStats) + "</span>"; }],
		ability1: ["First ability", function (p) { return abil(p, 0); }],
		ability2: ["Second ability", function (p) { return abil(p, 1); }],
		ability3: ["Third ability", function (p) { return abil(p, 2); }],
		level: ["Level-up moves", function (p, n, who) { return moveList(who, "level", 1); }],
		tm: ["TM moves", function (p, n, who) { return moveList(who, "tm", 2); }],
		tutor: ["Tutor moves", function (p, n, who) { return moveList(who, "tutor", 1); }],
		item: ["Signature item", function (p, n) { return sigItems([n]).map(function (it) { return "<div class='pd-itemhead'>" + itemIcon(it) + "<span><small>Signature Item</small>" + esc(it) + "</span></div>"; }).join(""); }],
		itemdesc: ["Signature item's effect", function (p, n) { return sigItems([n]).map(function (it) { return "<div class='pd-itemdesc'>" + typeWords(RemixView.itemText(it, REMIX_ITEM_DESCS[it] || "")) + "</div>"; }).join(""); }]
	};
	// a live block's html, the way the browser writes it back (so opening a cell without typing changes nothing)
	var drawn = new WeakMap(), norm = document.createElement("template");
	function cutAuto(a) { var i = a.indexOf(":"); return [a.slice(0, i), a.slice(i + 1)]; }
	function blockHtml(auto) {
		var k = cutAuto(auto), who = k[1].split("|"), n = who[who.length - 1], p = mon(n), b = BLOCKS[k[0]];
		norm.innerHTML = b && p ? b[1](p, n, who) : "<span class='pd-none'>" + esc(auto) + "?</span>";
		return norm.innerHTML;
	}
	function eachCell(f, fn) { f.rows.forEach(function (r) { r.c.forEach(function (c) { fn(c); }); }); }
	function fillLive(f) { eachCell(f, function (c) { var a = c[4] && c[4].auto; if (a) { c[3] = blockHtml(a); drawn.set(c[4], c[3]); } }); }
	function unlink(c) {
		var e = c[4], m = /^ability(\d):(.+)$/.exec(e.auto || ""), p = m && mon(m[2]);
		if (p) { var t = p.types[m[1] === "2" ? 1 : 0] || p.types[0]; e.st = Object.assign({bg: T[t], color: remixTypeText(T[t], t)}, e.st); }
		delete e.auto;
	}
	// an ability's text changed on one Pokémon: use it for that ability on every Pokémon?
	function askAll(f, c, auto) {
		var m = /^ability(\d):(.+)$/.exec(auto), p = m && mon(m[2]), a = p && p.abilities[m[1] - 1], html = c[3], el = $("#pd-ask");
		if (el) el.remove();
		if (!a) return;
		el = document.createElement("div"); el.id = "pd-ask";
		el.innerHTML = "<span>Use this for " + esc(a) + " on every Pokémon?</span><button type='button' class='mg-btn'>Every Pokémon</button><button type='button' class='mg-btn'>Only here</button>";
		document.body.appendChild(el);
		$$("button", el).forEach(function (b, i) { b.onclick = function () {
			el.remove(); if (i || c[3] !== html) return;
			doc.abilities = doc.abilities || {}; doc.abilities[a] = html;
			c[4] = Object.assign(c[4] || {}, {auto: auto}); if (c[4].st) { delete c[4].st.bg; delete c[4].st.color; }
			fillLive(f); changed(); doc.families.forEach(function (x) { if (open[x.id]) drawFam(x); }); toast(a + " now reads like this everywhere");
		}; });
	}
	// typed over a live block: it's your own text from now on
	function dropLive(f) { eachCell(f, function (c) { var e = c[4]; if (e && e.auto && drawn.has(e) && drawn.get(e) !== c[3]) { var was = e.auto; unlink(c); askAll(f, c, was); } }); }

	// ---- your own typing: moves get their type's color (and the hover box) by themselves ----
	// In a moves cell every move name counts ("15 Surf", "Growl/Play Nice", "+Iron Head*"); anywhere else only when the cell is nothing but moves.
	var typeRgb = {}, ink = document.createElement("i");
	Object.keys(T).forEach(function (t) { ink.style.color = T[t]; typeRgb[ink.style.color] = 1; });
	function readMove(t, p) {
		var m = /^(\s*)(?:(\d{1,3}|ev)(?:\.\s*|\s+))?(\+?)\s*(.+?)(\s*(?:\*+|\(.*)?\s*)$/i.exec(t), v = m && moves[id(m[4])];
		if (!v || !/[a-z]/i.test(m[4])) return "";
		return (m[2] ? "<b class='pd-lv'>" + lv(/ev/i.test(m[2]) ? 0 : +m[2]) + "</b> " : esc(m[1])) + m[3] + moveHtml([id(m[4])], p) + esc(m[5]);
	}
	function pretty(f, c) {
		if ((c[4] && c[4].auto) || /pd-(h|t|ab-c)\b/.test(c[0]) || !c[3]) return c[3];
		var t = document.createElement("template"), p = mon(f.mons[f.mons.length - 1]); t.innerHTML = c[3];
		var root = t.content, unwrap = function (e) { while (e.firstChild) e.parentNode.insertBefore(e.firstChild, e); e.remove(); };
		$$("a.pd-mv, b.pd-lv, span.pd-ty", root).forEach(unwrap);
		$$("font[color], [style*='color']", root).forEach(function (e) { // a type color the browser carried along from the move next to it
			ink.style.color = e.getAttribute("color") || e.style.color; if (!typeRgb[ink.style.color]) return;
			e.removeAttribute("color"); e.style.color = ""; if (!e.getAttribute("style")) e.removeAttribute("style"); if (!e.attributes.length && /^(FONT|SPAN)$/.test(e.tagName)) unwrap(e);
		});
		root.normalize();
		var w = document.createTreeWalker(root, 4), n, todo = [], plain = false;
		while ((n = w.nextNode())) {
			if (!n.data.trim()) continue;
			var h = readMove(n.data, p), hit = !!h;
			if (!h) { hit = true; h = n.data.split(/([\/,&])/).map(function (x, i) { if (i % 2 || !x.trim()) return esc(x); var r = readMove(x, p); if (!r) hit = false; return r || typeWords(x); }).join(""); }
			if (!hit) plain = true;
			todo.push([n, h]);
		}
		if (plain && !/\bpd-m\b/.test(c[0])) todo.forEach(function (x) { x[1] = typeWords(x[0].data); }); // sentences: only the types
		todo.forEach(function (x) {
			var own = x[0].parentNode.closest && x[0].parentNode.closest("font[color], [style*='color']"), b = document.createElement("template"); b.innerHTML = x[1];
			if (own) $$("a.pd-mv, span.pd-ty", b.content).forEach(function (a) { a.removeAttribute("style"); }); // a color you picked yourself stays
			x[0].replaceWith(b.content);
		});
		return t.innerHTML;
	}
	function prettyFam(f) {
		var tb = $("table.pd tbody", box(f));
		f.rows.forEach(function (r, i) { r.c.forEach(function (c, j) {
			var h = pretty(f, c); if (h === c[3]) return;
			c[3] = h; var td = tb && $("tr[data-i='" + i + "'] > td[data-j='" + j + "']", tb); if (td && !td.isContentEditable) ($(".pd-one", td) || td).innerHTML = h;
		}); });
	}

	// ---- a new family's window ----
	// Every window is a fine grid of 20px squares, so any block can be cut, merged and stretched freely. A new window starts
	// with the DoozDex sheet's layout merged onto it: name / types / art on the left, then stats, abilities, and moves left to right.
	var SQ = 20, WIDE = 90;
	function template(names) {
		var f = {id: names.map(id).join("-"), title: names.join(" - "), mons: names, cols: [], rows: []}, y = 0;
		for (var i = 0; i < WIDE; i++) f.cols.push(SQ);
		var put = function (at, x, cs, rs, cls, auto, html) { f.rows[at].c.push([cls, cs, rs, html || "", auto ? {auto: auto} : {}, x]); };
		var who = names.join("|"), seen = {}, itemOf = {}, tall = 0;
		names.slice().reverse().forEach(function (n) { itemOf[n] = sigItems([n]).filter(function (it) { return !seen[it] && (seen[it] = 1); }).length; });
		// a pre-evolution is as short as its stats; the last one has room for tips, and more for a signature item
		var high = names.map(function (n, i) { var h = names.length < 2 ? 26 : itemOf[n] ? 24 : i < names.length - 1 ? 16 : 20; tall += h; return h; });
		for (var r = 0; r < tall; r++) f.rows.push({k: "row", h: SQ, c: []});
		names.forEach(function (n, at) {
			var two = mon(n).types.length > 1, ab = mon(n).abilities, abs = [0, 1, 2].filter(function (i) { return ab[i] && ab.indexOf(ab[i]) === i; }), v = van(mon(n), n), H = high[at], left = H - 16;
			f.rows[y].h = f.rows[y + 1].h = 25; // room around the names
			put(y, 0, 18, 2, "pd-h pd-hname", "name:" + n); if (v) put(y, 18, 8, 2, "pd-h pd-hs", "", "(Difference From<br><i>Vanilla</i> Stats)");
			put(y, v ? 26 : 18, v ? 11 : 19, 2, "pd-h", "statname:" + n); put(y, 37, 11, 2, "pd-h", "", "Abilities");
			put(y + 2, 0, two ? 9 : 18, 2, "pd-t", "type1:" + n); if (two) put(y + 2, 9, 9, 2, "pd-t", "type2:" + n);
			put(y + 4, 0, 18, H - 4, "pd-b pd-mid", "art:" + n);
			put(y + 2, 18, 8, 12, "pd-b pd-flush pd-stn", "statnames:" + n); put(y + 2, 26, 11, 12, "pd-b pd-flush", "stats:" + n);
			abs.forEach(function (i, k) { var h = 12 / abs.length; put(y + 2 + h * k, 37, 11, h, "pd-ab-c", "ability" + (i + 1) + ":" + n); }); // two abilities share the room of three
			put(y + 14, 18, 8, 2, "pd-b pd-mid pd-tl", "total:" + n); put(y + 14, 26, 4, 2, "pd-b pd-mid pd-tl", "bst:" + n); put(y + 14, 30, 18, 2, "pd-b pd-note pd-tl", ""); // evolution...
			if (itemOf[n]) { put(y + 16, 18, 11, 4, "pd-b pd-mid", "item:" + n); put(y + 16, 29, 19, 4, "pd-b pd-note", "itemdesc:" + n); if (left > 4) put(y + 20, 18, 30, left - 4, "pd-b pd-note", ""); }
			else if (left) put(y + 16, 18, 30, left, "pd-b pd-note", "");
			y += H;
		});
		[["Level-Up Moves", "level", 48, 12], ["TM Moves", "tm", 60, 20], ["Tutor Moves", "tutor", 80, 10]].forEach(function (m) {
			put(0, m[2], m[3], 2, "pd-h", "", m[0]); put(2, m[2], m[3], y - 2, "pd-b pd-m", m[1] + ":" + who);
		});
		f.rows.forEach(function (r) { r.c.sort(function (a, b) { return a[5] - b[5]; }); r.c.forEach(function (c) { c.length = 5; }); });
		RemixSheetEditor.tidy(f);
		return f;
	}

	// ---- drawing ----
	function famTypes(f) { var t = []; f.mons.forEach(function (n) { var p = mon(n); if (p) p.types.forEach(function (x) { if (t.indexOf(x) < 0) t.push(x); }); }); return t.length ? t : ["Normal"]; }
	function shade(hex) { return remixMixHex(hex, "#000000", 0.55); }
	function lockState(f) { return !PUB ? "" : f.mons.every(function (n) { return RemixView.secret(n); }) ? "secret" : f.mons.some(function (n) { return RemixView.masked(n); }) ? "masked" : ""; }
	function headHtml(f) {
		var lk = lockState(f), t = lk === "secret" ? ["Normal"] : famTypes(f), g = t.length > 1 ? t : [t[0], t[0]], mine = editing && cur === f.id;
		var btn = function (act, label, tip) { return "<button type='button' class='mg-btn' data-act='" + act + "' title='" + tip + "'>" + label + "</button>"; };
		var name = mine ? "<input class='pd-title-in' value=\"" + esc(f.title) + "\" title='The name of this window'>" : "<span class='pd-title'>" + (lk === "secret" ? "???" : esc(f.title)) + "</span>";
		return "<div class='pd-head' data-fam='" + f.id + "' style='background:linear-gradient(90deg," + g.map(function (x) { return shade(T[x]); }).join(",") + ");border-color:" + T[t[0]] + "'>" +
			"<span class='pd-arrow'></span><span class='pd-minis'>" + (lk === "secret" ? "" : f.mons.map(function (n) { return sprite(n, 1.7); }).join("")) + "</span>" + name +
			"<span class='pd-tools'>" + (mine ? btn("up", "▲", "Move this window up") + btn("down", "▼", "Move this window down") + btn("remove", "🗑 Remove", "Remove this window") : editing ? btn("pick", "✏️ Edit this one", "Edit this window") : "") + "</span></div>";
	}
	function cellStyle(c, f, i, x) {
		var h = 0, w = 0, k; for (k = 0; k < c[2]; k++) h += (f.rows[i + k] || {h: 0}).h; for (k = 0; k < c[1]; k++) w += f.cols[x + k] || 0;
		var size = "--h:" + h + "px;--w:" + w + "px;", m = /^ability(\d):(.+)$/.exec(c[4] && c[4].auto || ""), p = m && mon(m[2]); if (!p) return " style='" + size + "'";
		var t = p.types[m[1] === "2" ? 1 : 0] || p.types[0];
		return " style='" + size + "background:" + T[t] + ";color:" + remixTypeText(T[t], t) + "'";
	}
	function tableHtml(f) {
		var ed = editing && cur === f.id, L = RemixSheetEditor.colName, at = new Map();
		RemixSheetEditor.places(f).forEach(function (q) { at.set(q.c, q.x); });
		return "<table class='mg pd" + (ed ? " rse-grid" : "") + "' data-w='" + (sum(f.cols) + (ed ? 46 : 0)) + "'><colgroup>" + (ed ? "<col style='width:46px'>" : "") + f.cols.map(function (w, x) { return "<col data-x='" + x + "' style='width:" + w + "px'>"; }).join("") + "</colgroup>" +
			(ed ? "<thead><tr><th class='rse-corner'></th>" + f.cols.map(function (w, x) { return "<th data-col='" + x + "'>" + L(x) + "<span class='rse-colgrip' data-col='" + x + "' title='Drag to resize the column'></span></th>"; }).join("") + "</tr></thead>" : "") + "<tbody>" +
			f.rows.map(function (r, i) {
				return "<tr data-i='" + i + "' style='height:" + r.h + "px'>" + (ed ? "<th class='rse-rn'>" + (i + 1) + "<span class='rse-rowgrip' title='Drag to resize the row'></span></th>" : "") + r.c.map(function (c, j) {
					return "<td class='" + c[0] + "'" + cellStyle(c, f, i, at.get(c)) + " data-j='" + j + "'" + (c[1] > 1 ? " colspan='" + c[1] + "'" : "") + (c[2] > 1 ? " rowspan='" + c[2] + "'" : "") + ">" + (c[3] && (c[1] || 1) === 1 && (c[2] || 1) === 1 ? "<div class='mg-in pd-one'>" + c[3] + "</div>" : c[3]) + "</td>";
				}).join("") + "</tr>";
			}).join("") + "</tbody></table>";
	}
	function box(f) { return document.getElementById("fam-" + f.id); }
	function drawFam(f) {
		var el = f && box(f); if (!el) return;
		var lk = lockState(f), main = lk === "secret" ? "Normal" : famTypes(f)[0], html = headHtml(f);
		if (open[f.id]) {
			if (!lk) fillLive(f);
			html += "<div class='pd-body' style='border-color:" + T[main] + ";--t1:" + T[main] + "'>" +
				(lk ? "<div class='pd-locked'>Not revealed yet!</div>" : "<style>" + RemixSheetEditor.css(f, "#fam-" + f.id) + "</style>" + tableHtml(f)) + "</div>";
		}
		el.className = "pd-fam" + (open[f.id] ? " pd-open" : "") + (editing && cur === f.id ? " pd-cur" : "");
		el.innerHTML = html;
		fit(); snug(f, el);
		if (editor && editor.on && cur === f.id) editor.mark();
	}
	function allLabel() { var b = $(".pd-all"); if (b) b.textContent = doc.families.every(function (f) { return open[f.id]; }) ? "Close all" : "Open all"; }
	function toggled(f) {
		var el = box(f), body = $(".pd-body", el);
		if (!body) { if (open[f.id]) drawFam(f); } else { el.classList.toggle("pd-open", !!open[f.id]); body.style.display = open[f.id] ? "" : "none"; fit(); }
		allLabel();
	}
	function render() {
		$("#pd-list").innerHTML = doc.families.map(function (f) { return "<div id='fam-" + f.id + "'></div>"; }).join("");
		doc.families.forEach(drawFam);
		var all = doc.families.every(function (f) { return open[f.id]; });
		$("#pd-top").innerHTML = "<h1 class='pd-h1'>Pokémon Changes</h1><div class='pd-hint'>Hover over abilities and moves to see exactly what they do. Click them to see even more detail.</div><button type='button' class='mg-btn pd-all' data-act='all'>" + (all ? "Close all" : "Open all") + "</button>";
		$("#pd-add").innerHTML = editing ? "<div class='pd-addbox'><b>New window</b><input placeholder='Pokémon, separated by commas'><button type='button' class='mg-btn' data-act='add'>＋ Add</button><span class='pd-adderr'></span></div>" : "";
		tools();
	}
	function fit() {
		var w = $("#pd-list").clientWidth - 6; // less the window's own border
		$$("table.pd").forEach(function (t) { t.style.zoom = Math.max(0.3, Math.min(1, w / +t.getAttribute("data-w"))); });
	}
	// texts shrink a little to stay inside their cell (rows keep their height, so stats and moves stay lined up), and moves until the longest
	// name fits. A size you picked yourself is never touched.
	function snug(f, el) {
		var t = $("table.pd", el), z = t && +t.style.zoom || 1; if (!t || !t.offsetWidth) return;
		$$(".pd-list", t).forEach(function (l) {
			var r = 1; $$("div", l).forEach(function (d) { r = Math.max(r, d.scrollWidth / d.clientWidth); });
			if (r > 1) l.style.fontSize = Math.max(11, parseFloat(getComputedStyle(l).fontSize) / r * .985) + "px";
		});
		$$("td.pd-note", t).forEach(function (td) {
			var c = (f.rows[td.parentNode.getAttribute("data-i")] || {c: []}).c[td.getAttribute("data-j")]; if (!c || !c[3] || ((c[4] || {}).st || {}).fs) return;
			var h = parseFloat(td.style.getPropertyValue("--h")), g = document.createRange(), pt = 15; g.selectNodeContents(td);
			while (pt > 9 && g.getBoundingClientRect().height / z > h - 9) td.style.fontSize = (pt -= .5) + "pt";
		});
	}
	if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (doc) doc.families.forEach(function (f) { if (open[f.id] && box(f) && !(editor && editor.on)) snug(f, box(f)); }); });
	function famById(i) { return doc.families.filter(function (f) { return f.id === i; })[0]; }
	function curFam() { return famById(cur) || doc.families[0]; }

	// ---- links ----
	function famOf(name) { var i = id(name); return doc.families.filter(function (f) { return f.mons.some(function (n) { return id(n) === i; }); })[0]; }
	function jump(name) {
		var f = doc && famOf(name); if (!f) return false;
		if (!open[f.id]) { open[f.id] = 1; toggled(f); }
		var el = box(f), n = f.mons.map(id).indexOf(id(name)), at = $$("td.pd-hname", el)[n], glow = at || $(".pd-head", el);
		((n > 0 && at) || el).scrollIntoView({behavior: "smooth", block: "start"});
		glow.classList.remove("pd-flash"); void glow.offsetWidth; glow.classList.add("pd-flash");
		return true;
	}
	window.remixDexJump = function (name) { if (!jump(name)) return false; try { history.replaceState(null, "", "#mon=" + encodeURIComponent(name)); } catch (e) {} return true; };
	function fromHash() { var m = /^#mon=(.+)$/.exec(location.hash); if (m) setTimeout(function () { jump(decodeURIComponent(m[1])); }, 60); }
	window.addEventListener("hashchange", fromHash);

	// ---- editing (localhost only) ----
	// the saved form: live blocks keep only which block they are
	function bare() { var d = copy(doc); d.families.forEach(function (f) { eachCell(f, function (c) { if (c[4] && c[4].auto) c[3] = ""; if (c[4] && !Object.keys(c[4]).length) c.length = 4; }); }); return d; }
	var undo = [], redo = [], draftT = 0;
	function keepDraft() { try { localStorage.setItem(K_DRAFT, JSON.stringify(bare())); } catch (e) {} }
	function changed() {
		var f = famById(cur); if (f) { dropLive(f); prettyFam(f); RemixSheetEditor.tidy(f); }
		var now = JSON.stringify(bare());
		if (undo[undo.length - 1] !== now) { undo.push(now); if (undo.length > 150) undo.shift(); redo = []; }
		dirty = true; tools();
		clearTimeout(draftT); draftT = setTimeout(keepDraft, 500);
	}
	window.addEventListener("beforeunload", function () { if (dirty && doc) keepDraft(); });
	function step(from, to) {
		if (from === undo ? undo.length < 2 : !redo.length) return;
		var x = from.pop(); if (from === undo) { to.push(x); x = undo[undo.length - 1]; } else undo.push(x);
		doc = JSON.parse(x); dirty = true; keepDraft();
		if (!famById(cur) && doc.families[0]) { cur = doc.families[0].id; open[cur] = 1; }
		render();
	}
	function post(url, text, why) { return fetch(url, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({path: FILE, content: text, why: why})}).then(function (r) { if (!r.ok) throw new Error(r.status); }); }
	function backup(why) { return post("/__backup", JSON.stringify(bare()), why).catch(function () {}); }
	if (LOCAL) setInterval(function () { if (dirty) backup("auto"); }, 180000);
	function toast(msg) {
		var t = $("#mg-toast") || document.body.appendChild(Object.assign(document.createElement("div"), {id: "mg-toast"}));
		t.textContent = msg; t.style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(function () { t.style.display = "none"; }, 4000);
	}
	function tools() {
		var el = $(".mg-edit-tools"); if (!LOCAL || PUB) { el.innerHTML = ""; return; }
		el.innerHTML = "<span class='mg-mode'><button type='button' class='mg-btn mg-mode-b" + (editing ? "" : " on") + "' data-act='preview'>👁 Preview</button><button type='button' class='mg-btn mg-mode-b" + (editing ? " on" : "") + "' data-act='edit'>✏️ Edit</button></span>" +
			(dirty ? "<button type='button' class='mg-btn mg-save' data-act='save'>💾 Save •</button><button type='button' class='mg-btn' data-act='discard'>Discard edits</button>" : "");
	}
	function startEditor() {
		if (!editor) editor = RemixSheetEditor.create({
			data: curFam, scope: ".pd-cur", grid: true, changed: changed,
			rerender: function () { drawFam(curFam()); },
			undo: function () { step(undo, redo); }, redo: function () { step(redo, undo); },
			info: function (c) { var a = c && c[4] && c[4].auto; var k = a && cutAuto(a); return a ? " · 🔗 " + BLOCKS[k[0]][0] + " (" + k[1].replace(/\|/g, " + ") + ")" : ""; },
			tools: function (btn, pop) {
				return pop("blk", "🧩 Blocks", "Put a live block in the selected cell: it fills itself in and follows the game", "<div class='rse-poprow'>Pokémon <select class='pd-blkmon'></select></div>" +
					Object.keys(BLOCKS).map(function (k) { return btn("block", BLOCKS[k][0], "", k); }).join("") + btn("unlink", "✂ Turn into normal text", "The cell keeps what it shows, but stops following the game"), true) +
					btn("swap", "⇄ Swap", "Swap what two selected cells hold, colors included (the first and last ones selected)") +
					pop("tcol", "🎨 Type color", "Give the selected cells a type's color", "<div class='rse-rts'>" + Object.keys(T).map(function (t) { return "<i class='rse-rt pd-tc' data-a='tcol' data-v='" + t + "' style='background:" + T[t] + ";color:" + remixTypeText(T[t], t) + "'>" + t + "</i>"; }).join("") + "</div>" + btn("tcol", "Back to automatic", "", ""), true);
			},
			onTool: function (a, v) {
				if (a === "tcol") { editor.cells().forEach(function (c) { var e = c[4] = c[4] || {}; e.st = e.st || {}; if (v) { e.st.bg = T[v]; e.st.color = remixTypeText(T[v], v); } else { delete e.st.bg; delete e.st.color; } }); editor.wrote(); return true; }
				if (a === "swap") {
					var two = editor.cells(), x = two[0], z = two[two.length - 1];
					if (two.length < 2) { editor.note("Select the two cells to swap first."); return true; }
					[0, 3, 4].forEach(function (i) { var q = x[i]; x[i] = z[i]; z[i] = q; });
					editor.wrote(); return true;
				}
				if (a !== "block" && a !== "unlink") return false;
				var cells = editor.cells(), who = $(".pd-blkmon").value;
				if (!cells.length) { editor.note("Click a cell first."); return true; }
				if (a === "block") { var c = cells[0], st = (c[4] || {}).st; c[4] = {auto: v + ":" + who}; if (st) c[4].st = st; c[3] = ""; }
				else cells.forEach(function (q) { if (q[4] && q[4].auto) unlink(q); });
				editor.wrote(); return true;
			}
		});
		editor.start();
		var fm = curFam().mons; $(".pd-blkmon").innerHTML = (fm.length > 1 ? "<option value=\"" + esc(fm.join("|")) + "\">Whole family (moves)</option>" : "") + fm.map(function (n) { return "<option>" + esc(n) + "</option>"; }).join("");
		editor.mark();
	}
	function setCur(f) { if (editor) editor.stop(); cur = f ? f.id : ""; if (f) open[f.id] = 1; render(); if (f && editing) startEditor(); }
	function setEdit(on) {
		if (on === editing) return;
		if (!on && editor) editor.stop(); // finishes the cell being typed in
		editing = on; document.body.classList.toggle("mg-editing", on);
		if (on && !undo.length) undo.push(JSON.stringify(bare()));
		if (on) setCur(doc.families.filter(function (x) { return open[x.id]; })[0] || doc.families[0]); else render();
	}
	function addFam(el) {
		var names = el.querySelector("input").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean), err = el.querySelector(".pd-adderr");
		if (!names.length) return;
		var bad = names.filter(function (n) { return !mon(n); });
		if (bad.length) { err.textContent = "Not in the dex: " + bad.join(", "); return; }
		names = names.map(function (n) { return mon(n).name; });
		var had = names.filter(famOf); if (had.length) { err.textContent = "Already has a window: " + had.join(", "); return; }
		var f = template(names); doc.families.push(f); changed(); setCur(f); box(f).scrollIntoView({behavior: "smooth"});
	}
	// typing a window's name or a new family isn't typing in a cell (window: runs before the sheet editor's own keys)
	window.addEventListener("keydown", function (e) {
		if (e.target.closest && e.target.closest(".pd-title-in, .pd-addbox input")) {
			e.stopImmediatePropagation();
			if (e.key === "Enter") { var a = e.target.closest(".pd-addbox"); if (a) addFam(a); else e.target.blur(); }
			return;
		}
		if (!editing || !(e.ctrlKey || e.metaKey) || (editor && editor.editing())) return;
		var k = e.key.toLowerCase();
		if (k === "z" && !e.shiftKey) { e.preventDefault(); step(undo, redo); } else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); step(redo, undo); }
	}, true);
	document.addEventListener("change", function (e) { if (e.target.classList.contains("pd-title-in")) { var f = curFam(); f.title = e.target.value.trim() || f.title; changed(); } });

	document.addEventListener("click", function (e) {
		if (!doc) return;
		var b = e.target.closest(".pd-page [data-act]"), act = b && b.getAttribute("data-act"), hd = e.target.closest(".pd-head"), f = hd && famById(hd.getAttribute("data-fam"));
		// two clicks for anything that takes work away
		var sure = function (label) { if (b.classList.contains("sure")) return true; b.classList.add("sure"); b.textContent = label; return false; };
		if (act === "all") {
			var any = doc.families.some(function (x) { return !open[x.id]; });
			open = {}; if (any) doc.families.forEach(function (x) { open[x.id] = 1; }); else if (editing && cur) open[cur] = 1;
			doc.families.forEach(toggled);
		}
		else if (act === "edit" || act === "preview") setEdit(act === "edit");
		else if (act === "pick") setCur(f);
		else if (act === "up" || act === "down") {
			var i = doc.families.indexOf(f), to = act === "up" ? i - 1 : i + 1;
			if (doc.families[to]) { doc.families.splice(i, 1); doc.families.splice(to, 0, f); changed(); render(); box(f).scrollIntoView({block: "nearest"}); }
		}
		else if (act === "remove") {
			if (!sure("Click again to remove")) return;
			editor.stop(); doc.families.splice(doc.families.indexOf(f), 1); changed(); setCur(doc.families[0]); toast("Window removed. Ctrl+Z brings it back.");
		}
		else if (act === "add") addFam(b.closest(".pd-addbox"));
		else if (act === "save") {
			if (editor && editor.on) editor.cells(); // finishes the cell being typed in
			var text = JSON.stringify(bare()); backup("save");
			post("/__save", text).then(function () { dirty = false; clearTimeout(draftT); localStorage.removeItem(K_DRAFT); tools(); toast("Saved to the website folder"); },
				function () { toast("Couldn't save: the local server isn't running. Your edits are still kept in this browser."); });
		}
		else if (act === "discard") {
			if (sure("Click again to discard")) backup("discard").then(function () { clearTimeout(draftT); dirty = false; localStorage.removeItem(K_DRAFT); location.reload(); });
		}
		if (act || !e.target.closest) return;
		if (hd && !e.target.closest("input")) {
			if (editing && cur === f.id) return; // the window being edited stays open
			if (open[f.id]) delete open[f.id]; else open[f.id] = 1;
			toggled(f); return;
		}
		var mv = !editing && e.target.closest(".pd-mv"); if (mv) { hideTip(); window.remixSidebarMove(moves[mv.getAttribute("data-mv")].name); return; }
		var ab = abilityAt(e.target); if (ab) { hideTip(); window.remixSidebarMove(ab, "dzOpenAbility"); }
	});
	// right-click or double-click a move: its spot in the Move Guide
	var toGuide = function (e) {
		var mv = !editing && e.target.closest && e.target.closest(".pd-mv"); if (!mv) return;
		e.preventDefault(); location.href = "./moveguide.html#move=" + encodeURIComponent(moves[mv.getAttribute("data-mv")].name);
	};
	document.addEventListener("contextmenu", toGuide); document.addEventListener("dblclick", toGuide);

	// ---- hovering a move: what it does ----
	function abilityAt(el) {
		var td = !editing && el.closest && el.closest("td.pd-ab-c"); if (!td) return "";
		var t = (td.innerText || "").split("\n")[0].replace(/\(.*/, "").trim();
		return REMIX_ABILITY_DESCS[t] ? t : "";
	}
	var tip = null;
	function hideTip() { if (tip) tip.style.display = "none"; }
	document.addEventListener("mouseover", function (e) {
		var a = !editing && e.target.closest && e.target.closest(".pd-mv"); var ab = a ? "" : abilityAt(e.target); if (!a && !ab) return hideTip();
		var v = a && moves[a.getAttribute("data-mv")], t = a && a.getAttribute("data-ty"); if (a && !v) return;
		if (!tip) { tip = document.createElement("div"); tip.id = "pd-tip"; document.body.appendChild(tip); }
		var box1 = function (k, val) { return "<span><small>" + k + "</small><b>" + val + "</b></span>"; };
		if (ab) {
			a = e.target.closest("td"); var cs = getComputedStyle(a); tip.style.borderColor = cs.backgroundColor;
			tip.innerHTML = "<div class='pd-tip-h' style='background:" + cs.backgroundColor + ";color:" + cs.color + "'><b>" + esc(ab) + "</b><i>Ability</i></div><div class='pd-tip-d'>" + typeWords(REMIX_ABILITY_DESCS[ab]) + "</div><div class='pd-tip-f'>Click: sidebar</div>";
		} else {
		tip.style.borderColor = T[t];
		tip.innerHTML = "<div class='pd-tip-h' style='background:" + T[t] + ";color:" + remixTypeText(T[t], t) + "'><img src='./doozdex-sidebar/icons/" + t + ".svg?v=2' alt=''><b>" + esc(v.name) + "</b><i>" + t + " · " + v.category + "</i></div>" +
			"<div class='pd-tip-s'>" + box1("Power", v.power > 1 ? v.power : "—") + box1("Accuracy", v.acc > 1 && v.acc <= 100 ? v.acc + "%" : "—") + box1("PP", v.pp) + "</div>" +
			"<div class='pd-tip-d'>" + typeWords(v.desc || "") + "</div><div class='pd-tip-f'>Click: sidebar · Right-click: Move Guide</div>";
		}
		tip.style.display = "block";
		var r = a.getBoundingClientRect(), W = tip.offsetWidth, H = tip.offsetHeight;
		tip.style.left = Math.max(6, Math.min(r.left, document.documentElement.clientWidth - W - 8)) + "px";
		tip.style.top = (r.bottom + H + 10 < innerHeight ? r.bottom + 6 : Math.max(6, r.top - H - 6)) + "px";
	});
	window.addEventListener("scroll", hideTip, {passive: true});
	var lastW = 0;
	new ResizeObserver(function (en) { var w = Math.round(en[0].contentRect.width); if (doc && w !== lastW) { lastW = w; fit(); if (editor && editor.on) editor.mark(); } }).observe($("#pd-list"));

	document.body.classList.add("mg-sitebg");
	var get = function (u) { return fetch(u, {cache: "no-cache"}).then(function (r) { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }); };
	Promise.all([get("./" + FILE), get("./doozdex-sidebar/data.json"), get("./pokedex/vanilla_stats.json"), get("./pokedex/ability_notes.json")]).then(function (a) {
		abNotes = a[3]; dex = a[1].pokedex; moves = a[1].moves;
		Object.keys(a[2]).forEach(function (n) { vanilla[id(n)] = a[2][n]; });
		doc = a[0];
		var draft = null; try { draft = LOCAL && !PUB && JSON.parse(localStorage.getItem(K_DRAFT)); } catch (e) {}
		if (draft && draft.families && JSON.stringify(draft) !== JSON.stringify(doc)) { doc = draft; dirty = true; }
		// a family listed with only its Pokémon gets the basic layout
		doc.families = doc.families.map(function (f) { return f.rows ? f : Object.assign(template(f.mons), f.title ? {title: f.title} : {}); });
		if (doc.families.length === 1) open[doc.families[0].id] = 1;
		render(); fromHash();
	}).catch(function (e) { $("#pd-list").innerHTML = "<div class='mg-loading'>Couldn't load the Pokémon changes (" + esc(e) + ").</div>"; });
})();
