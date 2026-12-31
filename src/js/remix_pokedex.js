// Pokémon Changes page (pokedex.html): one collapsible window per family, each its own little sheet.
//  - src/pokedex/pokemon_changes.json holds the windows: {families: [{id, title, mons, cols: [px], rows: [{k, h, c: [[cls, colspan, rowspan, html, {st, auto}]]}]}]}
//  - A cell with "auto" is a live block (stats, abilities, moves, signature item...) drawn from the site's data, so it follows
//    the game. Type over it and it becomes your own text; the Blocks menu puts a live block in any cell.
//  - Localhost: Edit uses the same Sheets-style editor as the Move Guide (remix_sheet_editor.js), one window at a time.
//  - Links: pokedex.html#mon=Dhelmise opens that Pokémon's window; remixDexJump(name) does it without loading the page again.
//  - Public view: a window only shows its contents once every Pokémon in it is revealed.
(function () {
	var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), PUB = RemixView.pub;
	// ?test=1: a test copy of the sheets with the newest editor ideas. It lives in this browser only and can't save over the real ones
	var TEST = LOCAL && !PUB && /[?&]test=1\b/.test(location.search);
	var FILE = "pokedex/pokemon_changes.json", K_DRAFT = TEST ? "remixPokedexTest" : "remixPokedexDraft";
	var doc = null, dex = {}, moves = {}, vanilla = {}, abNotes = {}, abMoves = {}, evos = {}, editing = false, dirty = false, cur = "", editor = null, open = {};
	var $ = function (s, r) { return (r || document).querySelector(s); };
	var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
	var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
	var id = RemixView.id;
	// this page only: Fire and Psychic lean toward the Scrambled Scarlet sheet's colors (F6B26B, D5A6BD), so Fire can't be mistaken for Fighting
	var T = Object.assign({}, REMIX_TYPE_COLORS, {Fire: "#fb9638", Psychic: "#e391ca"});
	var copy = function (x) { return JSON.parse(JSON.stringify(x)); };
	var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };

	// ---- your edits to the game's own data ----
	// Type over a stat, type, ability, move or evolution and it's kept as an edit of that Pokémon, apart from the text of the page:
	// doc.edits[id] = {name, stats: [n or null, x6], types, abilities, add: [[move, how]], rem: [[move, how]], evo: [{to, how, arg, level}]}
	// (how = a level, "tm" or "tutor"). Everything on the page counts them in; "Send to game" writes them into the game files.
	function raw(name) { return dex[id(name)]; }
	function mon(name) {
		var p = raw(name), e = p && doc && doc.edits && doc.edits[id(name)]; if (!e) return p;
		var q = Object.assign({}, p);
		if (e.stats) q.baseStats = p.baseStats.map(function (x, i) { return e.stats[i] == null ? x : e.stats[i]; });
		if (e.types) q.types = e.types;
		if (e.abilities) q.abilities = e.abilities;
		if (e.add || e.rem) { var gone = (e.rem || []).map(String); q.learntMoves = (p.learntMoves || []).filter(function (m) { return gone.indexOf(String(m)) < 0; }).concat(e.add || []); }
		return q;
	}
	function ed(n) { var all = doc.edits = doc.edits || {}, i = id(n); return all[i] = all[i] || {name: raw(n).name}; }
	function evosOf(n) { var e = doc.edits && doc.edits[id(n)]; return (e && e.evo) || evos[id(n)] || []; }
	function has(list, x) { x = String(x); return (list || []).some(function (y) { return String(y) === x; }); }
	function less(list, x) { x = String(x); return (list || []).filter(function (y) { return String(y) !== x; }); }
	function give(n, mv, how) { var e = ed(n), x = [mv, how]; if (has(e.rem, x)) e.rem = less(e.rem, x); else if (!has(raw(n).learntMoves, x) && !has(e.add, x)) e.add = (e.add || []).concat([x]); }
	function take(n, mv, how) { var e = ed(n), x = [mv, how]; if (has(e.add, x)) e.add = less(e.add, x); else if (has(raw(n).learntMoves, x) && !has(e.rem, x)) e.rem = (e.rem || []).concat([x]); }
	// edits that change nothing (any more) go away: typed back, or already in the game
	function tidyEdits() {
		var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
		Object.keys(doc.edits || {}).forEach(function (i) {
			var e = doc.edits[i], p = dex[i]; if (!p) return;
			if (e.stats) { e.stats = e.stats.map(function (x, k) { return x === p.baseStats[k] ? null : x; }); if (e.stats.every(function (x) { return x == null; })) delete e.stats; }
			if (e.types && same(e.types, p.types)) delete e.types;
			if (e.abilities && same(e.abilities, p.abilities)) delete e.abilities;
			if (e.add) e.add = e.add.filter(function (x) { return !has(p.learntMoves, x); });
			if (e.rem) e.rem = e.rem.filter(function (x) { return has(p.learntMoves, x); });
			if (e.add && !e.add.length) delete e.add; if (e.rem && !e.rem.length) delete e.rem;
			if (e.evo && same(e.evo, evos[i] || [])) delete e.evo;
			if (Object.keys(e).length < 2) delete doc.edits[i];
		});
		if (doc.edits && !Object.keys(doc.edits).length) delete doc.edits;
	}
	function editCount() { return Object.keys(doc.edits || {}).length; }

	function tpl(html) { var t = document.createElement("template"); t.innerHTML = html; return t.content; }
	function linesOf(html) {
		var out = [""], brk = function () { if (out[out.length - 1]) out.push(""); };
		(function walk(n) {
			Array.prototype.forEach.call(n.childNodes, function (x) {
				if (x.nodeType === 3) { out[out.length - 1] += x.data; return; }
				if (x.nodeType !== 1) return;
				if (x.tagName === "BR") { brk(); return; }
				var b = /^(DIV|P|LI)$/.test(x.tagName) || /\bpd-abn?\b/.test(x.className);
				if (b) brk(); walk(x); if (b) brk();
			});
		})(tpl(html));
		return out.map(function (s) { return s.replace(/[\s ]+/g, " ").trim(); }).filter(Boolean);
	}
	// the lines of a box with your own formatting: [{text, segs: [[words, css]]}]. Type colors and the bold level numbers are the sheet's own
	var SKIP = ".pd-lv, .pd-mk, .pd-diff";
	function cssOf(n, top) {
		var got = {}, deco = {}, set = function (p, v) { if (v && !(p in got)) got[p] = v; };
		for (var e = n.parentNode; e && e !== top && e.nodeType === 1; e = e.parentNode) {
			var s = e.style, g = e.tagName, own = !e.matches(SKIP);
			["color", "background-color", "font-family", "font-size", "font-weight", "font-style"].forEach(function (p) {
				var v = s.getPropertyValue(p); if (!v || /^var|inherit|initial/.test(v)) return;
				if (p === "color") { ink.style.color = v; if (typeRgb[ink.style.color]) return; }
				set(p, v);
			});
			(s.textDecorationLine || s.textDecoration || "").split(" ").forEach(function (w) { if (/^(underline|line-through)$/.test(w)) deco[w] = 1; });
			if (own && /^(B|STRONG)$/.test(g)) set("font-weight", "bold"); if (own && /^(I|EM)$/.test(g)) set("font-style", "italic");
			if (own && g === "U") deco.underline = 1; if (/^(S|STRIKE|DEL)$/.test(g)) deco["line-through"] = 1;
			if (g === "FONT") { ink.style.color = e.getAttribute("color") || ""; if (ink.style.color && !typeRgb[ink.style.color]) set("color", ink.style.color); set("font-family", e.getAttribute("face")); }
		}
		if (/^(normal|400)$/.test(got["font-weight"])) delete got["font-weight"]; if (got["font-style"] === "normal") delete got["font-style"];
		if (/^(transparent|rgba\(0, 0, 0, 0\))$/.test(got["background-color"])) delete got["background-color"];
		if (Object.keys(deco).length) got["text-decoration-line"] = Object.keys(deco).sort().join(" ");
		return Object.keys(got).sort().map(function (p) { return p + ":" + got[p]; }).join(";");
	}
	function bitsOf(html) {
		var root = tpl(html), out = [[]], brk = function () { if (out[out.length - 1].length) out.push([]); };
		(function walk(n) {
			Array.prototype.forEach.call(n.childNodes, function (x) {
				if (x.nodeType === 3) { var l = out[out.length - 1], k = cssOf(x, root), z = l[l.length - 1]; if (z && z[1] === k) z[0] += x.data; else l.push([x.data, k]); return; }
				if (x.nodeType !== 1) return;
				if (x.tagName === "BR") { brk(); return; }
				var b = /^(DIV|P|LI)$/.test(x.tagName); if (b) brk(); walk(x); if (b) brk();
			});
		})(root);
		return out.map(function (l) { return {text: l.map(function (s) { return s[0]; }).join("").replace(/[\s\u00a0]+/g, " ").trim(), segs: l}; }).filter(function (l) { return l.text; });
	}
	function wear(el, css) { css.split(";").forEach(function (p) { var i = p.indexOf(":"); if (i > 0) el.style.setProperty(p.slice(0, i), p.slice(i + 1), "important"); }); }
	function segNodes(segs) { return segs.map(function (s) { var x = document.createTextNode(s[0]); if (!s[1]) return x; var e = document.createElement("span"); wear(e, s[1]); e.appendChild(x); return e; }); }
	function typeNames(text) { return text.split(/[\s\/,&+]+/).map(function (w) { return Object.keys(T).filter(function (t) { return t.toLowerCase() === w.toLowerCase(); })[0]; }).filter(Boolean); }
	function abilityName(s) { return Object.keys(REMIX_ABILITY_DESCS).filter(function (a) { return id(a) === id(s); })[0]; }
	function canLearn(n) { return !/^(Mega|Primal)/.test(raw(n).form || ""); } // Megas use their base form's moves

	// reading what was typed over a live block. true = understood (the block stays live), false = it's your own text from now on
	var READ = {
		stats: function (f, c, n, html) {
			var v = $$(".pd-sb > span", tpl(html)).map(function (x) { return x.textContent.trim(); }), sb = v.length;
			if (v.length !== 6) v = tpl(html).textContent.match(/\d+/g) || [];
			if (v.length !== 6 && !sb) return false;
			if (v.length !== 6 || v.some(function (x) { return !/^\d{1,3}$/.test(x) || +x < 1 || +x > 255; })) toast("A stat has to be a number from 1 to 255, so that one went back.");
			else ed(n).stats = v.map(Number);
			return true;
		},
		card: function (f, c, n, html) { // another name = that Pokémon's card, a number = its stat
			var t = tpl(html), nm = $(".pd-cname", t), other = raw(nm ? nm.textContent : t.textContent);
			if (other && id(other.name) !== id(n)) { c[4].auto = "card:" + other.name; return true; }
			return READ.stats(f, c, n, html);
		},
		type1: function (f, c, n, html, k) {
			var t = typeNames(tpl(html).textContent), p = mon(n), now = p.types.slice();
			if (!tpl(html).textContent.trim()) return false;
			if (!t.length) { toast("“" + tpl(html).textContent.trim() + "” isn't a type, so it went back."); return true; }
			if (k === "types" || t.length > 1) now = t.slice(0, 2); else now[k === "type2" ? 1 : 0] = t[0];
			if (now[1] === now[0]) now.length = 1;
			if (now.length > 1 && k === "type1" && !f.rows.some(function (r) { return r.c.some(function (x) { return x[4] && x[4].auto === "type2:" + n; }); })) c[4].auto = "types:" + n;
			ed(n).types = now; return true;
		},
		ability: function (f, c, n, html, k) {
			var i = +k.slice(-1) - 1, p = mon(n), was = p.abilities[i], L = linesOf(html); if (!L.length) return false;
			var nm = abilityName(L[0].replace(/\(.*/, ""));
			if (nm && nm !== was) {
				if (p.abilities.indexOf(nm) >= 0) { toast(n + " already has " + nm + "."); return true; }
				var l = p.abilities.slice(); l[Math.min(i, l.length)] = nm; ed(n).abilities = l; return true;
			}
			if (!nm || nm !== was) return false;
			// the same ability with another note: it's this family's note for it
			var t = tpl(html), plain = !t.querySelector("[style], b:not(.pd-mk), i, u:not(.pd-mk), font"); $$(".pd-mk", t).forEach(function (x) { x.replaceWith(x.textContent); });
			var h = document.createElement("div"); h.appendChild(t);
			if (plain) { L[0] = L[0].replace(/^[^(]*/, ""); h.innerHTML = "<span class='pd-ab'>" + esc(nm) + "</span>" + L.filter(Boolean).map(function (x) { return "<span class='pd-abn'>" + esc(x) + "</span>"; }).join(""); }
			var before = noteText(abilityHtml(nm, f)); f.ab = f.ab || {}; f.ab[nm] = h.innerHTML;
			if (noteText(h.innerHTML) !== before) askAll(f, nm);
			return true;
		},
		level: function (f, c, who, html, how) {
			who = who.split("|"); var old = famMoves(who, how), level = how === "level", now = [], bad = [], starred = {}, notes = [], last = "";
			if (!tpl(html).textContent.trim() && !old.list.length) { delete c[4].notes; return true; } // opened an empty list and left it
			old.list.forEach(function (o) { if (o.star) starred[o.star] = o.has; });
			var looks = {}, styled = function (o, segs) { if (segs.some(function (s) { return s[1]; })) o.segs = segs; return o; };
			(TEST ? bitsOf(html) : linesOf(html).map(function (x) { return {text: x, segs: []}; })).forEach(function (line) {
				var t = line.text;
				if (/^(?:\*\d+|[*†]+)\s*(No|Only)\b/i.test(t)) return; // the key under the list
				var m = /^(?:(\d{1,3}|ev)(?:\.\s*|\s+))?\+?\s*(.+?)\s*(\*\d+|[*†]*)\s*(?:\(([^)]*)\))?\s*(\*\d+|[*†]*)$/i.exec(t), v = m && moves[id(m[2])];
				if (!v || (level && (!m[1] || +m[1] > 100))) { // not a move: a note of yours, it stays where it is
					if (v) bad.push(v.name + " needs a level, like “15. " + v.name + "”, so it's only a note for now");
					if (!/^none$/i.test(t)) notes.push(styled({after: last, text: t}, line.segs)); return;
				}
				var mark = m[3] || m[5], set = starred[OLD_MARK[mark] || mark] || who, named = null;
				if (m[4]) { // "(Infernape)" or "(No Chimchar)"
					named = who.filter(function (n) { return m[4].split(/[\/,&]/).some(function (x) { return id(x.replace(/^\s*(no|only|not)\b/i, "")) === id(n); }); });
					if (named.length) set = /^\s*(no|not)\b/i.test(m[4]) ? who.filter(function (n) { return named.indexOf(n) < 0; }) : named;
				}
				if (m[4] && !(named && named.length)) { var tail = line.segs.filter(function (s) { return s[0].indexOf(")") >= 0; }).pop(); notes.push(styled({after: id(m[2]), tail: true, text: "(" + m[4] + ")"}, tail ? [["(" + m[4] + ")", tail[1]]] : [])); }
				var look = line.segs.filter(function (s) { var x = id(s[0]); return x.length > 1 && (id(m[2]).indexOf(x) === 0 || x.indexOf(id(m[2])) >= 0); }).sort(function (a, b) { return b[0].length - a[0].length; })[0];
				if (look && look[1]) looks[id(m[2])] = look[1];
				last = id(m[2]);
				now.push({mv: id(m[2]), at: level ? (/ev/i.test(m[1]) ? 0 : +m[1]) : how, has: set});
			});
			if (now.length || !old.list.length) { if (notes.length) c[4].notes = notes; else delete c[4].notes; if (Object.keys(looks).length) c[4].looks = looks; else delete c[4].looks; if (!now.length) { if (bad.length) toast(bad[0]); return true; } }
			if (!now.length) return false;
			var key = function (o) { return o.mv + ":" + o.at; }, was = old.list.map(function (o) { return {mv: o.m[0], at: o.m[1], has: o.has}; });
			var inNow = {}, inWas = {}; now.forEach(function (o) { inNow[key(o)] = o; }); was.forEach(function (o) { inWas[key(o)] = o; });
			var gone = was.filter(function (o) { return !inNow[key(o)]; }), fresh = now.filter(function (o) { return !inWas[key(o)]; });
			var mine = function (n, mv) { return (mon(n).learntMoves || []).filter(function (m) { return m[0] === mv && (level ? typeof m[1] === "number" : m[1] === how); }).map(function (m) { return m[1]; }); };
			var drop = function (n, mv) { mine(n, mv).forEach(function (a) { take(n, mv, a); }); };
			var all = who.filter(canLearn);
			fresh.forEach(function (o) {
				var k = -1; gone.forEach(function (g, i) { if (k < 0 && g.mv === o.mv) k = i; });
				var from = k < 0 ? null : gone.splice(k, 1)[0].at; // the same move at another level
				all.forEach(function (n) {
					var own = mine(n, o.mv);
					if (o.has.indexOf(n) < 0) { if (from != null) drop(n, o.mv); return; }
					if (from != null && own.indexOf(from) >= 0) { take(n, o.mv, from); give(n, o.mv, o.at); }
					else if (from == null || !own.length) { if (!(o.at === 0 && who.length > 1 && n === who[0])) give(n, o.mv, o.at); } // "Ev." only makes sense for what evolved
				});
			});
			gone.forEach(function (o) {
				var other = now.some(function (x) { return x.mv === o.mv; });
				all.forEach(function (n) { if (other) { if (mine(n, o.mv).indexOf(o.at) >= 0) take(n, o.mv, o.at); } else drop(n, o.mv); });
			});
			now.forEach(function (o) { // stars changed
				var w = inWas[key(o)]; if (!w) return;
				all.forEach(function (n) { var a = w.has.indexOf(n) >= 0, b = o.has.indexOf(n) >= 0; if (b && !a && !mine(n, o.mv).length) give(n, o.mv, o.at); else if (a && !b) drop(n, o.mv); });
			});
			if (bad.length) toast(bad.slice(0, 3).join(". ") + (bad.length > 3 ? "..." : ". The rest is in."));
			return true;
		},
		evo: function (f, c, n) { delete c[4].auto; c[4].evo = n; return true; } // your own words; readEvos() gets the evolution out of them
	};
	READ.type2 = READ.types = READ.type1; READ.ability1 = READ.ability2 = READ.ability3 = READ.ability; READ.tm = READ.tutor = READ.level;

	// ---- evolutions: "Can evolve into Monferno at level 14." ----
	function an(x) { return (/^[AEIOU]/.test(x) ? "an " : "a ") + x; }
	function evoText(o) {
		var lv = o.level ? "at level " + o.level : "", t = {level: lv, rain: lv + " in the rain", day: lv + " during the day", night: lv + " at night", male: lv + " if it's male", female: lv + " if it's female",
			item: "with " + an(o.arg || "?"), trade: "by trading", tradeitem: "by trading while it holds " + an(o.arg || "?"), friend: "with high friendship", friendday: "with high friendship during the day",
			friendnight: "with high friendship at night", itemmale: "with " + an(o.arg || "?") + " if it's male", itemfemale: "with " + an(o.arg || "?") + " if it's female",
			hold: lv + " while holding " + an(o.arg || "?"), holdday: lv + " while holding " + an(o.arg || "?") + " during the day", holdnight: lv + " while holding " + an(o.arg || "?") + " at night", move: (o.level > 1 ? lv + " " : "") + "when it knows " + o.arg}[o.how];
		return "Can evolve into " + o.to + (t == null ? " in a special way" : " " + t.trim()) + ".";
	}
	function longest(list, text) { var t = " " + text.toLowerCase() + " ", best = ""; list.forEach(function (x) { var i = t.indexOf(x.toLowerCase()); if (x.length > best.length && i > 0 && !/[a-z0-9]/.test(t[i - 1]) && !/[a-z0-9]/.test(t[i + x.length] || " ")) best = x; }); return best; }
	// one sentence -> {to, list: [{to, how, arg, level}]}, {keep: 1} (says nothing new), {ask: why it can't be read}, or null (not about evolving)
	var FOUR = "it asks for several moves at once. The game can't check that yet: it needs new code first, then this can send it";
	function readEvo(text, n, f, marked) {
		var forced = /^\W*evolution(?: method)?\s*:\s*/i, isF = forced.test(text); text = text.replace(forced, "").replace(/\blv(?:l)?\b\.?/ig, "level");
		if (/\bevolves?\s+from\b/i.test(text)) return null;
		if (!isF && !/\bevolves?\b/i.test(text) && !(marked && /\blevel(?:s|ed|ing)?[ -]?up\b|\bwhile\s+(?:it(?:'s| is)?\s+)?(?:hold|know)/i.test(text))) return null;
		if (/\b(?:doesn't|does not|can't|cannot|no longer|never)\s+evolves?\b/i.test(text)) return {ask: "taking an evolution away doesn't work from here"};
		var now = evosOf(n), m = /\binto\s+(?:either\s+)?(.+?)(?=\s+(?:at|from|with|when|by|if|after|in|while|during|only|once|or|and|starting)\b|[.,!?;]|$)/i.exec(text), to = m && raw(m[1].trim());
		var dot = /\binto\s+(?:either\s+)?(mr\.\s*mime|mime\s+jr\.)/i.exec(text); if (dot) { m = dot; to = raw(dot[1]); } // names with a dot in them
		if (m && !to) return {ask: "there is no Pokémon called \"" + m[1].trim() + "\""};
		to = to ? to.name : (now.filter(function (o) { return f.mons.indexOf(o.to) >= 0; })[0] || {}).to || f.mons[f.mons.indexOf(n) + 1] || (now[0] || {}).to; if (!to) return {ask: "I can't tell what it evolves into. Write \"into\" and the name"};
		if (/\bin a special way\b/i.test(text)) return {to: to, keep: 1};
		var rest = " " + text.replace(/^.*?\bevolves?\b/i, "").replace(m ? m[0] : "\u0000", " ") + " ", lv = 0;
		var eat = function (re) { var hit = re.exec(rest); if (hit) rest = rest.replace(re, " "); return hit; };
		var J = "(?:\\b(?:when|while|if|after|once|only|by|and|it's|it|is|its|you)\\s+)*";
		eat(new RegExp(J + "\\blevel(?:s|ed|ing)?[ -]?up\\b", "i"));
		var l = eat(new RegExp(J + "\\b(?:(?:at|from|starting at|reaching|reaches|on|by)\\s+)?(?:around\\s+|about\\s+|like\\s+)?level\\s*(\\d{1,3})\\b(?:\\s*(?:and up|or (?:higher|above|up)|\\+))?", "i")); if (l) lv = Math.min(100, +l[1]);
		var one = function (how, arg, level) { // no level written: the one the game has for it now stays
			var had = !lv && now.filter(function (o) { return o.to === to && o.how === how && o.arg === (arg || ""); })[0]; return {to: to, how: how, arg: arg || "", level: had ? had.level : level == null ? lv : level}; };
		var left = function (list) { // words that still ask for something: better to say so than to leave them out
			var x = /\b(?:while|when|if|unless|near|in|inside|outside|at|during|only|without|before|after|with|or|by|male|female|day|night|dusk|dawn|morning|rain|friendship|happiness|trad(?:e|ing)|party|team|hold(?:s|ing)?|know(?:s|ing)?|\d+)\b.*/i.exec(rest);
			return x ? {ask: "I don't know this part: \"" + x[0].trim() + "\""} : {to: to, list: list};
		};
		// moves
		var k = /\b(?:knows|knowing|know|taught|learns|learning|learn|learned)\b(.*)/i.exec(rest);
		if (k) {
			if (/\b(?:\d|two|three|four|multiple|several|only|all)\b[^.]*\bmoves?\b/i.test(k[1])) return {ask: FOUR};
			var found = [], txt = k[1], names = Object.keys(moves).map(function (x) { return moves[x].name; }), mv;
			while ((mv = longest(names, txt))) { found.push(mv); txt = txt.replace(new RegExp(mv.replace(/[^a-z0-9 ]/ig, "."), "i"), " "); }
			if (!found.length) return {ask: "there is no move in \"" + k[0].trim() + "\""};
			if (found.length > 1 && !/\bor\b/i.test(k[1])) return {ask: FOUR};
			if (found.length > 1) txt = txt.replace(/\bor\b|\beither\b/ig, " ");
			rest = rest.replace(new RegExp(J + k[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " " + txt + " ");
			return left(found.map(function (x) { return one("move", x, lv || 1); }));
		}
		// items
		var trade = eat(new RegExp(J + "\\b(?:traded|trading|trade|by trade)\\b", "i")), hold = eat(new RegExp(J + "\\b(?:holding|holds?|held|carrying|carries|equipped with)\\b", "i"));
		var ITEMS = Object.keys(REMIX_ITEM_DESCS).filter(function (x) { return x.length > 3 && !/^OLD |\?\?\?/.test(x); }), it = longest(ITEMS, rest), said = it;
		if (!it && (hold || /\b(?:with|using|use|given)\b/i.test(rest))) { // "the compass" = Cracked Compass, when only one item has that word
			var ph = /(?:\b(?:with|using|use|given)\b\s*)?(?:\b(?:a|an|the|its)\b\s+)?([a-z][a-z' -]*?)(?=\s+(?:at|during|when|while|if|by|and|or|in|is|it)\b|[.,!?;]|\s*$)/i.exec(rest.replace(/^\s+/, "")), w = ph && ph[1].trim().toLowerCase();
			if (w && !/friendship|happiness|affection/i.test(w)) {
				var c = ITEMS.filter(function (x) { return (" " + x.toLowerCase() + " ").indexOf(" " + w + " ") >= 0; });
				if (c.length !== 1) return {ask: c.length ? "which item is \"" + w + "\": " + c.slice(0, 5).join(", ") + "?" : "there is no item called \"" + w + "\""};
				it = c[0]; said = w;
			}
		}
		if (it) eat(new RegExp("(?:\\b(?:with|using|use|given|when|by|if|it|is|of)\\s+)*(?:\\b(?:a|an|the|its)\\s+)?" + said.replace(/[^a-z0-9 ]/ig, "."), "i"));
		var any = eat(/\b(?:at\s+)?any ?time(?: of (?:the )?day)?\b|\b(?:during |at )?(?:the )?day (?:or|and) (?:at )?night\b/i), night = !any && eat(/\b(?:and\s+)?(?:only\s+)?(?:at|during|in)?\s*(?:the\s+)?night(?:time)?\b/i), day = !any && !night && eat(/\b(?:and\s+)?(?:only\s+)?(?:during|in|at|by)?\s*(?:the\s+)?day(?:time)?\b/i);
		var fem = eat(new RegExp(J + "\\b(?:a\\s+)?female\\b", "i")), male = !fem && eat(new RegExp(J + "\\b(?:a\\s+)?male\\b", "i")), when = night ? "night" : day ? "day" : "";
		var no = function () { return {ask: "the game has no evolution with all of these at once"}; };
		if (trade) return when || fem || male || lv ? no() : left([one(it ? "tradeitem" : "trade", it)]);
		if (hold) return !it ? {ask: "I can't tell which item it has to hold"} : fem || male ? no() : left([one("hold" + when, it)]);
		if (it) return lv ? {ask: "should it hold " + an(it) + " at level " + lv + ", or do you use it on it? Write \"holding\", or leave out the level"} : when ? no() : left([one(fem ? "itemfemale" : male ? "itemmale" : "item", it, 0)]);
		if (eat(/\b(?:with|by|from|at|has|having)?\s*(?:a\s+)?(?:high|max|maximum|enough)?\s*(?:friendship|happiness|affection)\b/i)) return fem || male || lv ? no() : left([one("friend" + when)]);
		if (lv) {
			var rain = eat(/\b(?:while|when|if|in|during)?\s*(?:it's|it is|the)?\s*rain(?:ing|s)?\b/i);
			return (rain ? 1 : 0) + (when ? 1 : 0) + (fem || male ? 1 : 0) > 1 ? no() : left([one(rain ? "rain" : when || (fem ? "female" : male ? "male" : "level"))]);
		}
		return {ask: "I found no level, item, move, trade or friendship in it"};
	}
	function readEvos(f) {
		RemixSheetEditor.places(f).forEach(function (q) { // an evolution typed in any square: it belongs to the Pokémon whose name is above it
			var c = q.c, e = c[4]; if (!c[3] || (e && (e.auto || e.evo)) || !/^\W*((still |now |can |optionally |only )*evolves?\b(?! from\b)|evolution( method)?\s*:)/i.test(tpl(c[3]).textContent)) return;
			var who = ""; RemixSheetEditor.places(f).forEach(function (z) { var a = z.c[4] && z.c[4].auto; if (a && /^name:/.test(a) && z.y <= q.y) who = a.slice(5); });
			if (who) (c[4] = c[4] || {}).evo = who;
		});
		eachCell(f, function (c) {
			var n = c[4] && c[4].evo; if (!n || !raw(n)) return;
			var base = (evos[id(n)] || []).map(function (o) { return Object.assign({}, o); }), any = false, seen = {}, asks = [];
			linesOf(c[3].replace(/\bLv(l?)\.\s*/ig, "level ").replace(/\b(Mr|Jr)\.\s/g, "$1.\u00a0")).join("\n").split(/(?:[.!?]\s+|\n)/).forEach(function (s) {
				var r = readEvo(s, n, f, true); if (!r) return; any = true;
				if (r.ask) { asks.push("\"" + s.trim() + "\": " + r.ask + (/[.?!]$/.test(r.ask) ? "" : ".")); return; }
				if (r.keep) return;
				if (!seen[r.to]) { // what you wrote replaces every old way to that Pokémon
					var only = base.length === 1 && !Object.keys(seen).length, had = only ? 0 : base.findIndex(function (x) { return x.to === r.to; }); seen[r.to] = 1;
					base = base.filter(function (x) { return x.to !== r.to && !only; }); // its only evolution becomes another one (a reused slot)
					Array.prototype.splice.apply(base, [had < 0 ? base.length : Math.min(had, base.length), 0].concat(r.list));
				} else base = base.concat(r.list);
			});
			var e = doc.edits && doc.edits[id(n)];
			if (any) ed(n).evo = base; else if (e) delete e.evo;
			if (asks.length) ed(n).ask = asks; else if (e || (doc.edits && doc.edits[id(n)])) delete doc.edits[id(n)].ask;
		});
	}

	// ---- "(Underlined)" in an ability's note marks the moves it affects, in this family only ----
	var MARKS = [["b", "bold(?:ed)?"], ["u", "underlined?"], ["i", "italic(?:s|ized)?"]];
	// Abilities with a list of moves say so by themselves, unless you wrote your own text for them: the first one in a family is bold, the next underlined, then italic
	var LISTED = {"Iron Fist": 1, "Strong Jaw": 1, "Bloodbath": 1, "Sharpness": 1, "Mega Launcher": 1, "Showstopper": 1, "Amplifier": 1, "Wind Rider": 1, "Rapid Fire": "+3 priority"};
	function autoMark(a, f) {
		if (!f || !LISTED[a] || !abMoves[a] || /\b(bold|underlin|italic)/i.test(abNotes[a] || "")) return "";
		var l = []; f.mons.forEach(function (n) { ((mon(n) || {}).abilities || []).forEach(function (x) { if (LISTED[x] && abMoves[x] && l.indexOf(x) < 0) l.push(x); }); });
		var w = ["Bolded", "Underlined", "Italic"][l.indexOf(a)]; return w ? "<span class='pd-abn'>(" + w + " = " + (LISTED[a] === 1 ? "boosted" : LISTED[a]) + ")</span>" : "";
	}
	function abilityHtml(a, f) {
		var own = (f && f.ab && f.ab[a]) || (doc.abilities && doc.abilities[a]);
		var h = own || "<span class='pd-ab'>" + esc(a) + "</span>" + (abNotes[a] ? "<span class='pd-abn'>(" + esc(abNotes[a]) + ")</span>" : "");
		return own ? h : h + autoMark(a, f);
	}
	function noteText(h) { return linesOf(h).join(" ").replace(/\([^)]*\b(bold(ed)?|underlined?|italic(s|ized)?)\b[^)]*\)/gi, "").replace(/\s+/g, " ").trim(); }
	function marksOf(a, f) { var t = linesOf(abilityHtml(a, f)).join(" "); return MARKS.filter(function (m) { return new RegExp("\\b" + m[1] + "\\b", "i").test(t); }).map(function (m) { return m[0]; }); }
	function affects(a, mv, v) {
		if (abMoves[a]) return abMoves[a].indexOf(v.name) >= 0;
		if (!(v.power > 0)) return false;
		if (a === "Technician") return v.power > 1 && v.power <= 60;
		if (a === "Reckless") return /recoil/i.test(v.desc || "");
		var m = new RegExp("\\b(?:boosts?|powers? up)\\b[^.]*?\\b(" + TYPE_OR + ")(?:-type)?\\b", "i").exec(REMIX_ABILITY_DESCS[a] || "");
		return !!m && m[1].toLowerCase() === v.type.toLowerCase();
	}
	var famMarks = {}; // move -> classes, for the family being drawn
	function findMarks(f) {
		famMarks = {}; var seen = {};
		f.mons.forEach(function (n) { ((mon(n) || {}).abilities || []).forEach(function (a) {
			if (seen[a]) return; seen[a] = 1; var k = marksOf(a, f); if (!k.length) return;
			Object.keys(moves).forEach(function (mv) { if (affects(a, mv, moves[mv])) k.forEach(function (x) { var c = " pd-m-" + x; if ((famMarks[mv] || "").indexOf(c) < 0) famMarks[mv] = (famMarks[mv] || "") + c; }); });
		}); });
	}

	// ---- live blocks ----
	function sprite(name, scale) {
		var p = mon(name); if (!p) return "";
		return "<span class='pd-sprite' style=\"width:" + (p.spriteW || 40) * scale + "px;height:" + 30 * scale + "px;background-image:url('./doozdex-sidebar/calcsprites/" + id(name) + ".png')\"></span>";
	}
	// who else belongs to this one, not told yet: a black minisprite with a pixel question mark, no name, only on the closed pill (Dooz 12-27)
	var MYSTERY = {Blacephalon: "Mime Jr.", Stakataka: "Unown"};
	function mystery(f) {
		return f.mons.map(function (n) { return MYSTERY[n]; }).filter(Boolean).map(function (n) {
			return "<span class='pd-mystery' aria-hidden='true'>" + sprite(n, 1.7) + "<svg viewBox='0 0 7 10' shape-rendering='crispEdges'><path fill='#000' d='M0 0h7v6H5v1H1V5h1V4H0zM1 6h5v4H1z'/><path fill='#fff' d='M2 1h3v1H2zM1 2h1v1H1zM5 2h1v2H5zM4 4h1v1H4zM3 5h1v1H3zM3 7h1v2H3z'/></svg></span>";
		}).join("");
	}
	// art that was drawn facing left: shown mirrored, so every face looks right (Dooz 12-30). Only in the display, the pictures stay as they are
	var FLIP = " absol absolmega accelgor aerodactyl aerodactylmega aggron aggronmega altaria ampharos anorith arbok arcanine armaldo articuno avicero barboach bayleef beautifly beldum bidoof blastoisemega blitzle bounsour bruxish chansey charizard charizardmegay charjabug charmander chatot cherrimsunshine chesnaught chesnaughtmega chikorita chimecho clauncher clawitzer cloyster cobalion corsola cranidos croagunk cyndaquil decidueye deerling deino delibird dewgong diglett donphan dragalgemega dragonair dunsparce dusclops duskull eelektross eelektrossmega ekans excadrill fearow flareon fletchinder fletchling floatzel fraxure froakie frogadier furfrou furfroudandy furfroudebutante furfrouheart furfroukabuki furfroulareine furret gallade gardevoir gastly gastrodoneast genesect gible girafarig glameow gogoat goldeen golem goomy gorochu grahamer greninja grubbin gulpin gyaradosmega hakamoo heatmor helioptile herakuna herdier hippopotas honchkrow hoopa horsea houndoom houndoommega igglybuff jangmoo jolteon joltik kabuto kabutops kangaskhanmega keldeoresolute kingdra kinglermega kirlia kricketot krokorok kyuremblack lampent landorustherian lanturn latias latios leafeon ledian lickitung linoone litleo litten lombre lucario lumineon lunare luxray lycanrocdusk lycanrocmidnight magby mamoswine mandibuzz mankey mantine mareep meowstic metapod mewlong mienshao miltank mimikyu miniorblaze miniordraco miniorfrost miniorsurge miniortidal miniortwinkle miniorverdant moltres mudsdale munna murkrow musharna naganadel necrozma neurego nidorina ninetales ninjask noivern nosepass omanyte omastar oricoriopau oricoriosensu oshawott pangoro paras parasect patrat pawniard pelipper persianmega phione pidgey pidove piloswine pindle politoed ponyta popplio porygonz pyroar quagsire quilladin qwilfish raikou ralts rampardos rapidash raticate raticateplague relicanth remoraid rockruff rotom rotommow salamencemega salandit sandshrewalola sandslash sawsbuck scolipede scraggy seadra sealeo seedot seel servine sharpedo shayminsky shellos shieldon skiddo skitty skorupi skrelp sliggoo slowbro sneasel snivy snorlaxmega snover spheal spoink squirtle stantler steelixmega stufful stunky suicune sunkern surskit swablu swalot swanna taillow talonflame tauros tepig timburr tirtouga torchic tornadustherian torracat totodile toucannon toxicroak tropius trumbeak turtwig typenull tyranitar tyrantrum tyrogue tyrunt umbreon unfezant venusaurmega victreebrew vikavolt wailord wartortle weavile whirlipede wigglytuff wimpod wingull wishiwashischool wishiwashisolo wobbuffet woobat wooper wurmple xatu yanmega zapdos zoroark zygarde10 zygarde50 zygardecore ";
	function art(name) {
		var slug = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9 -]/g, "").replace(/ +/g, "-"), i = id(name);
		var urls = ["https://img.pokemondb.net/artwork/vector/large/" + slug + ".png", "https://img.pokemondb.net/artwork/vector/" + slug + ".png", "./doozdex-sidebar/calcsprites/" + i + ".png"];
		if (REMIX_ART.indexOf(i) >= 0) urls.unshift("./img/art/" + i + ".webp");
		else if (typeof REMIX_DREAM !== "undefined" && REMIX_DREAM[i]) urls.unshift("./img/art/dream/" + REMIX_DREAM[i][0] + "-" + REMIX_DREAM[i][1] + ".webp");
		return pictured(name, urls, FLIP.indexOf(" " + i + " ") >= 0);
	}
	// Doozdex art, the game's render or its idle video: the small button in the picture's corner switches the whole page, the art is always
	// the default (Dooz's list). Renders and videos lie in the Showcases folder and aren't part of the site, so the button is only on this PC.
	var SHOWCASES = "http://localhost:8792/Showcases/", KINDS = {art: ["Doozdex art", "render"], render: ["Render from the game", "video"], video: ["Video from the game", "art"]}, K_PIC = "remixPokedexPicture", clips = null;
	var ICON = {art: "<path d='M3 17l1-4L13.5 3.5l3 3L7 16z'/>", render: "<path d='M10 2l7 4v8l-7 4-7-4V6zM3 6l7 4 7-4M10 10v8'/>", video: "<path d='M6 3.5v13l10.5-6.5z'/>"};
	var pic = "art"; try { if (LOCAL && !PUB && KINDS[localStorage.getItem(K_PIC)]) pic = localStorage.getItem(K_PIC); } catch (e) {}
	// the videos call Mega Mewtwo Y just Mewtwo, there is no render of the normal one
	function shot(name) { return name === "Mewtwo-Mega-Y" ? "Mewtwo" : name === "Mewtwo" ? "Mewtwo-Base" : name; }
	function pictured(name, urls, flip) {
		var n = shot(name), v = !editing && pic === "video" && clips && clips[n] && clips[n].front, now = editing ? "art" : pic, h;
		var img = function (u, turned) { return "<img class='pd-art" + (turned ? " pd-flip" : "") + "'" + (flip ? " data-flip='1'" : "") + " src=\"" + u[0] + "\" data-fb=\"" + u.slice(1).join("|") + "\" alt='" + esc(name) + "'>"; };
		if (v && v.b.idle) {
			// as close as the whole movement allows, for both angles, like in the gallery: then the logo in the video's corner stays whole
			var near = function (b) { return Math.min(1.9, Math.max(1, .94 / Math.max(b[2] - b[0], b[3] - b[1]))); }, b = v.b.idle, back = clips[n].back, z = Math.min(near(b), back && back.b.idle ? near(back.b.idle) : 9);
			var at = [0, 1].map(function (i) { return Math.min(0, Math.max(1 - z, .5 - (b[i] + b[i + 2]) / 2 * z)) * 100; });
			h = "<span class='pd-vid'><video muted loop playsinline preload='none' aria-label='" + esc(name) + "' src=\"" + SHOWCASES + "Animations/videos/" + encodeURIComponent(n + "-front-idle") + ".mp4?" + v.s.idle + "\" style='transform:translate(" + at[0] + "%," + at[1] + "%) scale(" + z + ")'></video></span>";
		} else if (now === "art") h = img(urls, flip);
		else h = img([SHOWCASES + "All%20renders/" + encodeURIComponent(n + " - front") + ".png"].concat(urls), false);
		if (!LOCAL || PUB || editing) return h;
		return "<span class='pd-pic'>" + h + "<button type='button' class='pd-picb' aria-label='" + KINDS[pic][0] + ". Switch to: " + KINDS[KINDS[pic][1]][0] + "' title='" + KINDS[pic][0] + ". Click for: " + KINDS[KINDS[pic][1]][0] + "'><svg viewBox='0 0 20 20' aria-hidden='true'>" + ICON[pic] + "</svg></button></span>";
	}
	function loadClips() {
		return new Promise(function (ok) {
			if (clips) { ok(); return; }
			var s = document.createElement("script"); s.src = SHOWCASES + "Animations/videos/list.js?" + Date.now(); s.onload = function () { clips = window.remixVideos || {}; ok(); }; s.onerror = function () { s.remove(); ok(); }; document.head.appendChild(s);
		});
	}
	// only what is on the screen moves
	var calm = matchMedia("(prefers-reduced-motion: reduce)"), onScreen = window.IntersectionObserver ? new IntersectionObserver(function (l) { l.forEach(function (e) { if (e.isIntersecting) { if (calm.matches) e.target.preload = "auto"; else e.target.play().catch(function () {}); } else e.target.pause(); }); }, {rootMargin: "80px"}) : null;
	function watch(el) { if (onScreen) $$(".pd-vid video", el).forEach(function (v) { onScreen.observe(v); }); }
	document.addEventListener("click", function (e) {
		var b = e.target.closest && e.target.closest(".pd-picb"); if (!b) return;
		e.stopPropagation(); pic = KINDS[pic][1]; try { localStorage.setItem(K_PIC, pic); } catch (x) {}
		var td = b.closest("td"), tr = td.parentNode, fam = b.closest(".pd-fam").id, i = tr.getAttribute("data-i"), j = td.getAttribute("data-j"), y = b.getBoundingClientRect().top;
		(pic === "video" ? loadClips() : Promise.resolve()).then(function () {
			render(); // the button you clicked stays under the mouse
			var n = $("#" + CSS.escape(fam) + " tr[data-i='" + i + "'] td[data-j='" + j + "'] .pd-picb"); if (n) { scrollBy(0, n.getBoundingClientRect().top - y); n.focus({preventScroll: true}); }
		});
	}, true);
	document.addEventListener("error", function (e) {
		var im = e.target; if (!im.classList || !im.classList.contains("pd-art")) return;
		var fb = (im.getAttribute("data-fb") || "").split("|").filter(Boolean); if (!fb.length) return;
		if (/img\/art\//.test(im.src) || /calcsprites/.test(fb[0])) im.classList.remove("pd-flip"); // another picture than the one it was meant for
		else if (im.src.indexOf(SHOWCASES) === 0 && im.getAttribute("data-flip")) im.classList.add("pd-flip"); // no render: the art as always
		im.setAttribute("data-fb", fb.slice(1).join("|")); im.src = fb[0];
	}, true);
	function typeBox(t) { return "<span class='pd-type' style='background:linear-gradient(" + remixTypeTop(T[t]) + "," + T[t] + ");color:" + remixTypeText(T[t], t) + "'><img src='./doozdex-sidebar/icons/" + t + ".svg?v=2' alt=''><b>" + t + "</b></span>"; }
	// a type mentioned in a text takes that type's color ("50% Grass boost", "Steel-type"); names like Fire Fang or Water Absorb don't
	var TYPE_OR = Object.keys(T).join("|"), TYPE_WORD = new RegExp("\\b(" + TYPE_OR + ")(?=$|[^A-Za-z\\s]|\\s+(?:$|[^A-Z\\s]|[Tt]ype|(?:" + TYPE_OR + ")\\b))|\\b(" + TYPE_OR.toLowerCase() + ")(?=[- ]types?\\b)", "g");
	function typeWords(text) {
		return esc(text).replace(TYPE_WORD, function (w) { return "<span class='pd-ty' style='color:" + T[w[0].toUpperCase() + w.slice(1)] + "'>" + w + "</span>"; });
	}
	// what the item does for any Pokémon is underlined and italic, the rest is for its own holders
	function anyFirst(it, text) { var by = window.REMIX_ITEM_BY_MON && REMIX_ITEM_BY_MON[it], a = by && (by["*"] || "").replace(/\.$/, ""); return a && text.indexOf(a) === 0 ? "<span class='pd-any'>" + typeWords(a) + "</span>" + typeWords(text.slice(a.length)) : typeWords(text); }
	// "Matches user type" moves (Rapid Spin, Hyper Drill...) show as the Pokémon's own first type
	var MATCHES = /match(?:es)? (?:the )?(?:user(?:'s)?(?: primary)? type|type of the user)/i;
	function moveType(v, p) { return p && p.types && MATCHES.test(v.desc || "") ? p.types[0] : v.type; }
	function moveHtml(m, p) {
		var v = moves[m[0]]; if (!v) return esc(m[0]);
		return "<a class='pd-mv" + (famMarks[m[0]] || "") + "' data-mv=\"" + esc(m[0]) + "\" data-ty='" + moveType(v, p) + "' style='color:" + T[moveType(v, p)] + "'>" + esc(v.name) + "</a>";
	}
	var OLD_MARK = {"*": "*1", "**": "*2", "***": "*3", "†": "*4", "††": "*5", "†††": "*6"}; // typed the old way still works
	function famMoves(who, how) {
		var by = {}, out = [], kind = function (m) { return how === "level" ? typeof m[1] === "number" : m[1] === how; };
		who = who.filter(function (n) { return ((mon(n) || {}).learntMoves || []).some(kind); });
		// the last evolution's list, at its levels; a move only a pre-evolution gets joins in at that one's level. Stars = who never gets it
		var knows = {}; who.forEach(function (n) { (mon(n).learntMoves || []).forEach(function (m) { if (kind(m)) { var l = knows[m[0]] = knows[m[0]] || []; if (l.indexOf(n) < 0) l.push(n); } }); });
		who.slice().reverse().forEach(function (n) {
			(mon(n).learntMoves || []).forEach(function (m) {
				var l = knows[m[0]], k = m[0] + ":" + m[1]; if (!kind(m) || l[l.length - 1] !== n || by[k]) return;
				out.push(by[k] = {m: m, has: l});
			});
		});
		if (how === "level") out.sort(function (a, b) { return a.m[1] - b.m[1]; });
		// the stars are numbered: the most common "can't learn it" is *1, the next one *2... (Dooz 12-30)
		var count = {}; out.forEach(function (o) { o.no = who.filter(function (n) { return o.has.indexOf(n) < 0; }).join("/"); if (o.no) count[o.no] = (count[o.no] || 0) + 1; });
		var sets = Object.keys(count).sort(function (a, b) { return count[b] - count[a]; });
		out.forEach(function (o) { o.star = !o.no ? "" : "*" + (sets.indexOf(o.no) + 1); });
		return {list: out, key: sets.map(function (x, i) { // "No Chimchar/Monferno" is shorter as "Only Infernape"
			var no = x.split("/"), has = who.filter(function (n) { return no.indexOf(n) < 0; });
			return "*" + (i + 1) + " " + (has.length < no.length ? "Only " + esc(has.join("/")) : "No " + esc(x));
		})};
	}
	// order: the box was filled with every TM or tutor move, so it keeps that list's order
	function moveList(who, how, cols, order) {
		var f = famMoves(who, how); if (order) { var at = function (o) { var i = order.indexOf(o.m[0]); return i < 0 ? 1e4 : i; }; f.list = f.list.map(function (o, i) { return [at(o), i, o]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; }); }
		var p = mon(who[who.length - 1]); if (!f.list.length) return "<span class='pd-none'>None</span>";
		if (order && f.list.length > 60 && cols === 2 && how === "tm") cols = 3;
		return "<div class='pd-list' style='--n:" + Math.ceil((f.list.length + f.key.length + cols - 1) / cols) + ";columns:" + cols + "'>" + f.list.map(function (o) {
			return "<div>" + (how === "level" ? "<b class='pd-lv'>" + lv(o.m[1]) + "</b> " : "") + moveHtml(o.m, p) + o.star + "</div>";
		}).join("") + f.key.map(function (k) { return "<div class='pd-key'>" + k + "</div>"; }).join("") + "</div>";
	}
	function lv(n) { return n === 0 ? "Ev." : (n < 10 ? "0" : "") + n + "."; }
	function abil(p, i, f) {
		var a = p.abilities[i]; if (!a || p.abilities.indexOf(a) < i) return "";
		return abilityHtml(a, f).replace(new RegExp("\\b(" + MARKS.map(function (m) { return m[1]; }).join("|") + ")\\b", "gi"), function (w) { // "Underlined" is underlined
			var t = MARKS.filter(function (m) { return w.toLowerCase().indexOf(m[1].slice(0, 4)) === 0; })[0][0]; return "<" + t + " class='pd-mk'>" + w + "</" + t + ">"; });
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
		return "<div class='pd-st pd-sb'>" + p.baseStats.map(function (x) { return "<span><i style='width:" + Math.min(100, Math.max(16, Math.round(x / 1.6))) + "%;background:" + remixStatColor(x) + (x < 30 ? ";color:#fff" : "") + "'><b>" + x + "</b></i></span>"; }).join("") + "</div>";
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
		ability1: ["First ability", function (p, n, who, f) { return abil(p, 0, f); }],
		ability2: ["Second ability", function (p, n, who, f) { return abil(p, 1, f); }],
		ability3: ["Third ability", function (p, n, who, f) { return abil(p, 2, f); }],
		evo: ["Evolution", function (p, n) { return "<span class='pd-evo'>" + evosOf(n).map(evoText).map(esc).join("<br>") + "</span>"; }],
		level: ["Level-up moves", function (p, n, who) { return moveList(who, "level", 1); }],
		tm: ["TM moves", function (p, n, who, f, e) { return moveList(who, "tm", 2, e && e.order); }],
		tutor: ["Tutor moves", function (p, n, who, f, e) { return moveList(who, "tutor", e && e.order ? 2 : 1, e && e.order); }],
		card: ["Name, stats and graph together", function (p, n) { return "<div class='pd-card'><div class='pd-cname'>" + esc(n) + "</div>" + statNames(p, n) + statBars(p) + "<div class='pd-ctot'>Total " + sum(p.baseStats) + (van(p, n) ? diff(sum(p.baseStats) - sum(van(p, n))) : "") + "</div></div>"; }],
		item: ["Signature item", function (p, n) { return sigItems([n]).map(function (it) { return "<div class='pd-itemhead'>" + itemIcon(it) + "<span><small>Signature Item</small>" + esc(it) + "</span></div>"; }).join(""); }],
		itemdesc: ["Signature item's effect", function (p, n) { return sigItems([n]).map(function (it) { return "<div class='pd-itemdesc'>" + anyFirst(it, RemixView.itemText(it, REMIX_ITEM_DESCS[it] || "")) + "</div>"; }).join(""); }]
	};
	// a live block's html, the way the browser writes it back (so opening a cell without typing changes nothing)
	var drawn = new WeakMap(), norm = document.createElement("template");
	function cutAuto(a) { var i = a.indexOf(":"); return [a.slice(0, i), a.slice(i + 1)]; }
	function blockHtml(auto, f, e) {
		var k = cutAuto(auto), who = k[1].split("|"), n = who[who.length - 1], p = mon(n), b = BLOCKS[k[0]];
		norm.innerHTML = b && p ? b[1](p, n, who, f, e) : "<span class='pd-none'>" + esc(auto) + "?</span>";
		if (e && /^(level|tm|tutor)$/.test(k[0])) {
			if (e.looks) $$("a.pd-mv", norm.content).forEach(function (a) { var l = e.looks[id(a.textContent)]; if (l) wear(a, l); });
			if (e.notes && e.notes.length) putNotes(norm.content, e.notes);
		}
		return norm.innerHTML;
	}
	// your own lines in a move list: each stays under the move it was typed under
	function putNotes(root, notes) {
		var L = $(".pd-list", root), end = {};
		if (!L) { root.innerHTML = ""; L = document.createElement("div"); L.className = "pd-list"; L.setAttribute("style", "--n:0;columns:1"); root.textContent = ""; root.appendChild(L); }
		var rows = Array.prototype.slice.call(L.children), own = rows.filter(function (d) { return d.className !== "pd-key"; }), count = 0;
		notes.forEach(function (x) {
			var at = own.filter(function (d) { var a = $("a.pd-mv", d); return a && id(a.textContent) === x.after; })[0];
			if (x.tail && at) { at.appendChild(document.createTextNode(" ")); segNodes(x.segs || [[x.text, ""]]).forEach(function (s) { at.appendChild(s); }); return; }
			var d = document.createElement("div"); d.className = "pd-note"; segNodes(x.segs || [[x.text, ""]]).forEach(function (s) { d.appendChild(s); }); count++;
			var from = x.after && !at ? own[own.length - 1] : at, prev = end[x.after] || from;
			if (prev) prev.after(d); else L.insertBefore(d, L.firstChild);
			end[x.after] = d;
		});
		L.style.setProperty("--n", +L.style.getPropertyValue("--n") + Math.ceil(count / (+L.style.columns.replace(/\D/g, "") || 1)));
	}
	function eachCell(f, fn) { f.rows.forEach(function (r) { r.c.forEach(function (c) { fn(c); }); }); }
	function fillLive(f) { findMarks(f); eachCell(f, function (c) { var a = c[4] && c[4].auto; if (a) { c[3] = blockHtml(a, f, c[4]); drawn.set(c[4], c[3]); } }); }
	function unlink(c) {
		var e = c[4], m = /^ability(\d):(.+)$/.exec(e.auto || ""), p = m && mon(m[2]);
		if (p) { var t = p.types[m[1] === "2" ? 1 : 0] || p.types[0]; e.st = Object.assign({bg: T[t], color: remixTypeText(T[t], t)}, e.st); }
		delete e.auto;
	}
	// an ability's text changed on one Pokémon: use it for that ability on every Pokémon?
	function askAll(f, a) {
		var html = f.ab[a], el = $("#pd-ask"); if (el) el.remove();
		el = document.createElement("div"); el.id = "pd-ask";
		el.innerHTML = "<span>Use this for " + esc(a) + " on every Pokémon?</span><button type='button' class='mg-btn'>Every Pokémon</button><button type='button' class='mg-btn'>Only here</button>";
		document.body.appendChild(el);
		$$("button", el).forEach(function (b, i) { b.onclick = function () {
			el.remove(); if (i || !f.ab || f.ab[a] !== html) return;
			var t = tpl(html); // what gets underlined depends on the family, so that line stays here
			$$(".pd-abn", t).forEach(function (x) { if (!noteText(x.textContent)) x.remove(); });
			var h = document.createElement("div"); h.appendChild(t); doc.abilities = doc.abilities || {}; doc.abilities[a] = h.innerHTML;
			if (h.innerHTML === html) delete f.ab[a];
			changed(); doc.families.forEach(function (x) { if (open[x.id]) drawFam(x); }); toast(a + " now reads like this everywhere");
		}; });
	}
	// typed over a live block: it's your own text from now on
	function dropLive(f) { eachCell(f, function (c) { var e = c[4]; if (!(e && e.auto && drawn.has(e) && drawn.get(e) !== c[3])) return; var k = cutAuto(e.auto), read = READ[k[0]]; if (!read || !read(f, c, k[1], c[3], k[0])) unlink(c); else if (e.auto) { c[3] = blockHtml(e.auto, f, e); drawn.set(e, c[3]); } }); readEvos(f); tidyEdits(); }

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
	function template(names, blank) { // blank: the three move lists start empty, to be typed in
		var f = {id: names.map(id).join("-"), title: names.join(" - "), mons: names, cols: [], rows: []}, y = 0;
		for (var i = 0; i < WIDE; i++) f.cols.push(SQ);
		var put = function (at, x, cs, rs, cls, auto, html) { f.rows[at].c.push([cls, cs, rs, html || "", auto ? {auto: auto} : {}, x]); };
		var who = names.join("|"), seen = {}, itemOf = {}, tall = 0;
		names.slice().reverse().forEach(function (n) { itemOf[n] = sigItems([n]).filter(function (it) { return !seen[it] && (seen[it] = 1); }).length; });
		// a pre-evolution is as short as its stats; the last one has room for tips, and more for a signature item
		var high = names.map(function (n, i) { var h = names.length < 2 ? Math.max(26, 3 + Math.ceil(famMoves([n], "level").list.length * .85)) : itemOf[n] ? 24 : i < names.length - 1 ? 16 : 20; tall += h; return h; });
		for (var r = 0; r < tall; r++) f.rows.push({k: "row", h: SQ, c: []});
		names.forEach(function (n, at) {
			var two = mon(n).types.length > 1, ab = mon(n).abilities, abs = [0, 1, 2].filter(function (i) { return ab[i] && ab.indexOf(ab[i]) === i; }), H = high[at], left = H - 16;
			f.rows[y].h = f.rows[y + 1].h = 25; // room around the names
			put(y, 0, 18, 2, "pd-h pd-hname", "name:" + n);
			put(y, 18, 19, 2, "pd-h", "statname:" + n); put(y, 37, 11, 2, "pd-h", "", "Abilities");
			put(y + 2, 0, two ? 9 : 18, 2, "pd-t", "type1:" + n); if (two) put(y + 2, 9, 9, 2, "pd-t", "type2:" + n);
			put(y + 4, 0, 18, H - 4, "pd-b pd-mid", "art:" + n);
			put(y + 2, 18, 8, 12, "pd-b pd-flush pd-stn", "statnames:" + n); put(y + 2, 26, 11, 12, "pd-b pd-flush", "stats:" + n);
			abs.forEach(function (i, k) { var h = 12 / abs.length; put(y + 2 + h * k, 37, 11, h, "pd-ab-c", "ability" + (i + 1) + ":" + n); }); // two abilities share the room of three
			put(y + 14, 18, 8, 2, "pd-b pd-mid pd-tl", "total:" + n); put(y + 14, 26, 4, 2, "pd-b pd-mid pd-tl", "bst:" + n); put(y + 14, 30, 18, 2, "pd-b pd-note pd-tl", evosOf(n).length ? "evo:" + n : "");
			if (itemOf[n]) { put(y + 16, 18, 11, 4, "pd-b pd-mid", "item:" + n); put(y + 16, 29, 19, 4, "pd-b pd-note", "itemdesc:" + n); if (left > 4) put(y + 20, 18, 30, left - 4, "pd-b pd-note", ""); }
			else if (left) put(y + 16, 18, 30, left, "pd-b pd-note", "");
			y += H;
		});
		[["Level-Up Moves", "level", 48, 12], ["TM Moves", "tm", 60, 20], ["Tutor Moves", "tutor", 80, 10]].forEach(function (m) {
			put(0, m[2], m[3], 2, "pd-h", "", m[0]); put(2, m[2], m[3], y - 2, "pd-b pd-m", blank ? "" : m[1] + ":" + who);
		});
		f.rows.forEach(function (r) { r.c.sort(function (a, b) { return a[5] - b[5]; }); r.c.forEach(function (c) { c.length = 5; }); });
		RemixSheetEditor.tidy(f);
		return f;
	}

	// ---- banners of the families without a window yet ----
	// Every family of the sidebar's order (remix_dex_families.js) that isn't written yet gets a banner that opens to "Not revealed yet!", in the
	// dev view too. They are only drawn, never saved. While editing, opening one starts its window from the template (startFresh).
	// Families that open into smaller windows, one per evolution (Dooz 12-26). Named after their first Pokémon; every list inside is one window.
	// the beasts share the Eevee family in the sidebar, here they get their own pill (12-27)
	var FAMS = [].concat.apply([], (window.REMIX_DEX_FAMILIES || []).map(function (x) {
		var i = x[1][0] === "Eevee" ? x[1].indexOf("Raikou") : -1; return i < 0 ? [x] : [[x[0], x[1].slice(0, i)], ["", x[1].slice(i)]];
	}));
	var SPLIT = {
		Eevee: [["Eevee"], ["Vaporeon"], ["Jolteon"], ["Flareon"], ["Umbreon"], ["Espeon"], ["Glaceon"], ["Leafeon"], ["Sylveon"]], Raikou: [["Raikou"], ["Entei"], ["Suicune"]],
		Tyrogue: [["Tyrogue"], ["Hitmonlee"], ["Hitmonchan"], ["Hitmontop"]], Oddish: [["Oddish", "Gloom", "Vileplume"], ["Bellossom"]], Poliwag: [["Poliwag", "Poliwhirl", "Poliwrath"], ["Politoed"]],
		Slowpoke: [["Slowpoke", "Slowbro", "Slowbro-Mega"], ["Slowking"]], Ralts: [["Ralts", "Kirlia", "Gardevoir", "Gardevoir-Mega"], ["Gallade", "Gallade-Mega"]],
		Snorunt: [["Snorunt", "Glalie", "Glalie-Mega"], ["Froslass", "Froslass-Mega"]], Cosmog: [["Cosmog", "Cosmoem", "Solgaleo"], ["Lunala"], ["Necrozma"]]
	};
	// forms that get their own name on the banner; all others stand under their Pokémon
	var NAMED = {"Kyurem-Black": "Black Kyurem", "Kyurem-White": "White Kyurem", "Hoopa-Unbound": "Hoopa Unbound"}, ONLY = {Zygarde: "Zygarde"};
	function todo() {
		var have = {}, out = [];
		doc.families.forEach(function (f) { f.mons.forEach(function (n) { have[id(n)] = 1; }); });
		(FAMS || []).forEach(function (x, i) {
			var left = x[1].filter(function (n) { return raw(n) && !have[id(n)]; }); if (!left.length) return;
			var cut = SPLIT[x[1][0]];
			if (cut) { cut.concat([x[1].filter(function (n) { return !cut.some(function (c) { return c.indexOf(n) >= 0; }); })]).forEach(function (c) { var l = c.filter(function (n) { return left.indexOf(n) >= 0; }); if (l.length) out.push(stub(i, l, "")); }); return; }
			out.push(stub(i, left, x[0] && left.length === x[1].length ? x[0] : ""));
		});
		return out;
	}
	// the names on a pill; several forms of one Pokémon are named once (Regiflow, Meloetta...)
	function namesOf(list) {
		var base = function (n) { return /-(o|Alola|Mega.*)$/.test(n) || NAMED[n] ? n : n.split("-")[0]; }, out = [];
		list.forEach(function (n) {
			var many = list.filter(function (m) { return base(m) === base(n); }).length > 1;
			var s = NAMED[n] || (many ? base(n) : n).replace(/^(.+)-Alola$/, "Alolan $1").replace(/-(?!o\b)/g, " "); if (out.indexOf(s) < 0) out.push(s);
		});
		return out.join(" - ");
	}
	function stub(i, left, title) {
			// forms (Silvally-Fire, Rotom-Wash...) go under their Pokémon; Megas keep their minisprite
			var bases = left.filter(function (n) { var b = n.split("-")[0]; return n === b || NAMED[n] || left.indexOf(b) < 0; }), one = Object.keys(ONLY).filter(function (k) { return bases.length && bases.every(function (n) { return n.split("-")[0] === k; }); })[0];
			var minis = left.filter(function (n) { return bases.indexOf(n) >= 0 || /-Mega/.test(n); });
			return {id: "todo-" + id(left[0]), stub: 1, at: i, mons: left, minis: minis, title: title || ONLY[one] || namesOf(bases)};
	}
	var stubs = [], groups = [], seen = {}, isBase = function (n) { return raw(n) && !/-Mega/.test(n); };
	// ---- drop-downs inside a family ----
	// Windows with the same "in" (a short key) stand under one banner, each as a drop-down. The families in SPLIT do it by themselves; "in": "" keeps a
	// window out. doc.groups = {key: your own name for the banner}
	function famAt(f) { var i = id(f.mons[f.mons.length - 1]); for (var k = 0; k < FAMS.length; k++) if (FAMS[k][1].some(function (n) { return id(n) === i; })) return k; return -1; }
	function keyOf(f) {
		if (f.in != null) return f.in;
		var F = FAMS[f.stub ? f.at : famAt(f)]; if (!F || !SPLIT[F[1][0]]) return "";
		return !f.stub && F[1].filter(raw).every(function (n) { return f.mons.indexOf(n) >= 0; }) ? "" : id(F[1][0]);
	}
	function shown() {
		stubs = todo(); groups = [];
		var by = {}, out = [], all = doc.families.concat(stubs), at = new Map();
		all.forEach(function (f, i) { var a = f.stub ? f.at : famAt(f); at.set(f, [a < 0 ? 1e4 : a, i]); });
		var list = all.slice().sort(function (a, b) { var x = at.get(a), y = at.get(b); return x[0] - y[0] || x[1] - y[1]; });
		list.forEach(function (f) {
			var k = keyOf(f), g = k && by[k]; if (!k) { out.push(f); return; }
			if (!g) { g = by[k] = {id: "grp-" + k, key: k, stub: 1, at: at.get(f)[0], mons: [], kids: []}; groups.push(g); out.push(g); }
			g.kids.push(f);
		});
		groups.forEach(function (g) {
			// your own order; as long as some aren't written yet, the order of the family
			var F = FAMS[g.at], o = F ? F[1] : [], half = g.kids.some(function (k) { return k.stub; });
			g.half = half; g.kids.sort(function (a, b) { return half ? o.indexOf(a.mons[0]) - o.indexOf(b.mons[0]) : at.get(a)[1] - at.get(b)[1]; });
			g.kids.forEach(function (k) { k.mons.forEach(function (n) { if (g.mons.indexOf(n) < 0) g.mons.push(n); }); });
			var told = PUB ? g.mons.filter(function (n) { return !RemixView.secret(n); }) : g.mons, own = (doc.groups || {})[g.key];
			g.minis = told; g.title = own && told.length === g.mons.length ? own : F && F[0] && told.length === F[1].filter(raw).length ? F[0] : namesOf(told.filter(isBase));
		});
		return out;
	}

	// ---- drawing ----
	function famTypes(f) { var t = []; f.mons.forEach(function (n) { var p = mon(n); if (p) p.types.forEach(function (x) { if (t.indexOf(x) < 0) t.push(x); }); }); return t.length ? t : ["Normal"]; }
	function shade(hex) { return remixMixHex(hex, "#000000", 0.55); }
	function lockState(f) { return !PUB ? (f.stub ? "masked" : "") : f.stub && !f.mons.every(function (n) { return RemixView.secret(n); }) ? "masked" : f.mons.every(function (n) { return RemixView.secret(n); }) ? "secret" : f.mons.some(function (n) { return RemixView.masked(n); }) ? "masked" : ""; }
	function rim(t) { t = t.length > 1 ? t : [t[0], t[0]]; return "linear-gradient(90deg," + t.map(function (x) { return T[x]; }).join(",") + ")"; } // the border: the real colors of the types
	// a pill too narrow for one row breaks at a set spot instead of leaving one minisprite alone: the second row starts with this one (Dooz 12-30)
	var ROW_TWO = ["Pachirisu"];
	function miniRow(list) {
		var all = function (l) { return l.map(function (n) { return sprite(n, 1.7); }).join(""); }, at = -1;
		ROW_TWO.forEach(function (n) { if (list.indexOf(n) > 1) at = list.indexOf(n); });
		return at < 0 ? all(list) : "<span class='pd-half'>" + all(list.slice(0, at)) + "</span><span class='pd-half'>" + all(list.slice(at)) + "</span>";
	}
	function headHtml(f) {
		var lk = lockState(f), t = lk === "secret" ? ["Normal"] : famTypes(f), g = t.length > 1 ? t : [t[0], t[0]], mine = editing && cur === f.id, inner = !f.kids && !!parentOf(f);
		var btn = function (act, label, tip) { return "<button type='button' class='mg-btn' data-act='" + act + "' title='" + tip + "'>" + label + "</button>"; };
		var name = mine || (editing && f.kids) ? "<input class='pd-title-in' value=\"" + esc(f.title) + "\" title='The name of this window'>" : "<span class='pd-title'>" + (lk === "secret" ? "???" : esc(f.title)) + "</span>";
		return "<div class='pd-head" + (f.stub ? " pd-stub" : "") + "' data-fam='" + f.id + "' style='background:linear-gradient(90deg," + g.map(function (x) { return shade(T[x]); }).join(",") + ") padding-box," + rim(g) + " border-box;border-color:transparent'>" +
			"<span class='pd-arrow'></span><span class='pd-minis'>" + (lk === "secret" ? "" : miniRow(f.minis || f.mons) + mystery(f)) + "</span>" + name +
			"<span class='pd-tools'>" + (mine ? (inner && !parentOf(f).half ? btn("up", "▲", "Move this window up in its family") + btn("down", "▼", "Move this window down in its family") : "") + (f.mons.length > 1 ? btn("split", "☰ Split", "One drop-down for each Pokémon in this window") : "") + btn("inside", "＋ Drop-down", "Add a window for another Pokémon under this one, in the same family") +
				(inner ? btn("out", "⇱ Take out", "Make this its own window, outside the family") : "") + (fresh === f ? "<i class='pd-fresh'>Blank template. It is kept as soon as you change something.</i>" : btn("remove", "🗑", "Remove this window: the family goes back to blank")) : editing && f.kids ? btn("inside", "＋ Drop-down", "Add a window for another Pokémon in this family") : editing ? btn("pick", f.stub ? "＋ Start" : "✏️ Edit this one", f.stub ? "Start this family from the blank template" : "Edit this window") : "") + "</span></div>";
	}
	function cellStyle(c, f, i, x) {
		var h = 0, w = 0, k; for (k = 0; k < c[2]; k++) h += (f.rows[i + k] || {h: 0}).h; for (k = 0; k < c[1]; k++) w += f.cols[x + k] || 0;
		var size = "--h:" + h + "px;--w:" + w + "px;", m = /^ability(\d):(.+)$/.exec(c[4] && c[4].auto || ""), p = m && mon(m[2]); if (!p) return " style='" + size + "'";
		var t = p.types[m[1] === "2" ? 1 : 0] || p.types[0];
		return " style='" + size + "background:" + T[t] + ";color:" + remixTypeText(T[t], t) + "'";
	}
	// phones: the sheet's cells stand under each other instead of side by side (remix_pokedex.css). Every cell belongs to the title above it;
	// titles go Pokémon by Pokémon, and move lists shared by the whole family come last. --o = its place, --p = its share of the line.
	function flow(f, at) {
		var cells = [], tops = [], out = new Map();
		f.rows.forEach(function (r, i) { r.c.forEach(function (c) { var x = at.get(c), q = {c: c, i: i, x: x, w: 0, h: c[2] || 1, e: x + (c[1] || 1)}; for (var k = x; k < q.e; k++) q.w += f.cols[k] || 0; cells.push(q); if (/\bpd-hname\b/.test(c[0])) tops.push(i); }); });
		var heads = cells.filter(function (q) { return /\bpd-h\b/.test(q.c[0]); }), who = function (i) { return tops.filter(function (t) { return t <= i; }).length; };
		cells.forEach(function (q) {
			if (heads.indexOf(q) >= 0) { q.head = q; return; }
			var best = 0; heads.forEach(function (h) { var o = Math.min(q.e, h.e) - Math.max(q.x, h.x); if (h.i < q.i && o > 0 && (!q.head || h.i > q.head.i || (h.i === q.head.i && o > best))) { q.head = h; best = o; } });
			if (q.head && who(q.i + q.h - 1) > who(q.head.i)) q.head.shared = 1;
		});
		cells.forEach(function (q) {
			var h = q.head || q, note = /\bpd-note\b/.test(q.c[0]);
			q.k = [h.shared ? 99 : who(q.i), note ? 1 : 0, h.x, q === h ? -1 : q.i, q.x]; q.p = q === h || note ? 100 : Math.min(100, Math.round(q.w / h.w * 1000) / 10);
		});
		cells.sort(function (a, b) { for (var n = 0; n < 5; n++) if (a.k[n] !== b.k[n]) return a.k[n] - b.k[n]; return 0; }).forEach(function (q, n) { out.set(q.c, "--o:" + n + ";--p:" + q.p + "%;"); });
		return out;
	}
	function tableHtml(f) {
		var ed = editing && cur === f.id, L = RemixSheetEditor.colName, at = new Map();
		RemixSheetEditor.places(f).forEach(function (q) { at.set(q.c, q.x); });
		var fl = ed ? null : flow(f, at);
		return "<table class='mg pd" + (ed ? " rse-grid" : "") + "' data-w='" + (sum(f.cols) + (ed ? 46 : 0)) + "'><colgroup>" + (ed ? "<col style='width:46px'>" : "") + f.cols.map(function (w, x) { return "<col data-x='" + x + "' style='width:" + w + "px'>"; }).join("") + "</colgroup>" +
			(ed ? "<thead><tr><th class='rse-corner'></th>" + f.cols.map(function (w, x) { return "<th data-col='" + x + "'>" + L(x) + "<span class='rse-colgrip' data-col='" + x + "' title='Drag to resize the column'></span></th>"; }).join("") + "</tr></thead>" : "") + "<tbody>" +
			f.rows.map(function (r, i) {
				return "<tr data-i='" + i + "' style='height:" + r.h + "px'>" + (ed ? "<th class='rse-rn'>" + (i + 1) + "<span class='rse-rowgrip' title='Drag to resize the row'></span></th>" : "") + r.c.map(function (c, j) {
					return "<td class='" + c[0] + "'" + cellStyle(c, f, i, at.get(c)).replace("style='", "style='" + (fl ? fl.get(c) : "")) + " data-j='" + j + "'" + (c[1] > 1 ? " colspan='" + c[1] + "'" : "") + (c[2] > 1 ? " rowspan='" + c[2] + "'" : "") + ">" + (c[3] && (c[1] || 1) === 1 && (c[2] || 1) === 1 ? "<div class='mg-in pd-one'>" + c[3] + "</div>" : c[3]) + "</td>";
				}).join("") + "</tr>";
			}).join("") + "</tbody></table>";
	}
	function box(f) { return document.getElementById("fam-" + f.id); }
	var batch = null; // while the whole page is drawn: measuring waits until everything stands
	function drawFam(f) {
		var el = f && box(f); if (!el) return;
		var lk = lockState(f), edge = rim(lk === "secret" ? ["Normal"] : famTypes(f)), kids = f.kids && lk !== "secret" && open[f.id] ? f.kids : null, html = headHtml(f);
		// everything inside starts closed: a list to pick from, "Show all" opens the lot (Dooz 12-29)
		if (open[f.id]) {
			if (!lk) fillLive(f);
			html += "<div class='pd-body" + (kids ? " pd-kids" : "") + "' style='background:linear-gradient(#0c0a0e,#0c0a0e) padding-box," + edge + " border-box;border-color:transparent'>" +
				(kids ? "<button type='button' class='mg-btn pd-kidall' data-act='kids' data-for='" + f.id + "'>" + kidsLabel(f) + "</button>" + kids.map(function (k) { return "<div id='fam-" + k.id + "'></div>"; }).join("") : lk ? "<div class='pd-locked'>" + (editing ? "Still blank. Press Start to fill it in." : "Not revealed yet!") + "</div>" : "<style>" + RemixSheetEditor.css(f, "#fam-" + f.id) + "</style>" + tableHtml(f)) + "</div>";
		}
		el.className = "pd-fam" + (open[f.id] ? " pd-open" : "") + (editing && cur === f.id ? " pd-cur" : "");
		el.innerHTML = html; if (kids) { kids.forEach(drawFam); return; }
		if (!open[f.id] || lk) return; // only a banner: nothing to measure
		watch(el);
		if (batch) batch.push(function () { snug(f, el); }); else { fit(); snug(f, el); }
		if (editor && editor.on && cur === f.id) editor.mark();
	}
	function allLabel() { var b = $(".pd-all"); if (b) b.textContent = doc.families.every(function (f) { return open[f.id]; }) ? "Close all" : "Open all"; }
	function kidsLabel(g) { return g.kids.every(function (k) { return open[k.id]; }) ? "Hide all" : "Show all"; }
	function toggled(f) {
		var up = parentOf(f), all = up && box(up) && $(".pd-kidall", box(up)); if (all) all.textContent = kidsLabel(up);
		var el = box(f), body = el && $(".pd-body", el); if (!el) { allLabel(); return; } // inside a closed family
		if (!body) { if (open[f.id]) drawFam(f); } else { el.classList.toggle("pd-open", !!open[f.id]); body.style.display = open[f.id] ? "" : "none"; fit(); }
		allLabel();
	}
	// ---- a family without a window, while editing ----
	// Its template (art, names, types, stats, abilities, evolution; moves empty) stands in doc.families like any window, but bare() leaves it out
	// until something in it changes. Going to another window without a change makes it a plain banner again.
	var fresh = null, freshWas = "";
	function plain(f) { var c = copy(f); eachCell(c, function (x) { if (x[4] && x[4].auto) x[3] = ""; if (x[4] && !Object.keys(x[4]).length) x.length = 4; }); return JSON.stringify(c); }
	function dropFresh() { if (fresh) { doc.families = doc.families.filter(function (f) { return f !== fresh; }); fresh = null; } }
	function startFresh(s) {
		dropFresh();
		var rest = s.mons.filter(function (n) { return s.minis.indexOf(n) < 0; }), f = template(s.minis, true); // other forms (Silvally-Fire...) belong to the window, without rows of their own
		f.mons = s.minis.concat(rest); f.title = s.title;
		fillLive(f); RemixSheetEditor.tidy(f); freshWas = plain(f); fresh = f; doc.families.push(f); return f;
	}
	function render() {
		var list = shown();
		$("#pd-list").innerHTML = list.map(function (f) { return "<div id='fam-" + f.id + "'></div>"; }).join("");
		batch = []; list.forEach(drawFam); var later = batch; batch = null; fit(); later.forEach(function (go) { go(); });
		if (editor && editor.on && cur) editor.mark();
		var all = doc.families.every(function (f) { return open[f.id]; });
		$("#pd-top").innerHTML = "<h1 class='pd-h1'>PokéDex - Pokémon Changes</h1><div class='pd-hint'>" + (matchMedia("(hover: none)").matches || innerWidth < 768 ? "Tap an ability or a move to see what it does." : "Hover over abilities and moves to see exactly what they do. Click them to see even more detail.") + "</div><button type='button' class='mg-btn pd-all' data-act='all'>" + (all ? "Close all" : "Open all") + "</button>";
		$("#pd-add").innerHTML = "";
		if (editing) $("#pd-top").insertAdjacentHTML("beforeend", "<div class='pd-addbox'><b>Go to</b><input class='pd-find' list='pd-names' placeholder='Any Pokémon' title='Opens its family to edit'><b>Own window</b><input class='pd-own' list='pd-names' placeholder='Pokémon, separated by commas' title='A window with exactly these Pokémon, if the family below is not how you want it'><label><input type='checkbox' class='pd-each'> One drop-down per Pokémon</label><button type='button' class='mg-btn' data-act='add'>＋ Add</button><span class='pd-adderr'></span></div>" +
			"<datalist id='pd-names'>" + Object.keys(dex).map(function (i) { return "<option value=\"" + esc(dex[i].name) + "\">"; }).join("") + "</datalist>");
		tools();
	}
	function fit() {
		var w = $("#pd-list").clientWidth - 6; // less the window's own border
		$$("table.pd").forEach(function (t) { var b = t.closest(".pd-kids"), k = b ? b.clientWidth : w; k = (k > 0 ? k : w) / +t.getAttribute("data-w"); t.style.zoom = Math.max(innerWidth < 768 ? 0.55 : 0.3, t.classList.contains("rse-grid") ? Math.min(1, k) : k); t.style.setProperty("--iz", 1 / t.style.zoom); }); // always as wide as its banner (Dooz 12-28), and inside a family there is less room
	}
	// texts shrink a little to stay inside their cell (rows keep their height, so stats and moves stay lined up), and moves until the longest
	// name fits. A size you picked yourself is never touched.
	function snug(f, el) {
		var t = $("table.pd", el), z = t && +t.style.zoom || 1; if (!t || !t.offsetWidth || (!editing && innerWidth < 768)) return; // phones have their own sizes
		$$(".pd-list", t).forEach(function (l) {
			var r = 1; $$("div", l).forEach(function (d) { var g = document.createRange(); g.selectNodeContents(d); r = Math.max(r, d.scrollWidth / d.clientWidth, (g.getBoundingClientRect().width + .5) / d.getBoundingClientRect().width); });
			if (r > 1) l.style.fontSize = Math.max(11, parseFloat(getComputedStyle(l).fontSize) / r * .985) + "px";
		});
		$$("td.pd-note", t).forEach(function (td) {
			var c = (f.rows[td.parentNode.getAttribute("data-i")] || {c: []}).c[td.getAttribute("data-j")]; if (!c || !c[3] || ((c[4] || {}).st || {}).fs) return;
			var h = parseFloat(td.style.getPropertyValue("--h")), g = document.createRange(), pt = 15; g.selectNodeContents(td);
			while (pt > 9 && g.getBoundingClientRect().height / z > h - 9) td.style.fontSize = (pt -= .5) + "pt";
		});
		// names and abilities are 30pt; a long one gets smaller until it fits its cell
		$$("td.pd-hname, td.pd-ab-c", t).forEach(function (td) {
			var c = (f.rows[td.parentNode.getAttribute("data-i")] || {c: []}).c[td.getAttribute("data-j")]; td.style.removeProperty("--pt"); if (!c || ((c[4] || {}).st || {}).fs) return;
			var h = parseFloat(td.style.getPropertyValue("--h")), w = parseFloat(td.style.getPropertyValue("--w")), g = document.createRange(), pt = 30; g.selectNodeContents(td);
			var big = function () { var b = g.getBoundingClientRect(); return b.height / z > h - 2 || b.width / z > w - (td.classList.contains("pd-ab-c") ? 16 : 8); };
			while (pt > 14 && big()) td.style.setProperty("--pt", (pt -= .5) + "pt");
		});
	}
	if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (doc) doc.families.forEach(function (f) { if (open[f.id] && box(f) && !(editor && editor.on)) snug(f, box(f)); }); });
	function parentOf(f) { return groups.filter(function (g) { return g.kids.indexOf(f) >= 0; })[0]; }
	function famById(i) { return doc.families.concat(stubs, groups).filter(function (f) { return f.id === i; })[0]; }
	function curFam() { return famById(cur) || doc.families[0]; }

	// ---- links ----
	function famOf(name) { var i = id(name); return doc.families.concat(stubs).filter(function (f) { return f.mons.some(function (n) { return id(n) === i; }); })[0]; }
	function jump(name, now) { // now: a link straight to a Pokémon lands there at once, without the long scroll
		var f = doc && famOf(name); if (!f) return false;
		var up = parentOf(f); if (up && !open[up.id]) { open[up.id] = 1; toggled(up); }
		if (!open[f.id]) { open[f.id] = 1; toggled(f); }
		var el = box(f), n = f.mons.map(id).indexOf(id(name)), at = $$("td.pd-hname", el)[n], glow = at || $(".pd-head", el);
		land((n > 0 && at) || el, now);
		glow.classList.remove("pd-flash"); void glow.offsetWidth; glow.classList.add("pd-flash");
		return true;
	}
	// banners that were never on the screen only have a guessed height, so one scroll to a far one ends too early. Far away: there at once, and
	// again until it stands still. Close by: the smooth scroll, put right at its end. Your own scrolling stops it
	function land(el, now) {
		var mine = ++land.n, tries = 0, off = function () { land.n++; }, near = !now && Math.abs(el.getBoundingClientRect().top) < innerHeight * 1.5;
		["wheel", "touchstart", "mousedown", "keydown"].forEach(function (k) { window.addEventListener(k, off, {passive: true, once: true}); });
		var again = function () {
			if (mine !== land.n || !el.isConnected) return;
			var y = scrollY; el.scrollIntoView({behavior: "auto", block: "start"}); if (++tries < 12 && (tries < 3 || Math.abs(scrollY - y) > 1)) setTimeout(again, 30);
		};
		if (!near) { again(); return; }
		el.scrollIntoView({behavior: "smooth", block: "start"});
		if ("onscrollend" in window) window.addEventListener("scrollend", again, {once: true}); else setTimeout(again, 900);
	}
	land.n = 0;
	window.remixDexJump = function (name) { if (!jump(name)) return false; try { history.replaceState(null, "", "#mon=" + encodeURIComponent(name)); } catch (e) {} return true; };
	function fromHash() { var m = /^#mon=(.+)$/.exec(location.hash); if (m) setTimeout(function () { jump(decodeURIComponent(m[1]), true); }, 60); }
	window.addEventListener("hashchange", fromHash);

	// ---- editing (localhost only) ----
	// the saved form: live blocks keep only which block they are
	function bare() { var d = copy(fresh ? Object.assign({}, doc, {families: doc.families.filter(function (f) { return f !== fresh; })}) : doc); d.families.forEach(function (f) { eachCell(f, function (c) { if (c[4] && c[4].auto) c[3] = ""; if (c[4] && !Object.keys(c[4]).length) c.length = 4; }); }); return d; }
	var undo = [], redo = [], draftT = 0, base = "", get;
	function keepDraft() { try { localStorage.setItem(K_DRAFT, JSON.stringify(bare())); } catch (e) {} }
	function changed() {
		var f = famById(cur); if (f) { dropLive(f); prettyFam(f); RemixSheetEditor.tidy(f); }
		var now = JSON.stringify(bare());
		if (fresh && (plain(fresh) !== freshWas || (undo.length && undo[undo.length - 1] !== now))) { fresh = null; now = JSON.stringify(bare()); shown(); if (f) { var note = $(".pd-fresh", box(f) || document); if (note) note.remove(); } } // it has something of yours now
		else if (fresh) return;
		if (undo[undo.length - 1] !== now) { undo.push(now); if (undo.length > 150) undo.shift(); redo = []; }
		dirty = true; tools();
		clearTimeout(draftT); draftT = setTimeout(keepDraft, 500);
	}
	window.addEventListener("beforeunload", function () { if (dirty && doc) keepDraft(); });
	function step(from, to) {
		if (from === undo ? undo.length < 2 : !redo.length) return;
		var x = from.pop(); if (from === undo) { to.push(x); x = undo[undo.length - 1]; } else undo.push(x);
		var was = famById(cur), who = was && was.mons[0];
		fresh = null; doc = JSON.parse(x); dirty = true; keepDraft();
		if (who && !famById(cur)) { shown(); var s = famOf(who); if (s && s.stub) { s = startFresh(s); cur = s.id; open[cur] = 1; } } // undone back to blank
		if (cur && !famById(cur) && doc.families[0]) { cur = doc.families[0].id; open[cur] = 1; }
		render();
	}
	function post(url, text, why) { if (TEST) return Promise.reject("test"); return fetch(url, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({path: FILE, content: text, why: why})}).then(function (r) { if (!r.ok) throw new Error(r.status); }); }
	function backup(why) { return post("/__backup", JSON.stringify(bare()), why).catch(function () {}); }
	if (LOCAL) setInterval(function () { if (dirty) backup("auto"); }, 180000);
	function toast(msg) {
		var t = $("#mg-toast") || document.body.appendChild(Object.assign(document.createElement("div"), {id: "mg-toast"}));
		t.textContent = msg; t.style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(function () { t.style.display = "none"; }, 4000);
	}
	function unread() { return Object.keys(doc && doc.edits || {}).filter(function (i) { return doc.edits[i].ask; }); }
	function askPanel() {
		panel("<h2>Evolutions I can't read yet</h2><p>These stay on the page, but they don't go into the game until the words are clear.</p><div class='pd-glist'>" + unread().map(function (i) {
			return "<div class='pd-gmon'><b>" + esc(doc.edits[i].name) + "</b><ul>" + doc.edits[i].ask.map(function (l) { return "<li class='pd-gskip'>" + esc(l) + "</li>"; }).join("") + "</ul></div>"; }).join("") +
			"</div><p>Wordings that work, in any square under the Pokémon's name:</p><ul><li>Evolves at level 35</li><li>Evolution: level up while holding the Cracked Compass at level 40</li><li>Evolves into Politoed with a Water Stone</li><li>Evolves when it knows Ancient Power</li><li>Evolves with high friendship at night</li></ul><div class='pd-gbar'>" + GBTN("close", "Close") + "</div>");
	}
	function tools() {
		var el = $(".mg-edit-tools"); if (!LOCAL || PUB) { el.innerHTML = ""; return; }
		el.innerHTML = "<span class='mg-mode'><button type='button' class='mg-btn mg-mode-b" + (editing ? "" : " on") + "' data-act='preview'>👁 Preview</button><button type='button' class='mg-btn mg-mode-b" + (editing ? " on" : "") + "' data-act='edit'>✏️ Edit</button></span>" +
				(TEST ? "<span class='pd-test'>Test sheet: nothing here is saved to your real sheets</span>" + (dirty ? "<button type='button' class='mg-btn' data-act='discard'>Start over</button>" : "") : "") +
				(TEST ? "" : (editing || editCount() ? "<button type='button' class='mg-btn' data-act='send' title='Write your stat, type, ability, move and evolution edits into the game files'>🎮 Send to game" + (editCount() ? " (" + editCount() + ")" : "") + "</button>" : "") +
				(unread().length ? "<button type='button' class='mg-btn pd-unread' data-act='unread' title='" + unread().map(function (i) { return esc(doc.edits[i].name + ": " + doc.edits[i].ask.join(" ")).replace(/'/g, "&#39;"); }).join("&#10;") + "'>Evolution not clear (" + unread().length + ")</button>" : "") +
				(editing ? "<button type='button' class='mg-btn' data-act='get' title='Read everything from the game files into the site'>⬇ Get from game</button>" : "") +
				(dirty ? "<button type='button' class='mg-btn mg-save' data-act='save'>💾 Save •</button><button type='button' class='mg-btn' data-act='discard'>Discard edits</button>" : ""));
	}
	// windows saved by an older version of this page (a tab left open, an old draft) get the newer layout; everything typed stays
	var VERSION = 2;
	function upgrade() {
		if (doc.v >= VERSION) return false;
		doc.families.forEach(function (f) {
			if (!f.rows) return;
			f.rows.forEach(function (r) {
				var nm = r.c.filter(function (c) { return c[4] && /^statnames:/.test(c[4].auto); })[0];
				if (r.c.some(function (c) { return c[0] === "pd-h pd-hs"; })) { // "(Difference From Vanilla Stats)"
					var gone = r.c.filter(function (c) { return c[0] === "pd-h pd-hs"; })[0]; r.c = r.c.filter(function (c) { return c !== gone; });
					r.c.forEach(function (c) { if (c[4] && /^statname:/.test(c[4].auto)) c[1] += gone[1]; });
				}
				r.c.forEach(function (c) {
					if (c[4] && c[4].auto) return;
					if (nm && /pd-sb/.test(c[3])) { var n = cutAuto(nm[4].auto)[1]; READ.stats(f, c, n, c[3]); c[3] = ""; c[4] = Object.assign(c[4] || {}, {auto: "stats:" + n}); }
					else f.mons.forEach(function (n) { if (c[3] && evosOf(n).length && c[3] === evosOf(n).map(evoText).join("<br>")) { c[3] = ""; c[4] = Object.assign(c[4] || {}, {auto: "evo:" + n}); } });
				});
			});
			f.mons.forEach(function (n) { // two abilities share the room of three
				var at = RemixSheetEditor.places(f).filter(function (q) { return q.c[4] && /^ability\d:/.test(q.c[4].auto) && cutAuto(q.c[4].auto)[1] === n; });
				if (!mon(n) || mon(n).abilities.length !== 2 || at.length !== 3 || at.some(function (q) { return q.c[2] !== 4 || Object.keys(q.c[4]).length > 1; })) return;
				f.rows.forEach(function (r) { r.c = r.c.filter(function (c) { return c !== at[1].c && c !== at[2].c; }); });
				at[0].c[2] = at[1].c[2] = 6;
				var y = at[0].y + 6, i = RemixSheetEditor.places(f).filter(function (q) { return q.y === y && q.x < at[0].x; }).length;
				f.rows[y].c.splice(i, 0, at[1].c);
			});
			readEvos(f);
		});
		doc.v = VERSION; return true;
	}

	// ---- the game files (localhost only; tools/send_to_game.py does the work) ----
	function game(act, more) { if (TEST) return Promise.reject("cancel"); return fetch("/__game", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(Object.assign({act: act}, more))}).then(function (r) { return r.json(); }); }
	function saveDoc() {
		if (editor && editor.on) editor.cells(); // finishes the cell being typed in
		var text = JSON.stringify(bare()); backup("save");
		return get("./" + FILE).then(function (now) { // another tab (or Claude) saved since this one was opened?
			if (JSON.stringify(now) !== base && !confirm("These windows were saved from somewhere else after you opened this tab. Saving now replaces that newer save with what you see here.\n\nSave anyway? (Cancel keeps your edits in this tab.)")) return Promise.reject("cancel");
			return post("/__save", text);
		}).then(function () { base = text; dirty = false; clearTimeout(draftT); localStorage.removeItem(K_DRAFT); tools(); });
	}
	function panel(html) {
		var el = $("#pd-game"); if (el) el.remove(); if (!html) return null;
		el = document.createElement("div"); el.id = "pd-game"; el.innerHTML = "<div class='pd-gbox'>" + html + "</div>"; document.body.appendChild(el);
		el.addEventListener("click", function (e) { if (e.target.closest("[data-g=close]")) panel(""); });
		return el;
	}
	var GBTN = function (g, label, cls) { return "<button type='button' class='mg-btn " + (cls || "") + "' data-g='" + g + "'>" + label + "</button>"; };
	function offline(e) { if (e === "cancel") return; panel("<h2>The local server is too old or not running</h2><p>Open the site with “Open DoozDex Editor.bat” and try again. Your edits are safe.</p><div class='pd-gbar'>" + GBTN("close", "Close") + "</div>"); }
	function sendPanel() {
		(dirty ? saveDoc() : Promise.resolve()).then(function () { return game("preview"); }).then(function (r) {
			if (r.error) { panel("<h2>Can't send yet</h2><p>" + esc(r.error) + "</p><div class='pd-gbar'>" + GBTN("close", "Close") + "</div>"); return; }
			var el = panel("<h2>Send to the game</h2>" + (r.mons.length ? "<p>This is what changes in the game files. Untick anything you want to leave for later.</p>" : "<p>Nothing to send: the game already has everything on this page.</p>") +
				(r.stop ? "<p class='pd-gstop'>" + esc(r.stop) + "</p>" : "") +
				"<div class='pd-glist'>" + r.mons.map(function (m) {
					return "<div class='pd-gmon'><label><input type='checkbox' data-mon='" + m.id + "'" + (m.lines.length ? " checked" : " disabled") + "> <b>" + esc(m.name) + "</b></label>" + GBTN("drop:" + m.id, "Undo these") +
						"<ul>" + m.lines.map(function (l) { return "<li>" + typeWords(l) + "</li>"; }).join("") + m.skipped.map(function (l) { return "<li class='pd-gskip'>" + esc(l) + "</li>"; }).join("") + "</ul></div>";
				}).join("") + "</div><div class='pd-gbar'>" + (r.mons.some(function (m) { return m.lines.length; }) && !r.stop ? GBTN("send", "🎮 Send to the game", "pd-gmain") : r.stop ? GBTN("again", "Check again") : "") + GBTN("close", "Close") + "</div>");
			el.addEventListener("click", function (e) {
				var b = e.target.closest("[data-g]"), g = b && b.getAttribute("data-g"); if (!g) return;
				if (g === "again") sendPanel();
				else if (g.indexOf("drop:") === 0) { delete (doc.edits || {})[g.slice(5)]; eachMonEvo(g.slice(5)); changed(); render(); sendPanel(); }
				else if (g === "send") { var only = $$("[data-mon]:checked", el).map(function (x) { return x.getAttribute("data-mon"); }); if (only.length) run("send", {only: only}); }
			});
		}).catch(offline);
	}
	// undoing a Pokémon's edits: an evolution you worded yourself goes back to the live text
	function eachMonEvo(i) { doc.families.forEach(function (f) { eachCell(f, function (c) { if (c[4] && c[4].evo && id(c[4].evo) === i) { c[4].auto = "evo:" + c[4].evo; delete c[4].evo; c[3] = ""; } }); }); }
	function getPanel() {
		var el = panel("<h2>Get everything from the game</h2><p>Reads stats, types, abilities, learnsets, moves, trainers and icons from the game files into the site. It takes a few minutes and changes nothing in the game.</p><p>Edits you haven't sent yet stay on this page.</p><div class='pd-gbar'>" + GBTN("get", "⬇ Get from the game", "pd-gmain") + GBTN("close", "Close") + "</div>");
		el.addEventListener("click", function (e) { if (e.target.closest("[data-g=get]")) (dirty ? saveDoc() : Promise.resolve()).then(function () { run("get"); }).catch(offline); });
	}
	function run(act, more) {
		game(act, more).then(function (r) {
			if (r.error) { panel("<h2>Nothing was changed</h2><p>" + esc(r.error) + "</p><div class='pd-gbar'>" + GBTN("close", "Close") + "</div>"); return; }
			panel("<h2>" + (act === "send" ? "Sending to the game" : "Getting from the game") + "...</h2><p class='pd-gstep'>Starting</p>");
			(function poll() {
				setTimeout(function () { game("job").then(function (j) {
					var s = $("#pd-game .pd-gstep"); if (s) s.textContent = j.step || "";
					if (!j.done) return poll();
					panel("<h2>" + (j.ok ? "Done" : "Something went wrong") + "</h2><p>" + esc(j.message) + "</p><div class='pd-gbar'>" + GBTN("reload", j.ok ? "Show it" : "Reload the page", "pd-gmain") + "</div>").addEventListener("click", function (e) { if (e.target.closest("[data-g=reload]")) location.reload(); });
				}, poll); }, 1200);
			})();
		}).catch(offline);
	}
	// ---- a move name while typing in a move box: Enter or Tab fills in the marked one, Esc leaves your text alone ----
	var hint = null, hintCell = null;
	function hideHint() { if (hint) { hint.el.remove(); hint = null; } }
	function moveBox(c) { return !!c && (/^(level|tm|tutor):/.test((c[4] && c[4].auto) || "") || /\bpd-m\b/.test(c[0])); }
	function showHint() {
		hideHint(); var s = getSelection(), n = s.focusNode; if (!hintCell || !s.isCollapsed || !n || n.nodeType !== 3) return;
		var before = n.data.slice(0, s.focusOffset), after = n.data.slice(s.focusOffset), q = /^(?:.*[\/,&])?\s*(?:(?:\d{1,3}|ev)(?:\.\s*|\s+))?\+?\s*([a-z][a-z0-9 \u2019'.-]*)$/i.exec(before);
		if (!q || /^[a-z0-9]/i.test(after) || id(q[1]).length < 2) return;
		var own = !moveBox(hintCell); if (own && (q[1].length < 3 || q[0] !== q[1])) return; // your own text: only a line that starts like a move, and you pick it yourself
		var want = id(q[1]), list = Object.keys(moves).filter(function (k) { return moves[k].name && k.indexOf(want) >= 0; });
		var rank = function (k) { return k === want ? 0 : k.indexOf(want) === 0 ? 1 : 2; };
		list = list.filter(function (k) { return rank(k) < 2 || moves[k].name.split(/[ -]/).some(function (w) { return id(w).indexOf(want) === 0; }); });
		list.sort(function (a, b) { return rank(a) - rank(b) || (moves[a].name < moves[b].name ? -1 : 1); });
		if (own) list = list.filter(function (k) { return rank(k) < 2; });
		if (own && TEST) list = Object.keys(dex).filter(function (k) { return k.indexOf(want) === 0; }).sort(function (a, b) { return a.length - b.length || (a < b ? -1 : 1); }).slice(0, 4).map(function (k) { return "@" + k; }).concat(list.slice(0, 4));
		if (!list.length || (list.length === 1 && list[0] === want)) return;
		list = list.slice(0, 7);
		var r = document.createRange(); r.setStart(n, s.focusOffset - q[1].length); r.setEnd(n, s.focusOffset); var b = r.getBoundingClientRect();
		var el = document.createElement("div"); el.id = "pd-hint";
		el.innerHTML = list.map(function (k, i) { var m = k[0] === "@" ? {name: dex[k.slice(1)].name, type: "name, stats and graph"} : moves[k]; return "<div data-n='" + i + "'><i style='background:" + (T[m.type] || "#888") + "'></i>" + esc(m.name) + "<small>" + esc(m.type || "") + "</small></div>"; }).join("") + "<p>" + (own ? "Arrow down or a click picks one" : "Enter or Tab fills it in, Esc keeps your text") + "</p>";
		document.body.appendChild(el);
		el.style.left = Math.max(6, Math.min(b.left, innerWidth - el.offsetWidth - 6)) + "px";
		el.style.top = (b.bottom + el.offsetHeight + 8 > innerHeight ? b.top - el.offsetHeight - 4 : b.bottom + 4) + "px";
		hint = {el: el, list: list, at: !own && rank(list[0]) === 1 ? 0 : -1, node: n, from: s.focusOffset - q[1].length, to: s.focusOffset}; markHint();
		el.addEventListener("mousedown", function (e) { e.preventDefault(); e.stopPropagation(); var d = e.target.closest("[data-n]"); if (d) { hint.at = +d.getAttribute("data-n"); fillHint(); } });
	}
	function markHint() { $$("[data-n]", hint.el).forEach(function (d, i) { d.className = i === hint.at ? "on" : ""; }); }
	function fillHint() {
		if (hint.list[hint.at][0] === "@") {
			var who = dex[hint.list[hint.at].slice(1)].name; hideHint(); var c = editor.cells()[0]; if (!c) return;
			c[4] = Object.assign(c[4] || {}, {auto: "card:" + who}); c[3] = blockHtml(c[4].auto, curFam(), c[4]); drawn.set(c[4], c[3]); editor.wrote(); drawFam(curFam()); return;
		}
		var h = hint, r = document.createRange(), s = getSelection(); r.setStart(h.node, h.from); r.setEnd(h.node, h.to); s.removeAllRanges(); s.addRange(r);
		document.execCommand("insertText", false, moves[h.list[h.at]].name); hideHint();
	}
	function liveGraph(e) {
		var sb = e.target.closest && e.target.closest("td"); sb = sb && $(".pd-sb", sb); if (!sb) return; var all = [];
		$$(":scope > span", sb).forEach(function (s) { var x = parseInt(s.textContent, 10), i = $("i", s); all.push(x || 0); if (!i || !(x > 0)) return; x = Math.min(255, x); i.style.width = Math.min(100, Math.max(16, Math.round(x / 1.6))) + "%"; i.style.background = remixStatColor(x); i.style.color = x < 30 ? "#fff" : ""; });
		var card = sb.closest(".pd-card"), nm = card && raw($(".pd-cname", card).textContent), v = nm && van(nm, nm.name); if (!nm || all.length !== 6) return;
		$(".pd-ctot", card).innerHTML = "Total " + sum(all) + (v ? diff(sum(all) - sum(v)) : "");
		if (v) $$(".pd-st:not(.pd-sb) .pd-diff", card).forEach(function (d, i) { d.outerHTML = diff(all[i] - v[i]).trim(); });
	}
	document.addEventListener("input", function (e) { if (TEST && editing) liveGraph(e); if (hintCell) showHint(); });
	function hintKey(e) {
		if (!hint) return false;
		if (e.key === "ArrowDown" || e.key === "ArrowUp") { var k = hint.list.length; hint.at = e.key === "ArrowDown" ? (hint.at + 1) % k : (hint.at <= 0 ? k : hint.at) - 1; markHint(); }
		else if ((e.key === "Enter" && !e.shiftKey && !e.altKey || e.key === "Tab" && !e.shiftKey) && hint.at >= 0) fillHint();
		else if (e.key === "Escape") hideHint();
		else { if (/^(Enter|Tab|Arrow|Home|End)/.test(e.key)) hideHint(); return false; }
		e.preventDefault(); return true;
	}
	// every TM (or tutor move) into the family's box, your picks from the TM and tutor page first. You delete what they don't get
	function fillAll(how) {
		var f = curFam(), cells = editor.cells(), word = how === "tm" ? "TM" : "tutor move", all = [];
		eachCell(f, function (c) { all.push(c); });
		var live = function (c) { return c[4] && c[4].auto && cutAuto(c[4].auto)[0] === how; }, box = cells.filter(live)[0] || (cells[0] && !cells[0][3] && !(cells[0][4] && cells[0][4].auto) ? cells[0] : null) || all.filter(live)[0];
		if (!box) { editor.note("Click an empty box first, the " + word + "s go in there."); return; }
		get("/__tm_tutors").then(function (r) {
			var A = r.answers || {}, D = r.data, names = [], pick = function (mine, today) { today.forEach(function (m, i) { names.push((mine || [])[i] || m); }); };
			if (how === "tm") pick(A.tm, D.story.map(function (s) { return s[0]; })); else D.tutors.forEach(function (t) { pick(A[t[0]], t[1]); });
			var ids = names.map(id).filter(function (m, i, l) { return moves[m] && l.indexOf(m) === i; });
			if (!live(box)) box[4] = Object.assign(box[4] || {}, {auto: how + ":" + f.mons.join("|")});
			cutAuto(box[4].auto)[1].split("|").filter(canLearn).forEach(function (n) { var has = {}; (mon(n).learntMoves || []).forEach(function (m) { if (m[1] === how) has[m[0]] = 1; }); ids.forEach(function (m) { if (!has[m]) give(n, m, how); }); });
			box[4].order = ids; box[3] = blockHtml(box[4].auto, f, box[4]); drawn.set(box[4], box[3]);
			editor.wrote(); drawFam(f); toast(ids.length + " " + word + "s are in. Delete the ones they don't get.");
		}).catch(function () { toast("The TM and tutor list couldn't be loaded. It needs the local server."); });
	}
	function startEditor() {
		if (!editor) editor = RemixSheetEditor.create({
			data: curFam, scope: ".pd-cur", grid: true, changed: changed,
			begin: function (td, c) { hintCell = moveBox(c) || !(c && c[4] && c[4].auto) ? c : null; if (moveBox(c)) $$(".pd-none", td).forEach(function (x) { x.remove(); }); },
			end: function () { hintCell = null; hideHint(); }, key: hintKey,
			rerender: function () { drawFam(curFam()); },
			undo: function () { step(undo, redo); }, redo: function () { step(redo, undo); },
			info: function (c) { var a = c && c[4] && c[4].auto; var k = a && cutAuto(a); return a ? " · 🔗 " + BLOCKS[k[0]][0] + " (" + k[1].replace(/\|/g, " + ") + ")" : ""; },
			tools: function (btn, pop) {
				return (TEST ? pop("every", "☰ Every TM", "List every TM or tutor move, then delete what they don't get", btn("every", "List every TM", "Uses your picks from the TM and tutor page as soon as there are some", "tm") + btn("every", "List every tutor move", "All four tutors together", "tutor"), true) : "") + pop("blk", "🧩 Blocks", "Put a live block in the selected cell: it fills itself in and follows the game", "<div class='rse-poprow'>Pokémon <select class='pd-blkmon'></select></div>" +
					Object.keys(BLOCKS).map(function (k) { return btn("block", BLOCKS[k][0], "", k); }).join("") + btn("unlink", "✂ Turn into normal text", "The cell keeps what it shows, but stops following the game"), true) +
					btn("swap", "⇄ Swap", "Swap what two selected cells hold, colors included (the first and last ones selected)") +
					pop("tcol", "🎨 Type color", "Give the selected cells a type's color", "<div class='rse-rts'>" + Object.keys(T).map(function (t) { return "<i class='rse-rt pd-tc' data-a='tcol' data-v='" + t + "' style='background:" + T[t] + ";color:" + remixTypeText(T[t], t) + "'>" + t + "</i>"; }).join("") + "</div>" + btn("tcol", "Back to automatic", "", ""), true);
			},
			onTool: function (a, v) {
				if (a === "every") { fillAll(v); return true; }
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
	function setCur(f) { if (editor) editor.stop(); if (f && f.stub && !f.kids) f = startFresh(f); else if (f !== fresh) dropFresh(); cur = f ? f.id : ""; if (f) { open[f.id] = 1; if (keyOf(f)) open["grp-" + keyOf(f)] = 1; } render(); if (f && editing) startEditor(); }
	// closes the window being edited; what was typed in it stays. Its banner keeps its place on the screen
	function closeCur() {
		var f = famById(cur), up = f && parentOf(f), who = f && f.mons[0], el = f && box(f), y = el && $(".pd-head", el).getBoundingClientRect().top; if (!f) return;
		hideHint(); if (editor) editor.stop();
		if (f === fresh) dropFresh();
		delete open[f.id]; cur = ""; render();
		el = (f = famOf(who)) && box(f) || up && box(up); if (el) scrollBy(0, $(".pd-head", el).getBoundingClientRect().top - Math.max(y, 0));
	}
	function setEdit(on) {
		if (on === editing) return;
		if (!on && editor) editor.stop(); // finishes the cell being typed in
		if (!on) dropFresh();
		editing = on; document.body.classList.toggle("mg-editing", on);
		if (on && !undo.length) undo.push(JSON.stringify(bare()));
		if (on) setCur(doc.families.filter(function (x) { return open[x.id]; })[0] || doc.families[0]); else render();
	}
	// one window per Pokémon; Megas stay with their Pokémon
	function apart(names) { var out = []; names.forEach(function (n) { var b = n.replace(/-Mega.*$/, ""), o = b !== n && out.filter(function (l) { return l[0] === b; })[0]; if (o) o.push(n); else out.push([n]); }); return out; }
	function newKey(names) { var k = id(names[0]), i = 2, used = function (x) { return doc.families.some(function (f) { return keyOf(f) === x; }); }; if (!used(k)) return k; while (used(k + i)) i++; return k + i; }
	function find(el) {
		var f = mon(el.value) && famOf(mon(el.value).name), err = $(".pd-adderr", el.closest(".pd-addbox")); if (!f) { err.textContent = el.value.trim() ? "No Pokémon called “" + el.value.trim() + "”" : ""; return; }
		if (f.id !== cur) setCur(f); goTo(curFam());
	}
	function goTo(f) { var el = box(f); if (el) el.scrollIntoView({behavior: "smooth", block: "start"}); }
	// a window becomes one drop-down per Pokémon
	function splitFam(f) {
		var k = keyOf(f) || newKey(f.mons), at = doc.families.indexOf(f), l = apart(f.mons).map(function (m) { return Object.assign(template(m), {in: k}); });
		if (!keyOf(f) && f.title !== f.mons.join(" - ")) (doc.groups = doc.groups || {})[k] = f.title;
		if (editor) editor.stop(); [].splice.apply(doc.families, [at, 1].concat(l)); cur = ""; changed(); setCur(l[0]); toast("Every Pokémon has its own drop-down now. Ctrl+Z brings the old window back.");
	}
	// the little box under a banner: whose drop-down to add
	function askInside(f) {
		var old = $(".pd-inbox"); if (old) { var same = old.getAttribute("data-for") === f.id; old.remove(); if (same) return; }
		$(".pd-head", box(f)).insertAdjacentHTML("afterend", "<div class='pd-addbox pd-inbox' data-for='" + f.id + "'><b>New drop-down for</b><input list='pd-names' placeholder='Pokémon (several in one window: separate with commas)'><button type='button' class='mg-btn' data-act='add'>＋ Add</button><button type='button' class='mg-btn' data-act='noadd'>Cancel</button><span class='pd-adderr'></span></div>");
		$(".pd-inbox input").focus();
	}
	function addInside(host, names, err) {
		var last = host.kids ? host.kids[host.kids.length - 1] : host, k = host.kids ? host.key : keyOf(host), f;
		var has = names.map(famOf).filter(function (x) { return x && !x.stub; });
		if (has.length) { // it has a window already: that one moves in here
			f = has[0]; if (has.some(function (x) { return x !== f; }) || f.mons.length !== names.length) { err.textContent = "Already in the window “" + f.title + "”. Take it out there first, or add that whole window: " + f.mons.join(", "); return; }
			if (f === host || (k && keyOf(f) === k)) { err.textContent = "Already in this family."; return; }
			doc.families.splice(doc.families.indexOf(f), 1);
		} else f = template(names);
		if (!k) { k = newKey(host.mons); host.in = k; if (host.title !== host.mons.join(" - ")) (doc.groups = doc.groups || {})[k] = host.title; }
		f.in = k; if (editor) editor.stop(); doc.families.splice(doc.families.indexOf(last) + 1, 0, f); changed(); setCur(f); goTo(f);
	}
	function addFam(el) {
		var names = (el.querySelector(".pd-own") || el.querySelector("input")).value.split(",").map(function (s) { return s.trim(); }).filter(Boolean), err = el.querySelector(".pd-adderr"), host = el.hasAttribute("data-for") && famById(el.getAttribute("data-for"));
		if (!names.length) return;
		var bad = names.filter(function (n) { return !mon(n); });
		if (bad.length) { err.textContent = "Not in the dex: " + bad.join(", "); return; }
		names = names.map(function (n) { return mon(n).name; }).filter(function (n, i, l) { return l.indexOf(n) === i; });
		if (host) { addInside(host, names, err); return; }
		dropFresh(); shown(); var had = names.filter(function (n) { var w = famOf(n); return w && !w.stub; }); if (had.length) { err.textContent = "Already has a window: " + had.join(", "); return; }
		var each = $(".pd-each", el), l = each && each.checked && apart(names).length > 1 ? apart(names) : [names], k = l.length > 1 ? newKey(names) : null;
		l = l.map(function (m) { var f = template(m); if (k) f.in = k; doc.families.push(f); return f; }); changed(); setCur(l[0]); goTo(parentOf(l[0]) || l[0]);
	}
	// typing a window's name or a new family isn't typing in a cell (window: runs before the sheet editor's own keys)
	window.addEventListener("keydown", function (e) {
		if (e.target.closest && e.target.closest(".pd-title-in, .pd-addbox input")) {
			e.stopImmediatePropagation();
			if (e.key === "Escape") { var bx = e.target.closest(".pd-inbox"); if (bx) bx.remove(); else e.target.blur(); }
			if (e.key === "Enter") { var a = e.target.closest(".pd-addbox"); if (e.target.classList.contains("pd-find")) find(e.target); else if (a) addFam(a); else e.target.blur(); }
			return;
		}
		if (e.key === "Escape" && editing && cur && !$("#pd-ask, #pd-game") && !(editor && editor.editing()) && !e.target.closest("input, textarea, select, #rse-size, #mg-colorpanel, #rse-panel")) {
			e.stopImmediatePropagation(); var ib = $(".pd-inbox"); if (ib) ib.remove(); else if (!editor || !editor.back()) closeCur(); return;
		}
		if (!editing || !(e.ctrlKey || e.metaKey) || (editor && editor.editing())) return;
		var k = e.key.toLowerCase();
		if (k === "z" && !e.shiftKey) { e.preventDefault(); step(undo, redo); } else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); step(redo, undo); }
	}, true);
	// a click on the empty page goes back one step, like Escape: a menu, the marked cells, then the window itself
	window.addEventListener("mousedown", function (e) {
		// typing in a cell and pressing the banner: finishing the cell draws the banner anew, so the click itself would get lost
		if (editing && cur && !e.button && editor && editor.editing() && e.target.closest(".pd-cur > .pd-head") && !e.target.closest("button, input")) { e.preventDefault(); e.stopImmediatePropagation(); closeCur(); return; }
		if (!editing || !cur || e.button || !e.target.closest || (editor && editor.editing()) || e.clientX >= document.documentElement.clientWidth) return;
		if (e.target !== document.body && (!e.target.closest(".pd-page") || e.target.closest(".pd-fam, .mg-bar, .pd-addbox, #rse-bar, #rse-menu, #rse-size, #rse-panel, #mg-colorpanel, #pd-hint, button, input, select, textarea, label, a"))) return;
		var ib = $(".pd-inbox"); if (ib) ib.remove(); else if (!editor || !editor.back()) closeCur();
	}, true);
	document.addEventListener("change", function (e) { if (e.target.classList.contains("pd-title-in")) {
		var f = famById(e.target.closest(".pd-head").getAttribute("data-fam")), v = e.target.value.trim(); if (!f) return;
		if (!f.kids) f.title = v || f.title; else { doc.groups = doc.groups || {}; if (v) doc.groups[f.key] = v; else delete doc.groups[f.key]; shown(); f = famById(f.id); e.target.value = f.title; }
		changed();
	} else if (e.target.classList.contains("pd-find") && e.target.value) find(e.target); });

	document.addEventListener("click", function (e) {
		if (!doc) return;
		var b = e.target.closest(".pd-page [data-act]"), act = b && b.getAttribute("data-act"), hd = e.target.closest(".pd-head"), f = hd && famById(hd.getAttribute("data-fam"));
		// two clicks for anything that takes work away
		var sure = function (label) { if (b.classList.contains("sure")) return true; b.classList.add("sure"); b.textContent = label; return false; };
		if (act === "kids") {
			var g = groups.filter(function (x) { return x.id === e.target.closest("[data-for]").getAttribute("data-for"); })[0]; if (!g) return;
			var more = g.kids.some(function (k) { return !open[k.id]; });
			g.kids.forEach(function (k) { if (!!open[k.id] !== more) { if (more) open[k.id] = 1; else delete open[k.id]; toggled(k); } }); return;
		}
		if (act === "all") {
			var any = doc.families.some(function (x) { return !open[x.id]; });
			if (!any && editing && cur) closeCur();
			open = {}; if (any) doc.families.forEach(function (x) { open[x.id] = 1; });
			groups.forEach(function (g) { if (any && g.kids.some(function (k) { return !k.stub; })) open[g.id] = 1; toggled(g); });
			doc.families.concat(stubs).forEach(toggled);
		}
		else if (act === "edit" || act === "preview") setEdit(act === "edit");
		else if (act === "pick") setCur(f);
		else if (act === "up" || act === "down") {
			// inside a family: past its neighbour there; else past the whole next window or family
			var tops = shown().map(function (x) { return x.kids ? x.kids.slice() : [x]; }), up = parentOf(f), row = up ? tops.filter(function (l) { return l.indexOf(f) >= 0; })[0] : tops;
			var i = up ? row.indexOf(f) : tops.findIndex(function (l) { return l[0] === f; }), to = act === "up" ? i - 1 : i + 1;
			if (row[to]) { var z = row[i]; row[i] = row[to]; row[to] = z; doc.families = [].concat.apply([], tops).filter(function (x) { return !x.stub; }); changed(); render(); if (editor) editor.mark(); box(f).scrollIntoView({block: "nearest"}); }
		}
		else if (act === "remove") {
			if (!sure("Click again to remove")) return;
			editor.stop(); doc.families.splice(doc.families.indexOf(f), 1); changed(); setCur(doc.families[0]); toast("Window removed. Ctrl+Z brings it back.");
		}
		else if (act === "split") { if (sure("Fresh layouts: click again")) splitFam(f); }
		else if (act === "inside") askInside(f);
		else if (act === "out") { f.in = ""; changed(); setCur(f); goTo(f); toast("It is its own window now. Ctrl+Z puts it back."); }
		else if (act === "noadd") b.closest(".pd-inbox").remove();
		else if (act === "add") addFam(b.closest(".pd-addbox"));
		else if (act === "save") {
			saveDoc().then(function () { toast("Saved to the website folder" + (editCount() ? ". The game files get it when you press Send to game." : "")); },
				function (e) { toast(e === "cancel" ? "Not saved. Your edits are still in this tab." : "Couldn't save: the local server isn't running. Your edits are still kept in this browser."); });
		}
		else if (act === "send") sendPanel();
		else if (act === "unread") askPanel();
		else if (act === "get") getPanel();
		else if (act === "discard") {
			if (sure("Click again to discard")) backup("discard").then(function () { clearTimeout(draftT); dirty = false; localStorage.removeItem(K_DRAFT); location.reload(); });
		}
		if (act || !e.target.closest) return;
		if (hd && !e.target.closest("input")) {
			if (editing && cur === f.id) { closeCur(); return; }
			if (editing && f.kids && open[f.id] && f.kids.indexOf(famById(cur)) >= 0) { closeCur(); f = famById(f.id); }
			if (editing && !f.kids && !open[f.id] && (f.stub || !cur)) { setCur(f); goTo(curFam()); return; }
			if (open[f.id]) delete open[f.id]; else open[f.id] = 1;
			toggled(f); return;
		}
		var mv = !editing && e.target.closest(".pd-mv"); if (mv) { hideTip(); window.remixSidebarMove(moves[mv.getAttribute("data-mv")].name); return; }
		var ab = abilityAt(e.target); if (ab) { hideTip(); window.remixSidebarMove(ab, "dzOpenAbility"); return; }
		var ln = learnsetAt(e.target); if (ln) { hideTip(); window.remixSidebarMove(ln); } // the sidebar's move search shows a Pokémon's learnset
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
	// a moves column (or its title) = the last evolution's learnset; a Pokémon's name or picture = its own
	function learnsetAt(el) {
		var td = !editing && el.closest && el.closest("table.pd td"), f = td && famById(td.closest(".pd-fam").id.slice(4)); if (!f) return "";
		var c = f.rows[td.parentNode.getAttribute("data-i")].c[td.getAttribute("data-j")], a = cutAuto((c[4] && c[4].auto) || ":"), who = a[1].split("|");
		if (/^(level|tm|tutor|name|art|mini)$/.test(a[0])) return who[who.length - 1];
		return /\bpd-h\b/.test(c[0]) && /\bmoves\b/i.test(td.textContent) ? f.mons[f.mons.length - 1] : "";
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
	get = function (u) { return fetch(u, {cache: "no-cache"}).then(function (r) { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }); };
	Promise.all([get("./" + FILE), get("./doozdex-sidebar/data.json"), get("./pokedex/vanilla_stats.json"), get("./pokedex/ability_notes.json"), get("./doozdex-sidebar/ability_moves.json"), get("./pokedex/evolutions.json"), pic === "video" && loadClips()]).then(function (a) {
		abNotes = a[3]; abMoves = {}; // the sidebar's lists (doozdex-sidebar/extra_data.py): the game's own flags, so they follow every install
		Object.keys(a[4] || {}).forEach(function (k) { var l = []; a[4][k].forEach(function (r) { var mv = r.moves || r.soon; if (mv && !/^(Blocks|Hurts|Not very)/.test(r.does)) l = l.concat(mv); }); if (l.length) abMoves[k] = l; }); evos = a[5]; dex = a[1].pokedex; moves = a[1].moves;
		Object.keys(a[2]).forEach(function (n) { vanilla[id(n)] = a[2][n]; });
		doc = a[0]; base = JSON.stringify(doc);
		var draft = null; try { draft = LOCAL && !PUB && JSON.parse(localStorage.getItem(K_DRAFT)); } catch (e) {}
		if (draft && draft.families && JSON.stringify(draft) !== JSON.stringify(doc)) { doc = draft; dirty = true; }
		if (upgrade() && LOCAL && !PUB) dirty = true;
		tidyEdits();
		// a family listed with only its Pokémon gets the basic layout
		doc.families = doc.families.map(function (f) { return f.rows ? f : Object.assign(template(f.mons), f.title ? {title: f.title} : {}); });
		if (doc.families.length === 1) open[doc.families[0].id] = 1;
		render(); fromHash(); if (location.hash === "#edit" && LOCAL && !PUB) setEdit(true); // the "Pokémon Changes editor" shortcut
	}).catch(function (e) { $("#pd-list").innerHTML = "<div class='mg-loading'>Couldn't load the Pokémon changes (" + esc(e) + ").</div>"; });
})();
