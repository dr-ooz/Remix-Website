// Boss team builder: fill in a team on the real boss cards, Save writes it into that boss's Trainer slot.
// Save writes into both copies of the game's Trainer files (tools/trainer_team.py through tools/dev_server.py, /__trainer), then the guide reads them again.
// Only on this computer: the public view and the online site never get the button, and the server answers nobody else.
var remixTeamBuilder = (function () {
	var LOCAL = !(typeof BG_PUB === "undefined" || BG_PUB) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname), LABEL = "Team builder", K = "remixTeamBuilderDrafts";
	if (!LOCAL) return {button: ""};
	var W = null, bosses = [], boss = null, slot = 0, T = null, saved = "", byName = {}, state = "", bad = false, stale = false;
	var EV = [["hp", "HP"], ["at", "Atk"], ["df", "Def"], ["sa", "SpA"], ["sd", "SpD"], ["sp", "Spe"]];
	var AI = [[1, "Basic"], [2, "Strong"], [4, "Expert"], [8, "Doubles"], [128, "Uses items"], [256, "Master AI (switching)"], [64, "Doubles, careful with its partner"], [16, "No Whiteout"], [32, "Battle Royal"]];
	var AURA = [[0, "No aura"]].concat([].concat.apply([], ["Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed", "Every stat"].map(function (n, i) { return [1, 2, 3].map(function (k) { return [i * 3 + k, n + " +" + k]; }); })));
	var ROLE = ["Totem", "Ally 1, called above 2/3 HP", "Ally 2, called below 2/3 HP"], totems = [];
	var KIND = {empty: "Empty", placeholder: "Placeholder", team: "Has a team in the game", "?": "Wrong slot"};
	var esc = function (s) { return bgEsc(s == null ? "" : s); }, copy = function (x) { return JSON.parse(JSON.stringify(x)); };
	var plain = function (s) { return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").trim(); };
	function ask(body) {
		return fetch("/__trainer", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)}).then(function (r) {
			if (!r.ok) throw new Error("The editor's server needs a restart (" + r.status + ").");
			return r.json();
		}).then(function (d) { if (d.error) throw new Error(d.error); return d; });
	}
	function drafts() { try { return JSON.parse(localStorage.getItem(K) || "{}"); } catch (e) { return {}; } }
	function draft(v) { var d = drafts(), s = boss && boss.totem ? "totem " + boss.key : slot; if (v) d[s] = v; else delete d[s]; try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) {} }
	function say(t, wrong) { state = t; bad = !!wrong; $("#tb .tb-state").text(t).toggleClass("bad", bad); }
	function fail(e) { say(e.message, true); }
	function mon(m) { return W.mons.filter(function (x) { return x.num === m.num && x.form === m.form; })[0] || {name: "?", ab: ["", "", ""], lv: [], sex: 127}; }
	function levelMoves(m) {
		var out = []; mon(m).lv.forEach(function (x) { if (x[1] <= m.level) { out = out.filter(function (y) { return y !== x[0]; }); out.push(x[0]); } });
		return out.slice(-4);
	}
	function moveName(n) { return W.moves[n] || "Unknown move " + n; }
	function dirty() { return !!T && JSON.stringify(T.trainer) !== saved; }
	function changed() { draft(dirty() ? {stamp: T.stamp, trainer: T.trainer} : null); say(dirty() ? "Not saved yet" : ""); $("#tb .tb-save").prop("disabled", !dirty()); }

	// ---- drawing ----
	function setOf(m) {
		var x = mon(m), mv = m.moves.some(Boolean) ? m.moves : levelMoves(m), evs = {}, ivs = {};
		EV.forEach(function (s) { if (m.evs[s[0]]) evs[s[0]] = m.evs[s[0]]; if (m.ivs[s[0]] !== 31 && m.ivs[s[0]] != null) ivs[s[0]] = m.ivs[s[0]]; });
		return {level: m.level, ability: x.ab[Math.max(0, m.ability - 1)] || x.ab[0], item: m.item ? W.items[m.item] : undefined, nature: W.natures[m.nature] || "Serious", moves: mv.filter(Boolean).map(moveName), evs: evs, ivs: ivs};
	}
	function opts(list, now) { return list.map(function (x) { return "<option value='" + x[0] + "'" + (x[0] === now ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join(""); }
	function text(f, v, list, hint, extra) { return "<input type='text' data-f='" + f + "' list='tb-" + list + "' value=\"" + esc(v) + "\" placeholder=\"" + esc(hint || "") + "\" autocomplete='off' spellcheck='false' " + (extra || "") + ">"; }
	function form(m, i) {
		var x = mon(m), ab = [], sig = "", none = !m.moves.some(Boolean), lv = levelMoves(m);
		x.ab.forEach(function (a, k) { if (a && (x.ab.indexOf(a) === k || m.ability === k + 1)) ab.push([k + 1, a + (k === 2 && x.ab.indexOf(a) === 2 ? " (hidden)" : "")]); });
		if (!m.ability) ab.unshift([0, "Not set"]);
		if (typeof REMIX_SIGNATURE_ITEMS !== "undefined") Object.keys(REMIX_SIGNATURE_ITEMS).forEach(function (it) { if (!sig && REMIX_SIGNATURE_ITEMS[it].holders.indexOf(x.name) >= 0) sig = "Signature: " + it; });
		var sexes = x.sex === 255 ? [[0, "No gender"]] : x.sex === 254 ? [[0, "Not set"], [2, "Female"]] : x.sex === 0 ? [[0, "Not set"], [1, "Male"]] : [[0, "Not set"], [1, "Male"], [2, "Female"]];
		if (!sexes.some(function (s) { return s[0] === m.gender; })) sexes.push([m.gender, ["", "Male", "Female"][m.gender]]);
		var nat = W.natures.map(function (n, k) { var up = Math.floor(k / 5), dn = k % 5, S = ["Atk", "Def", "Spe", "SpA", "SpD"]; return [k, n + (up === dn ? "" : " (+" + S[up] + " -" + S[dn] + ")")]; });
		if (boss.totem) nat.unshift([-1, "Any nature"]);
		var total = EV.reduce(function (a, s) { return a + m.evs[s[0]]; }, 0);
		var six = function (kind, o, max) { return EV.map(function (s) { return "<label><small>" + s[1] + "</small><input type='number' min='0' max='" + max + "'" + (kind === "ivs" && boss.totem ? " placeholder='any' title='Empty: a random IV'" : "") + " data-f='" + kind + "." + s[0] + "' value='" + (o[s[0]] == null ? "" : o[s[0]]) + "'></label>"; }).join(""); };
		return "<div class='tb-form' data-i='" + i + "'>" +
			"<div class='tb-r'><label class='g3'><small>Pokémon</small>" + text("mon", x.name, "mons") + "</label><label><small>Level</small><input type='number' min='1' max='100' data-f='level' value='" + m.level + "'></label><label class='g2'><small>Gender</small><select data-f='gender'>" + opts(sexes, m.gender) + "</select></label><label class='tb-tick'><small>Shiny</small><input type='checkbox' data-f='shiny'" + (m.shiny ? " checked" : "") + (boss.totem && !i ? " disabled title='The game never makes the Totem itself shiny'" : "") + "></label></div>" +
			"<div class='tb-r'><label class='g2'><small>Item</small>" + text("item", m.item ? W.items[m.item] : "", "items", sig || "No item") + "</label><label class='g2'><small>Ability</small><select data-f='ability'>" + opts(ab, m.ability) + "</select></label><label class='g2'><small>Nature</small><select data-f='nature'>" + opts(nat, m.nature) + "</select></label></div>" +
			"<div class='tb-m'>" + [0, 1, 2, 3].map(function (k) { return text("move." + k, m.moves[k] ? moveName(m.moves[k]) : "", "moves", none && lv[k] ? W.moves[lv[k]] + " (by level)" : "Move " + (k + 1), "aria-label='Move " + (k + 1) + "'"); }).join("") + "</div>" +
			"<div class='tb-r tb-six'><b" + (total > 510 ? " class='bad' title='More than the 510 a Pokémon can normally have. The game accepts it for Trainers.'" : "") + ">EVs<br>" + total + "</b>" + six("evs", m.evs, 252) + "</div>" +
			"<div class='tb-r tb-six'><b>IVs</b>" + six("ivs", m.ivs, 31) + "</div>" +
			(boss.totem ? "<div class='tb-tools'><button type='button' data-a='lvmoves'>Level-up moves</button>" + (i ? "<button type='button' data-a='remove'>No ally here</button>" : "") + "</div></div>" : "<div class='tb-tools'><button type='button' data-a='left'" + (i ? "" : " disabled") + ">Move left</button><button type='button' data-a='right'" + (i < T.trainer.team.length - 1 ? "" : " disabled") + ">Move right</button><button type='button' data-a='lvmoves'>Level-up moves</button><button type='button' data-a='remove'>Remove</button></div></div>");
	}
	// a Totem: one row, the Totem and its one or two allies. An empty ally is only a line under the cards
	function totemCells() {
		var t = T.trainer, none = "";
		bgSetTeamTop(t.team.filter(Boolean).map(function (m) { return {species: mon(m).name, label: LABEL, set: setOf(m)}; }));
		var row = t.team.map(function (m, i) {
			var top = "<div class='tb-role'><b>" + ROLE[i] + "</b>" + (!i && m ? "<label>Aura <select data-t='aura'>" + opts(AURA, t.aura) + "</select></label>" : "") + "</div>";
			if (!m && i) { none += "<label><b>" + ROLE[i] + "</b> " + text("add." + i, "", "mons", "Nobody. Type a Pokémon's name") + "</label>"; return ""; }
			return "<div class='tb-cell'>" + top + (m ? "<div class='tb-card'>" + bgCard(i + 1, mon(m).name, LABEL, setOf(m), {doubles: false, mons: {}, notes: ""}) + "</div>" + form(m, i) : "<div class='tb-add'>" + text("add.0", "", "mons", "Type a Pokémon's name") + "<span>Its Ability, stats, types and level-up moves fill in by themselves.</span></div>") + "</div>";
		}).join("");
		return "<div class='tb-row' style='--n: " + Math.max(2, 1 + !!t.team[1] + !!t.team[2]) + "'>" + row + "</div>" + (none ? "<div class='tb-none'>" + none + "</div>" : "");
	}
	function totemRule() {
		var t = T.trainer, a = t.team[1] && mon(t.team[1]).name, b = t.team[2] && mon(t.team[2]).name, me = t.team[0] ? mon(t.team[0]).name.replace(/-Totem$/, "") : "the Totem";
		var again = function (k) { return t.times[k] === 1 ? "" : t.times[k] ? ", up to " + t.times[k] + " times in the battle" : ", as often as its place is free"; };
		return "<b>When they come</b> At the end of a turn, if nobody stands next to " + esc(me) + ". " +
			(a && b ? esc(a) + " comes while " + esc(me) + " has 2/3 of its HP or more" + again(0) + ". Below 2/3 it's " + esc(b) + again(1) + ". If " + esc(me) + " drops below 2/3 before " + esc(a) + " was called, " + esc(b) + " comes first and " + esc(a) + " after it."
				: a ? esc(a) + " comes at the end of the first turn" + again(0) + ". With no second ally, HP doesn't matter." : b ? esc(b) + " comes as soon as " + esc(me) + " is below 2/3 of its HP" + again(1) + "." : "No ally is written down, so nobody comes.");
	}
	function totemHead() {
		return "<div class='tb-head'><div><h2>" + esc(boss.who) + (boss.level ? " <span>Level cap " + boss.level + "</span>" : "") + "</h2><p>" + esc(boss.where) + ". <span class='tb-cap'>" + over() + "</span>" + (T.text ? "<br><span class='tb-note'>" + esc(T.text) + "</span>" : "") + "</p></div>" +
			"<div class='tb-go'><span class='tb-state" + (bad ? " bad" : "") + "'>" + esc(state) + "</span><button type='button' data-a='undo' title='Forget what you typed since the last save'>Undo my changes</button>" + (T.back ? "<button type='button' data-a='reset' title='Puts back what this Totem had before your save of " + esc(T.back) + "'>Go back one save</button>" : "") + "<button type='button' class='tb-save' data-a='save'" + (dirty() ? "" : " disabled") + ">" + (T.row == null ? "Keep for later" : "Save to the game") + "</button></div></div>" +
			"<div class='tb-rule'><p>" + totemRule() + "</p><button type='button' data-a='swap'" + (T.trainer.team[1] || T.trainer.team[2] ? "" : " disabled") + ">Swap the two allies</button></div>";
	}
	function cells() {
		if (boss.totem) return totemCells();
		var t = T.trainer, cards = t.team.map(function (m) { return {species: mon(m).name, label: LABEL, set: setOf(m)}; });
		bgSetTeamTop(cards);
		return cards.map(function (c, i) { return "<div class='tb-cell'><div class='tb-card'>" + bgCard(i + 1, c.species, LABEL, c.set, {doubles: t.doubles, mons: {}, notes: ""}) + "</div>" + form(t.team[i], i) + "</div>"; }).join("") +
			(t.team.length < 6 ? "<div class='tb-cell tb-add'><b>Pokémon " + (t.team.length + 1) + "</b>" + text("add", "", "mons", "Type a Pokémon's name") + "<span>Its Ability, stats, types and level-up moves fill in by themselves.</span></div>" : "");
	}
	function over() { var cap = boss.level; return cap && T.trainer.team.some(function (m) { return m && m.level > cap; }) ? "Some are above the level cap of " + cap + "." : ""; }
	function head() {
		if (boss.totem) return totemHead();
		var t = T.trainer;
		return "<div class='tb-head'><div><h2>" + esc(boss.who) + (boss.level ? " <span>Level cap " + boss.level + "</span>" : "") + "</h2><p>" + esc(boss.where) + ". Trainer " + slot + (T.name && boss.who.indexOf(T.name) < 0 ? ", in the game now: " + esc(T.name) : "") + ". <a href='#' data-a='relink'>Change the slot</a> <span class='tb-cap'>" + over() + "</span>" + (boss.copies && boss.copies[slot] ? "<br>The game has this fight " + (boss.copies[slot].length + 1) + " times, one per starter. Saving puts this team in all of them (" + [slot].concat(boss.copies[slot]).join(", ") + ")." : "") + (boss.planned ? "<br>This fight isn't in the game yet. Trainer " + slot + " is kept free for it, so the team can wait there." : "") + (T.note ? "<br><span class='tb-cap' style='margin:0'>" + esc(T.note) + "</span>" : "") + "</p></div>" +
			"<div class='tb-go'><span class='tb-state" + (bad ? " bad" : "") + "'>" + esc(state) + "</span><button type='button' data-a='undo' title='Forget what you typed since the last save'>Undo my changes</button>" + (T.back ? "<button type='button' data-a='reset' title='Puts back the team this Trainer had before your save of " + esc(T.back) + "'>Go back one save</button>" : "") + "<button type='button' class='tb-save' data-a='save'" + (dirty() ? "" : " disabled") + ">Save to the game</button></div></div>" +
			(boss.slots.length > 1 ? "<div class='tb-two'>" + boss.slots.map(function (s, k) { return "<button type='button' data-slot='" + s + "' class='" + (s === slot ? "on" : "") + "'>" + esc(boss.names[k] || "Trainer") + " (" + s + ")</button>"; }).join("") + "</div>" : "") +
			"<div class='tb-set'><label><small>Battle</small><select data-t='doubles'" + (T.pair ? " disabled title='Two Trainers fight side by side here, so this stays as it is'" : "") + ">" + opts([[0, "Single"], [1, "Double"]], t.doubles ? 1 : 0) + "</select></label><label><small>Prize money</small><input type='number' min='0' max='255' data-t='money' value='" + t.money + "'></label>" +
			t.items.map(function (n, k) { return "<label class='g2'><small>Bag item " + (k + 1) + "</small><input type='text' list='tb-items' data-t='items." + k + "' placeholder='None' autocomplete='off' value=\"" + esc(n ? W.items[n] : "") + "\"></label>"; }).join("") + "<button type='button' data-a='cap'" + (boss.level && t.team.length ? "" : " disabled") + ">All to level " + (boss.level || "cap") + "</button></div>" +
			"<div class='tb-ai'><b>AI</b>" + AI.map(function (a) { return "<label><input type='checkbox' data-t='ai' value='" + a[0] + "'" + (t.ai & a[0] ? " checked" : "") + ">" + a[1] + "</label>"; }).join("") + "<button type='button' data-a='bossai'>Boss AI</button></div>";
	}
	function pickSlot() {
		return "<div class='tb-head'><div><h2>" + esc(boss.who) + (boss.level ? " <span>Level cap " + boss.level + "</span>" : "") + "</h2><p>" + esc(boss.where) + "</p></div><div class='tb-go'><span class='tb-state" + (bad ? " bad" : "") + "'>" + esc(state) + "</span></div></div><div class='tb-link'><p>" + (boss.slots.length ? "Linked to Trainer " + boss.slots.join(" and ") + "." : "This boss has no Trainer slot yet, so there is nothing to save into.") + "</p>" +
			(boss.was.length ? "<p>In the boss plan this fight was at another place before:</p><div class='tb-maybe'>" + boss.was.map(function (m) { return "<button type='button' data-link='" + m.slots.join(",") + "'>Trainer " + m.slots.join(" and ") + "<small>was at " + esc(m.where) + "</small></button>"; }).join("") + "</div>" : "") +
			(boss.maybe.length ? "<p>Trainers in the game with that name. Nobody has checked which one is this fight:</p><div class='tb-maybe'>" + boss.maybe.map(function (m) { return "<button type='button' data-link='" + m.id + "'>" + esc(m.name) + ", Trainer " + m.id + "<small>Level " + m.level + ", " + m.n + " Pokémon</small></button>"; }).join("") + "</div>" : "") +
			"<p><label>Trainer number <input type='text' class='tb-num' value='" + boss.slots.join(", ") + "' placeholder='166, or 527, 546'></label> <button type='button' data-a='link'>Link it</button></p></div>";
	}
	function totemLine(b) {
		var k = b.row == null ? "Not in the game yet" + (b.waiting ? ", yours is kept here" : "") : (b.saved ? "Saved here, " : b.waiting ? "In the game now, yours still waits. " : "") + (b.allies ? b.allies + (b.allies > 1 ? " allies" : " ally") : "No allies");
		return "<button type='button' data-totem='" + totems.indexOf(b) + "' class='" + (b === boss ? "on" : "") + (b.row == null ? " no" : "") + "'><b>" + (b.level || "") + "</b><span>" + esc(b.who) + "<small>" + esc(b.where) + "</small><em>" + k + (drafts()["totem " + b.key] ? ", not saved yet" : "") + "</em></span></button>";
	}
	function list() {
		var area = "", left = totems.slice(), take = function (f) { var hit = left.filter(f); left = left.filter(function (t) { return hit.indexOf(t) < 0; }); return hit.map(totemLine).join(""); };
		return bosses.map(function (b, i) {
			var h = b.area !== area ? "<h3>" + esc(area = b.area) + "</h3>" : "", k = b.slots.length ? b.kinds.map(function (x) { return KIND[x]; }).filter(function (x, n, a) { return a.indexOf(x) === n; }).join(", ") : "Not in the game yet";
			var d = drafts(), un = b.slots.some(function (s) { return d[s]; }), me = b.who + ", " + b.where;
			var instead = take(function (t) { return t.at === "instead of " + me || !t.at && t.who === b.who; }), after = take(function (t) { return t.at === "after " + me; });
			return h + (instead || "<button type='button' data-b='" + i + "' class='" + (b === boss ? "on" : "") + (b.slots.length ? "" : " no") + "'><b>" + (b.level || "") + "</b><span>" + esc(b.who) + "<small>" + esc(b.where) + "</small><em>" + (b.slots.length ? "Trainer " + b.slots.join(" and ") + ": " : "") + (b.saved ? "Saved here" : b.planned ? "Kept free, no scene yet" : k) + (un ? ", not saved yet" : "") + "</em></span></button>") + after;
		}).join("") + (left.length ? "<h3>" + esc(left[left.length - 1].at || "Totems") + "</h3>" + take(function () { return true; }) : "");
	}
	function draw(keepList) {
		var side = $("#tb .tb-list"), y = side.scrollTop();
		if (!keepList) { side.html(list()).scrollTop(y); }
		$("#tb .tb-main").html(!boss ? "<p class='tb-hello'>Pick a boss on the left.</p>" : !T ? pickSlot() : head() + "<div class='tb-fit'><div class='bg-panel'><div class='tb-grid'>" + cells() + "</div></div></div>");
		fit();
	}
	function fit() { var g = $("#tb .tb-grid")[0]; if (!g) return; bgFitAll(g); }
	// one Pokémon changed: only its card and fields are drawn again, and the field you were going to stays the active one
	function redraw() {
		var a = document.activeElement, i = $(a).closest(".tb-form").attr("data-i"), f = a && a.getAttribute && a.getAttribute("data-f");
		$("#tb .tb-grid").html(cells()); $("#tb .tb-cap").text(over()); if (boss.totem) { $("#tb .tb-rule p").html(totemRule()); $("#tb [data-a=swap]").prop("disabled", !(T.trainer.team[1] || T.trainer.team[2])); } fit(); changed();
		if (f && i != null) { var el = $("#tb .tb-form[data-i='" + i + "'] [data-f='" + f + "']")[0]; if (el) { el.focus(); if (el.select) el.select(); } }
	}

	// ---- actions ----
	function take(d) { var t = {}; ["doubles", "items", "ai", "heal", "money", "team"].forEach(function (k) { t[k] = d[k]; }); if (d.kind === "empty") { t.team = []; if (t.ai === 1) t.ai = 0x187; } return {stamp: d.stamp, name: d.name, kind: d.kind, back: d.back, pair: d.pair, note: d.note, trainer: t}; }
	function open(s) {
		slot = s; state = ""; bad = false;
		return ask({act: "load", slot: s}).then(function (d) {
			if (slot !== s) return;
			T = take(d); saved = JSON.stringify(T.trainer);
			var old = drafts()[s];
			if (old) { T.trainer = old.trainer; if (old.stamp !== T.stamp) say("The saved team changed since you typed this. Saving puts yours in its place.", true); else say("Not saved yet"); }
			draw();
		}).catch(function (e) { T = null; draw(); fail(e); });
	}
	function takeTotem(d) { return {stamp: d.stamp, row: d.row, back: d.back, text: d.text, waiting: d.waiting, trainer: {team: d.team, times: d.times, aura: d.aura}}; }
	function openTotem(b) {
		state = ""; bad = false;
		return ask({act: "totem load", key: b.key}).then(function (d) {
			if (boss !== b) return;
			T = takeTotem(d); saved = JSON.stringify(T.trainer);
			var old = drafts()["totem " + b.key];
			if (old) { T.trainer = old.trainer; if (old.stamp !== T.stamp) say("The saved Totem changed since you typed this. Saving puts yours in its place.", true); else say("Not saved yet"); }
			else if (T.waiting) { T.trainer = T.waiting; say("You wrote this before the fight was in the game. Save to put it in."); }
			draw();
		}).catch(function (e) { T = null; $("#tb .tb-main").html("<p class='tb-hello'>" + esc(e.message) + "</p>"); });
	}
	function chooseTotem(b) { boss = b; T = null; slot = 0; say(""); openTotem(b); }
	function saveTotem() {
		var b = boss; say("Saving...");
		ask({act: "totem save", key: b.key, trainer: T.trainer, stamp: T.stamp}).then(function (d) {
			if (b !== boss) return;
			T = takeTotem(d); saved = JSON.stringify(T.trainer); draft(null);
			return totemsAgain(T.row == null ? "Kept on this computer. It goes into the game together with the fight." : "Saved to the game.");
		}).catch(fail);
	}
	function totemsAgain(words) { return ask({act: "totems"}).then(function (r) { totems = r.totems; boss = totems.filter(function (x) { return x.key === boss.key; })[0]; draw(); say(words); }); }
	function choose(b) { boss = b; T = null; slot = 0; say(""); if (b.slots.length) open(b.slots[0]); else draw(); }
	function find(kind, v) {
		if (kind === "mons") return W.mons.filter(function (x) { return plain(x.name) === plain(v); })[0];
		return byName[kind][plain(v)];
	}
	function save() {
		if (boss.totem) return T.trainer.team[0] ? saveTotem() : say("Pick the Totem first.", true);
		if (!T.trainer.team.length) return say("Add at least one Pokémon first.", true);
		say("Saving..."); var s = slot;
		ask({act: "save", slot: s, trainer: T.trainer, stamp: T.stamp}).then(function (d) {
			if (s !== slot) return;
			T = take(d); saved = JSON.stringify(T.trainer); draft(null);
			return done("Saved to the game. Updating the boss guide...", "Saved to the game, and the boss guide has it too. Close this window to see it.");
		}).catch(fail);
	}
	// written: the list again, then the site's own Trainers
	function done(first, last) {
		stale = true;
		return ask({act: "start"}).then(function (r) { set(r.bosses); draw(); say(first); var s = slot; return ask({act: "site"}).then(function () { if (s === slot && !dirty()) say(last); }); });
	}
	function set(b) { bosses = b; if (boss && !boss.extra && !boss.totem) boss = bosses.filter(function (x) { return x.who === boss.who && x.where === boss.where; })[0] || null; }
	function link(slots) { ask({act: "link", who: boss.who, where: boss.where, slots: slots}).then(function (r) { set(r.bosses); choose(boss); }).catch(fail); }
	function start(want) {
		if ($("#tb").length) return;
		$("body").append("<div id='tb' role='dialog' aria-label='Boss team builder'><div class='tb-top'><b>Boss team builder</b><span>Save writes into your game files (Citra has to be closed). A backup is made every time.</span><button type='button' data-a='close'>Close</button></div><div class='tb-body'><nav class='tb-list'></nav><div class='tb-main'><p class='tb-hello'>Loading...</p></div></div><datalist id='tb-mons'></datalist><datalist id='tb-items'></datalist><datalist id='tb-moves'></datalist></div>");
		$("html").addClass("tb-open");
		Promise.all([ask({act: "start"}), ask({act: "totems"})]).then(function (both) {
			var r = both[0]; totems = both[1].totems; W = r.words; bosses = r.bosses; byName = {items: {}, moves: {}};
			W.items.forEach(function (n, i) { if (n && !(plain(n) in byName.items)) byName.items[plain(n)] = i; }); // the first of a name is the one Pokémon hold (Z-Crystals exist twice)
			Object.keys(W.moves).forEach(function (n) { if (!(plain(W.moves[n]) in byName.moves)) byName.moves[plain(W.moves[n])] = +n; });
			var fill = function (id, names) { document.getElementById("tb-" + id).innerHTML = names.map(function (n) { return "<option value=\"" + esc(n) + "\">"; }).join(""); };
			fill("mons", W.mons.filter(function (m) { return !m.hide; }).map(function (m) { return m.name; }));
			fill("items", W.items.filter(function (n, i) { return n && byName.items[plain(n)] === i; }).sort()); fill("moves", Object.keys(W.moves).map(function (n) { return W.moves[n]; }).sort());
			var b = want && bosses.filter(function (x) { return x.slots.indexOf(want) >= 0; })[0];
			if (b) choose(b); else if (want) choose({who: "Trainer " + want, where: "Not in the boss plan", level: 0, slots: [want], names: [], was: [], maybe: [], extra: true}); else draw();
			var on = $("#tb .tb-list .on")[0]; if (on) on.scrollIntoView({block: "center"});
		}).catch(function (e) { $("#tb .tb-hello").text(e.message); });
	}
	function close() { $("#tb").remove(); $("html").removeClass("tb-open"); if (stale) { sessionStorage.setItem("remixGuideBack", slot || ""); location.hash = ""; location.reload(); return; } boss = T = null; slot = 0; if ($("#boss-guide").length) { bgRenderSide("p2"); bgScaleAll(); } }

	$(document).on("click", ".bg-build-btn", function () { start(); });
	$(document).on("click", "#tb [data-b]", function () { choose(bosses[+this.getAttribute("data-b")]); });
	$(document).on("click", "#tb [data-totem]", function () { chooseTotem(totems[+this.getAttribute("data-totem")]); });
	$(document).on("click", "#tb [data-slot]", function () { open(+this.getAttribute("data-slot")); });
	$(document).on("click", "#tb [data-link]", function () { link(this.getAttribute("data-link").split(",").map(Number)); });
	$(document).on("click", "#tb [data-a]", function (e) {
		var a = this.getAttribute("data-a"), i = +$(this).closest(".tb-form").attr("data-i"), t = T && T.trainer, m = t && t.team[i];
		e.preventDefault();
		if (a === "close") close();
		else if (a === "save") save();
		else if (a === "undo") { draft(null); if (boss.totem) openTotem(boss); else open(slot); }
		else if (a === "swap") { t.team = [t.team[0], t.team[2], t.team[1]]; t.times.reverse(); redraw(); }
		else if (a === "remove" && boss.totem) { t.team[i] = null; t.times[i - 1] = 1; redraw(); }
		else if (a === "reset" && boss.totem) { if (confirm("Put back " + boss.who + " as it was before your save of " + T.back + "? This changes the game files again.")) { say("Going back..."); ask({act: "totem reset", key: boss.key}).then(function (d) { draft(null); T = takeTotem(d); saved = JSON.stringify(T.trainer); return totemsAgain("The earlier Totem is back in the game."); }).catch(fail); } }
		else if (a === "reset") { if (confirm("Put back the team " + (T.name || boss.who) + " had before your save of " + T.back + "? This changes the game files again.")) { say("Going back..."); ask({act: "reset", slot: slot}).then(function (d) { draft(null); T = take(d); saved = JSON.stringify(T.trainer); return done("The earlier team is back in the game. Updating the boss guide...", "The earlier team is back in the game."); }).catch(fail); } }
		else if (a === "relink") { T = null; draw(); }
		else if (a === "link") { var v = $("#tb .tb-num").val().trim(); if (/[^\d,\s]/.test(v)) return say("Only numbers, with commas between them.", true); link((v.match(/\d+/g) || []).map(Number)); }
		else if (a === "bossai") { t.ai = t.doubles ? 0x1CF : 0x187; draw(true); changed(); }
		else if (a === "cap") { t.team.forEach(function (x) { x.level = boss.level; }); redraw(); }
		else if (a === "lvmoves") { var l = levelMoves(m); m.moves = [0, 1, 2, 3].map(function (k) { return l[k] || 0; }); redraw(); }
		else if (a === "remove") { t.team.splice(i, 1); redraw(); }
		else if (a === "left" || a === "right") { var to = i + (a === "left" ? -1 : 1); t.team.splice(to, 0, t.team.splice(i, 1)[0]); redraw(); }
	});
	$(document).on("change", "#tb [data-t]", function () {
		var f = this.getAttribute("data-t").split("."), t = T.trainer, v = this.value;
		if (f[0] === "doubles") { t.doubles = v === "1"; redraw(); }
		else if (f[0] === "money") t.money = this.value = Math.max(0, Math.min(255, Math.round(+v) || 0));
		else if (f[0] === "aura") t.aura = +v;
		else if (f[0] === "ai") t.ai = this.checked ? t.ai | +v : t.ai & ~+v;
		else { var n = v.trim() ? find("items", v) : 0; if (n == null) { this.classList.add("bad"); return say("There is no item called \"" + v + "\".", true); } t.items[+f[1]] = n; this.classList.remove("bad"); this.value = n ? W.items[n] : ""; }
		changed();
	});
	$(document).on("change", "#tb [data-f]", function () {
		var f = this.getAttribute("data-f").split("."), v = this.value, t = T.trainer, m = t.team[+$(this).closest(".tb-form").attr("data-i")], self = this, x;
		var wrong = function (what) { self.classList.add("bad"); say("There is no " + what + " called \"" + v + "\".", true); };
		if (f[0] === "add" || f[0] === "mon") {
			if (f[0] === "add" && !v.trim()) return;
			x = find("mons", v); if (!x) return wrong("Pokémon");
			var last = t.team[t.team.length - 1], n = {num: x.num, form: x.form, level: m ? m.level : last ? last.level : boss.totem && t.team[0] ? t.team[0].level : boss.level || 50, item: 0, gender: 0, ability: 1, nature: 0, shiny: false, ivs: {hp: 31, at: 31, df: 31, sp: 31, sa: 31, sd: 31}, evs: {hp: 0, at: 0, df: 0, sa: 0, sd: 0, sp: 0}, moves: []}, l = levelMoves(n);
			n.moves = [0, 1, 2, 3].map(function (k) { return l[k] || 0; });
			if (m) t.team[t.team.indexOf(m)] = n; else if (boss.totem) t.team[+f[1]] = n; else t.team.push(n);
		} else if (f[0] === "item") { x = v.trim() ? find("items", v) : 0; if (x == null) return wrong("item"); if (!m.item || plain(W.items[m.item]) !== plain(v)) m.item = x; }
		else if (f[0] === "move") {
			x = v.trim() ? find("moves", v) : 0; if (x == null) return wrong("move");
			if (x && m.moves.some(function (y, k) { return y === x && k !== +f[1]; })) { self.classList.add("bad"); return say(mon(m).name + " already has " + W.moves[x] + ".", true); }
			m.moves[+f[1]] = x;
		} else if (f[0] === "shiny") m.shiny = this.checked;
		else if (f[0] === "ivs" && boss.totem && !v.trim()) m.ivs[f[1]] = null;
		else if (f[0] === "evs" || f[0] === "ivs") m[f[0]][f[1]] = Math.max(0, Math.min(f[0] === "evs" ? 252 : 31, Math.round(+v) || 0));
		else if (f[0] === "level") m.level = Math.max(1, Math.min(100, Math.round(+v) || 1));
		else m[f[0]] = +v;
		setTimeout(redraw, 0); // after the click or Tab that ended the typing has landed
	});
	$(document).on("change", "#tb .bg-mega input", function () { var k = this.getAttribute("data-mega"); if (this.checked) delete bgMegaOff[k]; else bgMegaOff[k] = true; setTimeout(redraw, 0); });
	$(document).on("keydown keyup keypress", "#tb", function (e) { e.stopPropagation(); }); // the calc's own keys stay out of it
	$(window).on("resize", fit);
	var h = /^#build(?:=(\d+))?$/.exec(location.hash); // read now: the calc rewrites the address while it loads
	$(function () { // back from a save: the guide shows that fight again
		var id = +sessionStorage.getItem("remixGuideBack"); sessionStorage.removeItem("remixGuideBack"); if (!id || h) return;
		var l = Object.keys(REMIX_TRAINER_INFO).filter(function (x) { return REMIX_TRAINER_INFO[x].id === id; })[0]; if (l) setTimeout(function () { bgPickTrainer(l); }, 600);
	});
	$(function () { if (h) setTimeout(function () { start(+h[1] || 0); }, 600); });
	$(document).on("click", "[data-build]", function () { start(+this.getAttribute("data-build")); });
	return {edit: function (id) { return "<button type='button' data-build='" + id + "'>Edit this team</button>"; }, button: "<button type='button' class='btn bg-build-btn' title='Fill in a boss team and save it (only on this computer)'>Boss team builder</button>"};
})();
