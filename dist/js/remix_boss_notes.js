// Notes under every boss fight, two kinds: "Why This Team?" (theme, why these Pokémon) and "Battle Notes" (the sets and the thinking).
// They stay closed until clicked and open in place, so the team stays on screen.
// Dev view (this computer): the same bars, but you type right in them; every pause saves to "Remix Website/Boss notes/boss_notes.json"
// (tools/dev_server.py, /__boss_notes). That folder is outside the website's repo on purpose: the notes can't go online by accident.
// One fight = one note: the rival's versions for the three starters (same name, level and size, numbers in a row) share it.
var remixBossNotes = (function () {
	var KINDS = [
		{k: "team", name: "Why This Team?", all: "The theme of this team, why you made it, fun facts...", one: "Why this Pokémon?"},
		{k: "battle", name: "Battle Notes", all: "The game plan: how this fight should go...", one: "Why this set?"}
	];
	var style = "B", color = "1", data = {}, open = {}, now = null, visitor = false, mock = false, state = "", K = "remixBossNotesUnsaved", timers = {}, ready = false;
	var PUBLIC = typeof BG_PUB === "undefined" || BG_PUB, esc = function (s) { return bgEsc(s); };
	function writing() { return !PUBLIC && !visitor; }
	function junk(inf) { return /[\u0000-\u001f\u25cf]/.test(inf.title); }

	// ---- fights ----
	var fights = null;
	function level(l) { var inf = REMIX_TRAINER_INFO[l], m = 0; inf.team.forEach(function (s) { var x = setdex[s] && setdex[s][l]; if (x) m = Math.max(m, x.level || 0); }); return m; }
	function list() {
		if (fights) return fights;
		fights = []; var last = null;
		if (typeof REMIX_TRAINER_ART !== "undefined" && REMIX_TRAINER_ART.fights) { // the boss guide's list; a fight with other starters is one fight
			var by = {}; Object.keys(REMIX_TRAINER_INFO).forEach(function (l) { by[REMIX_TRAINER_INFO[l].id] = {l: l, i: REMIX_TRAINER_INFO[l]}; });
			REMIX_TRAINER_ART.fights.forEach(function (f) { var x = (f.ids || []).map(function (i) { return by[i]; }).filter(Boolean); if (x.length) fights.push(x); });
			return fights;
		}
		Object.keys(REMIX_TRAINER_INFO).map(function (l) { return {l: l, i: REMIX_TRAINER_INFO[l]}; }).filter(function (x) { return !junk(x.i); }).sort(function (a, b) { return a.i.id - b.i.id; }).forEach(function (x) {
			var q = last && last[last.length - 1], same = q && q.i.title === x.i.title && q.i.id + 1 === x.i.id && q.i.team.length === x.i.team.length && level(q.l) === level(x.l) &&
				(x.i.team.length === 1 || x.i.team.some(function (s) { return q.i.team.indexOf(s) >= 0; }));
			if (same) last.push(x); else fights.push(last = [x]);
		});
		return fights;
	}
	function fightOf(label) { return list().filter(function (f) { return f.some(function (x) { return x.l === label; }); })[0] || [{l: label, i: REMIX_TRAINER_INFO[label]}]; }
	function noteOf(f) { for (var i = 0; i < f.length; i++) if (data[f[i].i.id]) return data[f[i].i.id]; return {}; }
	function filled(n, k) { var p = n[k] || {}; return !!(p.all || Object.keys(p.mons || {}).some(function (m) { return p.mons[m]; })); }

	// ---- saving: only the fight being written is sent, so two open tabs never overwrite each other ----
	function drafts() { try { return JSON.parse(localStorage.getItem(K) || "{}"); } catch (e) { return {}; } }
	function draft(id, n) { var d = drafts(); if (n) d[id] = n; else delete d[id]; try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) {} }
	function say(t) { state = t; $(".bn-state").text(t); }
	function send(ids, n) {
		var text = JSON.stringify(n);
		return fetch("/__boss_notes", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ids: ids, note: n})}).then(function (r) {
			if (!r.ok) throw new Error(r.status);
			ids.forEach(function (i) { if (JSON.stringify(drafts()[i]) === text) draft(i, null); }); say("Saved");
		}).catch(function () { say("Kept in this browser only. Close the editor window and open it again to save to the file."); });
	}
	function wrote(f, n) {
		var ids = f.map(function (x) { return x.i.id; }), copy = JSON.parse(JSON.stringify(n));
		ids.forEach(function (i) { data[i] = copy; }); if (mock) return;
		ids.forEach(function (i) { draft(i, copy); }); say("Saving...");
		clearTimeout(timers[ids[0]]); timers[ids[0]] = setTimeout(function () { send(ids, copy); }, 700);
	}

	// ---- drawing ----
	function grow(el) { el.style.height = "auto"; el.style.height = el.scrollHeight + 2 + "px"; }
	function field(k, mon, text, hint) { return writing() ? "<textarea class='bn-in' rows='1' spellcheck='true' data-k='" + k + "' data-mon=\"" + esc(mon) + "\" placeholder=\"" + esc(hint) + "\">" + esc(text) + "</textarea>" : "<div class='bn-text'>" + esc(text) + "</div>"; }
	function panel(kind, n, cards) {
		var p = n[kind.k] || {}, mons = p.mons || {}, w = writing();
		var rows = cards.filter(function (c) { return w || mons[c.species]; }).map(function (c) {
			var set = kind.k === "battle" ? [c.set.item, c.set.ability, c.set.nature].filter(Boolean).join(" · ") : "";
			return "<div class='bn-mon'><img src='" + esc('./img/pokesprite/' + remixSpriteFile(c.species) + '.png') + "' alt=''><div><b>" + esc(c.species) + "</b>" + (set ? "<small>" + esc(set) + "</small>" : "") + "</div>" + field(kind.k, c.species, mons[c.species] || "", kind.one) + "</div>";
		}).join("");
		return "<div class='bn-panel bn-" + kind.k + "'><div class='bn-ptitle'>" + kind.name + "</div>" + (w || p.all ? field(kind.k, "", p.all || "", kind.all) : "") + (rows ? "<div class='bn-mons'>" + rows + "</div>" : "") + "</div>";
	}
	function draw() {
		var host = $("#boss-guide"), el = host.find(".bn"); if (!host.length) return;
		if (PUBLIC || !now || now.empty) { el.remove(); $("#boss-guide > .tn").remove(); return; }
		var f = fightOf(now.label);
		var n = noteOf(f), kinds = KINDS.filter(function (x) { return writing() || filled(n, x.k); });
		if (!el.length) el = $("<div class='bn'></div>").appendTo(host);
		var bn = typeof remixTrainerBanner !== "undefined" && !bgEditing && remixTrainerBanner.draw(now, n, kinds.map(function (x) { return {k: x.k, name: x.name, on: !!open[x.k], full: writing() && filled(n, x.k)}; }), writing());
		if (bn) el.insertAfter(bn); else { $("#boss-guide > .tn").remove(); el.appendTo(host); }
		var others = f.filter(function (x) { return x.l !== now.label; }).length, done = list().filter(function (x) { var m = noteOf(x); return filled(m, "team") || filled(m, "battle"); }).length;
		el.attr("class", "bn bn-s" + style + " bn-c" + color).html(
			(bn ? "" : "<div class='bn-bars'>" + kinds.map(function (x) { return "<button type='button' class='bn-bar bn-" + x.k + (open[x.k] ? " on" : "") + "' data-bn='" + x.k + "' aria-expanded='" + !!open[x.k] + "'><span>" + x.name + "</span>" + (writing() && filled(n, x.k) ? "<em>written</em>" : "") + "<i></i></button>" + (style === "A" && open[x.k] ? panel(x, n, now.cards) : ""); }).join("") + "</div>") +
			"<div class='bn-panels'>" + kinds.filter(function (x) { return style !== "A" && open[x.k]; }).map(function (x) { return panel(x, n, now.cards); }).join("") + "</div>" +
			(PUBLIC || mock ? "" : "<div class='bn-dev'><button type='button' data-bn='visitor'>" + (visitor ? "Back to writing" : "See it like a visitor") + "</button>" + (typeof remixTeamBuilder !== "undefined" && remixTeamBuilder.edit ? remixTeamBuilder.edit(REMIX_TRAINER_INFO[now.label].id) : "") + "<button type='button' data-bn='next'>Next fight without notes</button><span>" + done + " of " + list().length + " fights have notes" + (others ? ". This fight is in the game " + f.length + " times, one per starter; they share these notes" : "") + ".</span>" + (bn && writing() ? remixTrainerBanner.pickers(now, n) : "") + "<span class='bn-state'>" + esc(state) + "</span></div>"));
		el.find("textarea").each(function () { grow(this); });
	}
	// colors picked by hand: all fights of the same Trainer on the same background get them, null = automatic again
	function colors(i, c) {
		var g = remixTrainerBanner.group(now.label), fs = list().filter(function (f) { return remixTrainerBanner.group(f[0].l) === g; });
		if (!fs.length) fs = [fightOf(now.label)];
		fs.forEach(function (f) { var n = JSON.parse(JSON.stringify(noteOf(f))); if (c) { n.colors = n.colors || [null, null, null, null]; n.colors[i] = c; } else delete n.colors; wrote(f, n); });
	}
	$(document).on("change", "#boss-guide [data-tc]", function () { colors(+this.getAttribute("data-tc"), this.value); draw(); });
	$(document).on("click", "#boss-guide [data-bn]", function () {
		var a = this.getAttribute("data-bn");
		if (a === "autocolors") { colors(0, null); draw(); return; }
		if (a === "visitor") visitor = !visitor;
		else if (a === "next") {
			var all = list(), at = all.indexOf(fightOf(now.label));
			for (var i = 1; i <= all.length; i++) { var f = all[(at + i) % all.length], m = noteOf(f); if (!filled(m, "team") && !filled(m, "battle")) { open = {team: 1, battle: open.battle}; bgPickTrainer(f[0].l); return; } }
			return;
		} else open[a] = !open[a];
		draw();
	});
	$(document).on("input", ".bn textarea", function () {
		grow(this); var f = fightOf(now.label), n = JSON.parse(JSON.stringify(noteOf(f))), k = this.getAttribute("data-k"), m = this.getAttribute("data-mon"), p = n[k] = n[k] || {}, v = this.value;
		if (!m) p.all = v; else { p.mons = p.mons || {}; if (v) p.mons[m] = v; else delete p.mons[m]; }
		wrote(f, n);
	});
	// Where and When, typed right in the banner
	$(document).on("input", "#boss-guide .tn-in", function () { var f = fightOf(now.label), n = JSON.parse(JSON.stringify(noteOf(f))); n[this.getAttribute("data-w")] = this.value; wrote(f, n); });
	$(document).on("keydown keyup keypress", ".bn textarea, #boss-guide .tn-in", function (e) { e.stopPropagation(); }); // the calc's own keys stay out of it
	$(window).on("resize", function () { $(".bn textarea").each(function () { grow(this); }); });
	if (!PUBLIC) fetch("/__boss_notes", {cache: "no-store"}).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
		data = mock ? data : d; var left = drafts(); Object.keys(left).forEach(function (i) { data[i] = left[i]; send([+i], left[i]); }); ready = true; draw();
	}).catch(function () { if (!mock) { data = drafts(); draw(); } });
	return {
		show: function (t) { if (now && t.label === now.label && !t.empty && $(".bn textarea:focus, #boss-guide .tn-in:focus").length) { now = t; return; } now = t; draw(); },
		junk: junk,
		// the mock-up page: try a style with example text, nothing is saved
		mock: function (o) { mock = true; visitor = true; style = o.style; color = o.color; if (o.open) open = o.open; if (o.note) { data = {}; fightOf(now.label).forEach(function (x) { data[x.i.id] = o.note; }); } draw(); }
	};
})();
