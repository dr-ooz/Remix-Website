// Detailed Team Layout (Boss Guide): the enemy trainer's team, then your team, as big cards under the calc
// (same width as the 3 calc columns; the small team boxes stay). Header toggle "Detailed Team Layout".
// Each layout is drawn at a fixed design width (like the boss-guide sheet) and scaled to fit.
// Data: SETDEX_SM (trainer sets) + REMIX_TRAINER_INFO / REMIX_MOVE_BLURBS / REMIX_ITEM_DESCS...
// from remix_guide_data.js (tools/build_remix_trainers.js).
// Move BP shown = what the switch-in AI sees (REMIX_MOVE_AI_BP), with a * when hits/crit change it (no underline).
// Art: img/art/<id>.webp (tools/import_art.py) -> img/art/dream (tools/build_dream_art.py) -> PokemonDB dream-world ("vector") art -> minisprite.
// Edit mode (only on localhost or with ?edit=1 in the URL): type in any cell, resize text/art/item icon,
// Alt+drag any part to move it on every card, drag moves to reorder them. Edits are kept
// in this browser (localStorage remixGuideEdits); "Save to file" downloads guide_edits.json -> put it in
// remix-data/ and rebuild to make them permanent.
// Public view: no trainer teams at all, just the message (remix_view.js)
var BG_PUB = typeof RemixView === "undefined" || RemixView.pub;
if (BG_PUB) {
	// item texts follow the reveals too (remix_view.js)
	[REMIX_ITEM_DESCS, REMIX_ITEM_SUMMARIES].forEach(function (t) { for (var it in t) t[it] = RemixView.itemText(it, t[it]); });
	for (var bgIt in typeof REMIX_SIGNATURE_ITEMS === "undefined" ? {} : REMIX_SIGNATURE_ITEMS)
		REMIX_SIGNATURE_ITEMS[bgIt].holders = REMIX_SIGNATURE_ITEMS[bgIt].holders.filter(function (h) { return !RemixView.masked(h); });
	REMIX_TRAINER_INFO = {};
	if (typeof REMIX_GUIDE_EDITS !== "undefined") REMIX_GUIDE_EDITS = {};
}
var remixDetailed = true; // always on: the old toggle is gone (the Boss Guide header has its own Hide button)
var bgEditing = false, bgSelected = null;
var BG_CAN_EDIT = !BG_PUB && (/^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname) || /[?&]edit=1/.test(location.search));
var bgShowMine = true;
try { bgShowMine = localStorage.getItem("remixGuideMine") !== "0"; } catch (e) {}
$(document).on("click", "#bg-row .bg-mine-toggle", function () {
	bgShowMine = !bgShowMine;
	try { localStorage.setItem("remixGuideMine", bgShowMine ? "1" : "0"); } catch (e) {}
	remixRenderBossGuide();
});
var BG_DESIGN_W = 1620; // px width the layout is designed at (3 cards across, like the sheet)

// Type colors (.bg-t-<Type> classes) come from js/remix_type_colors.js.
var BG_STATS = [["hp", "HP"], ["at", "Atk"], ["df", "Def"], ["sa", "Sp. A"], ["sd", "Sp. D"], ["sp", "Spe"]];
var BG_EV_NAMES = {hp: "HP", at: "Atk", df: "Def", sa: "Sp. Atk", sd: "Sp. Def", sp: "Speed"};

function bgId(s) { return String(s || "").normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, ""); }
function bgEsc(s) {
	return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
		return {"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c];
	});
}

// ---- edits (baked file + this browser) ----
var bgEdits = {};
try { bgEdits = JSON.parse(localStorage.getItem("remixGuideEdits") || "{}"); } catch (e) {}
function bgAllEdits() { return typeof REMIX_GUIDE_EDITS !== "undefined" ? REMIX_GUIDE_EDITS : {}; }
function bgEdit(k) { return $.extend({}, bgAllEdits()[k] || {}, bgEdits[k] || {}); }
function bgSaveEdits() { try { localStorage.setItem("remixGuideEdits", JSON.stringify(bgEdits)); } catch (e) {} }
function bgSetEdit(k, field, val) {
	bgEdits[k] = bgEdits[k] || {};
	if (val == null || val === "") delete bgEdits[k][field]; else bgEdits[k][field] = val;
	bgSaveEdits();
}
// Editable text cell. fit = shrink to one line. data-tk = its part name (for Alt+drag positioning).
function bgEd(tag, cls, key, text, fit) {
	var e = bgEdit(key), t = e.t != null ? e.t : text;
	return "<" + tag + " class='bg-ed " + cls + (fit ? " bg-fit" : "") + "' data-tk='" + cls.split(" ")[0] + "' data-ek='" +
		bgEsc(key) + "' data-def='" + bgEsc(text) + "'" + (e.fs ? " data-fs='" + e.fs + "' style='font-size:" + e.fs + "px'" : "") + ">" +
		bgEsc(t) + "</" + tag + ">";
}

// Template edits ("tpl:<part>": dx/dy offset, size) apply to that part on every card
function bgTplStyle() {
	var all = $.extend({}, bgAllEdits(), bgEdits), css = "";
	Object.keys(all).forEach(function (k) {
		if (k.indexOf("tpl:") !== 0) return;
		var e = bgEdit(k), part = k.slice(4).replace(/[^\w-]/g, "");
		if (e.dx || e.dy) css += "#bg-row ." + part + "{position:relative;left:" + (e.dx || 0) + "px;top:" + (e.dy || 0) + "px}\n";
		if (e.fs && part === "bg-itemicon") css += "#bg-row .bg-itemicon{width:" + e.fs + "px;height:" + e.fs + "px}\n";
	});
	$("#bg-tpl-style").text(css);
}

// ---- stat colors: the site-wide palette in remix_stat_colors.js (finalized, no in-page editor) ----
function bgStatColor(v) { return remixStatColor(v); }

function bgEvText(evs) {
	var parts = [], max = [];
	BG_STATS.forEach(function (st) {
		var v = evs && evs[st[0]] || 0;
		if (v >= 252) max.push(BG_EV_NAMES[st[0]]);
		else if (v) parts.push(v + " " + BG_EV_NAMES[st[0]]);
	});
	if (max.length) parts.unshift("Max " + max.join("/"));
	var text = parts.join(", ") || "No EVs";
	if (parts.length <= 2 && text.length <= 28) return text;
	// long or uneven spreads: short stat names and slashes, so they still fit (and wrap if needed)
	var sp = [], smax = [];
	BG_STATS.forEach(function (st) {
		var v = evs && evs[st[0]] || 0;
		if (v >= 252) smax.push(BG_EV_SHORT[st[0]]);
		else if (v) sp.push(v + " " + BG_EV_SHORT[st[0]]);
	});
	if (smax.length) sp.unshift("Max " + smax.join("/"));
	if (sp.length <= 3) return sp.join(" / ");
	// 4+ parts: two even rows (e.g. 3 + 3), each shrunk to fit the cell's width
	var half = Math.ceil(sp.length / 2);
	return sp.slice(0, half).join(" / ") + String.fromCharCode(10) + sp.slice(half).join(" / ");
}
var BG_EV_SHORT = {hp: "HP", at: "Atk", df: "Def", sa: "Sp. A", sd: "Sp. D", sp: "Spe"};

// What each nature does (shown when hovering the nature)
var BG_NATURES = {
	Lonely: ["Atk", "Def"], Brave: ["Atk", "Spe"], Adamant: ["Atk", "Sp. Atk"], Naughty: ["Atk", "Sp. Def"],
	Bold: ["Def", "Atk"], Relaxed: ["Def", "Spe"], Impish: ["Def", "Sp. Atk"], Lax: ["Def", "Sp. Def"],
	Timid: ["Spe", "Atk"], Hasty: ["Spe", "Def"], Jolly: ["Spe", "Sp. Atk"], Naive: ["Spe", "Sp. Def"],
	Modest: ["Sp. Atk", "Atk"], Mild: ["Sp. Atk", "Def"], Quiet: ["Sp. Atk", "Spe"], Rash: ["Sp. Atk", "Sp. Def"],
	Calm: ["Sp. Def", "Atk"], Gentle: ["Sp. Def", "Def"], Sassy: ["Sp. Def", "Spe"], Careful: ["Sp. Def", "Sp. Atk"]
};
function bgNatureTip(n) {
	var e = BG_NATURES[n];
	return e ? n + ": +10% " + e[0] + ", -10% " + e[1] : (n || "Hardy") + ": no stat changes";
}

// pokemondb names its art differently for these (base forms with a form name, renamed Remix mons
// that kept the original look); Totems use their normal form's art
var BG_ART_SLUG = {
	"lycanroc": "lycanroc-midday", "oricorio": "oricorio-baile", "meowstic-f": "meowstic-female", "nidoran": "nidoran-m",
	"drugtrio": "dugtrio", "drumtrio": "dugtrio-alolan", "burmy-sand": "burmy-sandy", "wormadam-sand": "wormadam-sandy",
	"silvally": "silvally-normal", "greninja-mega": "greninja-ash", // Remix calls Ash-Greninja a Mega
	// Kanto Grimer / Muk / Raichu are Grahamer / S'Muk / Gorochu; the plain names are the Alolan forms now
	"grahamer": "grimer", "smuk": "muk", "gorochu": "raichu", "grimer": "grimer-alolan", "muk": "muk-alolan", "raichu": "raichu-alolan"
};
// ---- Player art: on their own team anyone can shuffle through a Pokemon's original artworks (REMIX_DREAM), or
// use an image from their computer. Kept only in this browser: remixPlayerArt = species -> small data URL,
// remixPlayerTeam.artpick = species -> the artwork number shown ("" = the usual one).
var bgSideNow = "p2", bgPlayerArt = {};
try { bgPlayerArt = JSON.parse(localStorage.getItem("remixPlayerArt") || "{}") || {}; } catch (e) {}
// the Poke Ball your Pokemon is in (imported from RemixHex), in the art's bottom left corner; the "Show Poké Balls" checkbox hides them
function plBallHtml(set) {
	if (bgSideNow !== "p1" || plData.balls === false || !set || !set.ball) return "";
	var icon = remixItemIcon(set.ball); if (!icon) return "";
	return "<img class='pl-ball' src='" + icon + "' alt='' draggable='false' title='" + bgEsc(set.ball) + "'>";
}
// shiny art (img/art/shiny, tools/import_shiny_art.py): on if the imported Pokémon is shiny, the star in the art's corner switches it
function plShinyId(species) {
	if (typeof REMIX_SHINY_ART === "undefined") return "";
	var id = bgId(species.replace(/-Totem$/, "")), old = typeof REMIX_OLD_NAME_SEARCH !== "undefined" && REMIX_OLD_NAME_SEARCH[species] ? bgId(REMIX_OLD_NAME_SEARCH[species]) : "";
	return REMIX_SHINY_ART.indexOf(id) !== -1 ? id : old && REMIX_SHINY_ART.indexOf(old) !== -1 ? old : "";
}
function plShinyOn(species, set) { return !!(bgSideNow === "p1" && plShinyId(species) && plGet("shiny", species, !!(set && set.shiny))); }
function plShinyBtn(species, set) {
	if (bgSideNow !== "p1" || !plShinyId(species) || plArtShown(species) === "own") return "";
	var on = plShinyOn(species, set), was = !!(set && set.shiny) || plGet("shiny", species, null) !== null;
	if (!on && !was) return ""; // only shiny art has a sparkle (Dooz 12-30); one that was just switched off keeps a faint one while you point at it, so you can switch it back
	return "<button type='button' class='pl-shiny" + (on ? " pl-shiny-on" : "") + "' data-sp='" + bgEsc(species) + "' aria-pressed='" + on + "' title='" + (on ? "Show the normal colors" : "Show it shiny") + "' aria-label='Shiny'>" +
		"<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M10 3l1.900 6.100L18 11l-6.100 1.900L10 19l-1.900-6.100L2 11l6.100-1.900zM18.500 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1z'/></svg></button>";
}
$(document).on("click", "#bg-row .pl-shiny", function (ev) {
	ev.stopPropagation(); ev.preventDefault();
	plSet("shiny", this.getAttribute("data-sp"), this.getAttribute("aria-pressed") !== "true");
	bgRenderSide("p1"); bgScaleAll();
});
var PL_FLIP_SVG = "<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M12 3v18M9 6L3 18h6zM15 6l6 12h-6z'/></svg>";
// mirrored art, only in the player's own layout (kept in this browser)
function plFlipBtn(species) {
	if (bgSideNow !== "p1") return "";
	var on = !!plGet("flip", species, false);
	return "<button type='button' class='pl-artmove' aria-label='Move this Pokémon' title='Move this Pokémon'><svg viewBox='0 0 24 24' aria-hidden='true'><path d='M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3'/></svg></button><button type='button' class='pl-artflip' data-sp='" + bgEsc(species) + "' aria-pressed='" + on + "' aria-label='Flip the art' title='" + (on ? "Turn it back around" : "Make it face the other way") + "'>" + PL_FLIP_SVG + "</button>";
}
$(document).on("click", "#bg-row .pl-artflip:not(.bg-bossflip)", function (ev) {
	ev.stopPropagation(); ev.preventDefault();
	plSet("flip", this.getAttribute("data-sp"), this.getAttribute("aria-pressed") !== "true");
	bgRenderSide("p1"); bgScaleAll();
});
// a boss's Pokémon facing the other way: button only in edit mode, kept with the other edits (per fight)
function bgBossFlip(label, species, html) {
	if (bgSideNow === "p1") return html;
	var k = "fx:" + label + ":" + species, on = !!bgEdit(k).v;
	return (on ? html.replace("class='bg-art", "class='bg-flip bg-art") : html) + (bgEditing ? "<button type='button' class='pl-artflip bg-bossflip' data-fx='" + bgEsc(k) + "' aria-pressed='" + on + "' aria-label='Flip the art' title='Make it face the other way in this fight'>" + PL_FLIP_SVG + "</button>" : "");
}
$(document).on("click", "#bg-row .bg-bossflip", function (ev) {
	ev.stopImmediatePropagation(); ev.preventDefault();
	bgSetEdit(this.getAttribute("data-fx"), "v", this.getAttribute("aria-pressed") !== "true");
	bgRenderSide("p2"); bgScaleAll();
});
function plFlipped(species, html) { return bgSideNow === "p1" && plGet("flip", species, false) ? html.replace("class='bg-art", "class='pl-flip bg-art") : html; }
function bgArtSwapBtns(species) {
	if (bgSideNow !== "p1") return "";
	var more = plArtStops(species).length > 1;
	return "<button type='button' class='pl-artswap' data-sp='" + bgEsc(species) + "' title='" +
		(more ? "Click: shuffle the art. Right click: use your own image" : "Click: use your own image") + " (only you see it)'>&#8644;</button>" +
		(bgPlayerArt[species] || plGet("artpick", species, "") ? "<button type='button' class='pl-artreset' data-sp='" + bgEsc(species) + "' title='" +
			(plArtShown(species) === "own" ? "Remove your image" : "Back to the normal art") + "'>&#8634;</button>" : "");
}
// what a click goes through: the usual art (""), the other artworks, then the player's own image if there is one
function plArtStops(species) {
	var d = bgDream(species), stops = [""].concat(d ? d.slice(2) : []);
	if (bgPlayerArt[species]) stops.push("own");
	return stops;
}
function plArtShown(species) {
	var pick = plGet("artpick", species, null);
	if (pick === null) pick = bgPlayerArt[species] ? "own" : "";
	return plArtStops(species).indexOf(pick) === -1 ? "" : pick;
}
// a Pokemon's original artworks, [file, usual number, other numbers...]; never for one with its own Remix art
function bgDream(species) {
	return typeof REMIX_DREAM !== "undefined" && REMIX_DREAM[bgId(species.replace(/-Totem$/, ""))] || null;
}
$(document).on("click", "#bg-row .pl-artswap", function (ev) {
	ev.stopPropagation(); ev.preventDefault();
	var sp = this.getAttribute("data-sp"), stops = plArtStops(sp);
	if (stops.length < 2) { plArtUpload(sp); return; }
	plSet("artpick", sp, stops[(stops.indexOf(plArtShown(sp)) + 1) % stops.length]);
	bgRenderSide("p1"); bgScaleAll();
});
$(document).on("contextmenu", "#bg-row .pl-artswap", function (ev) {
	ev.stopPropagation(); ev.preventDefault();
	plArtUpload(this.getAttribute("data-sp"));
});
function plArtUpload(sp) {
	var input = $("<input type='file' accept='image/*' style='display:none'>").appendTo("body");
	input.on("change", function () {
		var file = this.files && this.files[0];
		input.remove();
		if (!file) return;
		var img = new Image(), url = URL.createObjectURL(file);
		img.onload = function () {
			// shrink to at most 480px so it fits in browser storage
			var k = Math.min(1, 480 / Math.max(img.width, img.height)), cv = document.createElement("canvas");
			cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
			cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
			URL.revokeObjectURL(url);
			var before = bgPlayerArt[sp];
			bgPlayerArt[sp] = cv.toDataURL("image/webp", 0.9);
			try { localStorage.setItem("remixPlayerArt", JSON.stringify(bgPlayerArt)); plSet("artpick", sp, "own"); }
			catch (e) { if (before) bgPlayerArt[sp] = before; else delete bgPlayerArt[sp]; alert("That image is too big to keep in your browser. Try a smaller one."); }
			bgRenderSide("p1"); bgScaleAll();
		};
		img.src = url;
	});
	input[0].click();
}
$(document).on("click", "#bg-row .pl-artreset", function (ev) {
	ev.stopPropagation(); ev.preventDefault();
	var sp = this.getAttribute("data-sp");
	// removes the player's image only while it is the one shown; otherwise just goes back to the usual art
	if (plArtShown(sp) === "own") delete bgPlayerArt[sp];
	plSet("artpick", sp, "");
	try { localStorage.setItem("remixPlayerArt", JSON.stringify(bgPlayerArt)); } catch (e) {}
	bgRenderSide("p1"); bgScaleAll();
});

function bgArt(species, set) {
	var shown = bgSideNow === "p1" ? plArtShown(species) : "";
	if (shown === "own") {
		var pe = bgEdit("art:" + species);
		return plFlipped(species, "<img class='bg-art pl-custom-art' src='" + bgPlayerArt[species] + "' alt='' draggable='false'" +
			(pe.fs ? " style='height:" + pe.fs + "px;max-height:none'" : "") + ">") + bgArtSwapBtns(species) + plFlipBtn(species);
	}
	return plFlipped(species, bgArtStock(species, shown, plShinyOn(species, set))) + bgArtSwapBtns(species) + plFlipBtn(species) + plShinyBtn(species, set);
}
function bgArtStock(species, number, shiny) {
	var id = bgId(species), list = typeof REMIX_ART !== "undefined" ? REMIX_ART : [];
	var mini = "./img/pokesprite/" + remixSpriteFile(species) + ".png";
	var slug = species.toLowerCase().normalize("NFD").replace(/[^a-z0-9 -]/g, "").replace(/ +/g, "-").replace(/-totem$/, "").replace(/-alola$/, "-alolan");
	slug = BG_ART_SLUG[slug] || slug;
	var urls = ["https://img.pokemondb.net/artwork/vector/large/" + slug + ".png",
		"https://img.pokemondb.net/artwork/vector/" + slug + ".png", mini];
	// local art: under the Pokemon's name, or its original name if Remix renamed it (Meloetta-Techno -> meloetta)
	var old = typeof REMIX_OLD_NAME_SEARCH !== "undefined" && REMIX_OLD_NAME_SEARCH[species] ? bgId(REMIX_OLD_NAME_SEARCH[species]) : "";
	if (list.indexOf(id) !== -1) urls.unshift("./img/art/" + id + ".webp");
	else if (old && list.indexOf(old) !== -1) urls.unshift("./img/art/" + old + ".webp");
	else { var d = bgDream(species); if (d) urls.unshift("./img/art/dream/" + d[0] + "-" + (number || d[1]) + ".webp"); }
	if (shiny) urls.unshift("./img/art/shiny/" + plShinyId(species) + ".webp");
	var e = bgEdit("art:" + species);
	return "<img class='bg-art' data-tk='bg-art' data-ek='art:" + bgEsc(species) + "' src='" + bgEsc(urls[0]) + "' data-fb='" +
		bgEsc(urls.slice(1).join("|")) + "' onerror='bgArtFail(this)' alt='' draggable='false'" +
		(e.fs ? " style='height:" + e.fs + "px;max-height:none'" : "") + ">";
}
function bgArtFail(img) {
	var fb = (img.getAttribute("data-fb") || "").split("|").filter(Boolean);
	if (!fb.length) { img.onerror = null; return; }
	img.setAttribute("data-fb", fb.slice(1).join("|"));
	if (fb[0].indexOf("pokesprite") !== -1) img.classList.add("bg-mini");
	img.src = fb[0];
}

// Stat bars in their own box under the nature row (same gradient bars as the sidebar). The box's
// top is 150, or the team's highest stat when one is higher (set per team in bgRenderSide). No BST.
// Bar scale: the box top is the team's highest stat (up to 150); a Pokemon with a stat over 150 uses its own.
function bgMonTop(bs) {
	var own = 0;
	BG_STATS.forEach(function (st) { if (bs && bs[st[0]] > own) own = bs[st[0]]; });
	return own > 150 ? own : Math.max(1, Math.min(150, bgTeamTop || 150));
}
var bgTeamTop = 150;
function bgSetTeamTop(cards) {
	bgTeamTop = 0;
	cards.forEach(function (c) {
		var bs = (pokedex[bgShown(c.species, c.label, c.set).species] || {}).bs || {};
		BG_STATS.forEach(function (st) { if ((bs[st[0]] || 0) > bgTeamTop) bgTeamTop = bs[st[0]]; });
	});
	bgTeamTop = Math.min(150, bgTeamTop || 150);
}

// Abilities that boost certain moves: the ability name is underlined, and so are (in italics) the
// boosted moves. Read from the game's own move flags, the same ones the calc uses.
var BG_FLAG_BOOSTS = {
	"Mega Launcher": "isPulse", "Strong Jaw": "isBite", "Iron Fist": "isPunch", "Sharpness": "isSlicing",
	"Amplifier": "isSound", "Wind Rider": "isWind", "Showstopper": "showstopper"
};
function bgFlag(m, flag) { return !!(m[flag] || (m.remix && m.remix[flag])); }

// Is this move boosted by this ability? The flags above, plus rules read from the move's own data.
function bgAbilityBoosts(ability, mv) {
	var m = moves[mv] || {};
	if (!m.bp || m.category === "Status") return false;
	if (BG_FLAG_BOOSTS[ability]) return bgFlag(m, BG_FLAG_BOOSTS[ability]);
	switch (ability) {
	case "Technician": return m.bp <= 60;
	case "Tough Claws": return !!m.makesContact;
	case "Sheer Force": return !!m.secondaries;
	case "Reckless": return !!(m.recoil || m.hasCrashDamage);
	case "Bloodbath": return m.type === "Water" || bgFlag(m, "isBite");
	case "Ectoplasm": return m.type === "Poison";
	}
	return false;
}
var BG_RULE_BOOSTS = {"Technician": 1, "Tough Claws": 1, "Sheer Force": 1, "Reckless": 1, "Bloodbath": 1, "Ectoplasm": 1};

// Z-crystals and the berries that weaken a super-effective hit: item name bold, in its type's color.
var BG_ITEM_TYPES = {
	Normalium: "Normal", Firium: "Fire", Waterium: "Water", Electrium: "Electric", Grassium: "Grass", Icium: "Ice",
	Fightinium: "Fighting", Poisonium: "Poison", Groundium: "Ground", Flyinium: "Flying", Psychium: "Psychic",
	Buginium: "Bug", Rockium: "Rock", Ghostium: "Ghost", Dragonium: "Dragon", Darkinium: "Dark", Steelium: "Steel", Fairium: "Fairy",
	Chilan: "Normal", Occa: "Fire", Passho: "Water", Wacan: "Electric", Rindo: "Grass", Yache: "Ice", Chople: "Fighting",
	Kebia: "Poison", Shuca: "Ground", Coba: "Flying", Payapa: "Psychic", Tanga: "Bug", Charti: "Rock", Kasib: "Ghost",
	Haban: "Dragon", Colbur: "Dark", Babiri: "Steel", Roseli: "Fairy"
};
// "#1. Blastoise (Mega)": base name plus the form small and in italics, like the sidebar
function bgNameHtml(n, label, species) {
	var key = "nm:" + label + ":" + species, plain = "#" + n + ". " + species, html = bgEd("div", "bg-name", key, plain, true);
	var base = (pokedex[species] || {}).baseSpecies;
	if (bgEdit(key).t != null || !base || base === species || species.indexOf(base + "-") !== 0) return html;
	var form = species.slice(base.length + 1).replace(/-/g, " ");
	return html.replace(">" + bgEsc(plain) + "<", ">" + bgEsc("#" + n + ". " + base) + " <span class='bg-form'>(" + bgEsc(form) + ")</span><");
}

function bgItemName(item) {
	var name = item || "", w = name.split(" ")[0];
	var t = (/ Z$/.test(name) || / Berry$/.test(name)) && BG_ITEM_TYPES[w];
	var html = bgEd("span", "bg-itname" + (t ? " bg-ittyped" : ""), "it:" + name, name || "No item", true);
	return t && typeof REMIX_TYPE_COLORS !== "undefined" ? html.replace("<span ", "<span style='color:" + REMIX_TYPE_COLORS[t] + "' ") : html;
}
function bgBars(bs, top) {
	if (!bs) return "";
	return "<div class='bg-bars'>" + BG_STATS.map(function (st) {
		var v = bs[st[0]] || 0, c = bgStatColor(v);
		return "<div class='bg-bar' title='" + st[1] + "'><div class='bg-barfill' style='height:" + (Math.min(v, top) / top * 100) +
			"%;background:" + bgShade(c) + ";box-shadow:inset 0 3px 0 " + c + "'></div><span>" + v + "</span></div>";
	}).join("") + "</div>";
}

// Bar fill (same as the sidebar): a darker full-saturation shade at the bottom, the mid shade at
// 35% up, the full stat color from 87% up.
function bgShade(c) {
	return "linear-gradient(to top, " + bgShadeDark(c, 0.61) + " 0%, " + bgShadeDark(c) + " 35%, " + c + " 87%)";
}
function bgShadeDark(c, f) {
	f = f || 0.72;
	var n = parseInt(c.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
	var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, s = 0;
	if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
	l *= f; s = d ? 1 : 0;
	var cc = (1 - Math.abs(2 * l - 1)) * s, x = cc * (1 - Math.abs((h / 60) % 2 - 1)), m = l - cc / 2;
	var rgb = h < 60 ? [cc, x, 0] : h < 120 ? [x, cc, 0] : h < 180 ? [0, cc, x] : h < 240 ? [0, x, cc] : h < 300 ? [x, 0, cc] : [cc, 0, x];
	return "#" + rgb.map(function (v) { return ("0" + Math.round((v + m) * 255).toString(16)).slice(-2); }).join("");
}

// The type a move really has for this set, worked out by the calc's own engine, so Revelation Dance
// (the user's primary type), -ate abilities and other Remix type changes show the right color.
var bgMoveTypeCache = {};
function bgMoveType(species, set, mv, fallback) {
	var key = species + "|" + (set.ability || "") + "|" + (set.item || "") + "|" + mv;
	if (key in bgMoveTypeCache) return bgMoveTypeCache[key];
	var type = fallback;
	try {
		var atk = new calc.Pokemon(gen, species, {ability: set.ability, item: set.item, nature: set.nature, level: 50});
		var def = new calc.Pokemon(gen, "Mew", {level: 50});
		var r = calc.calculate(gen, atk, def, new calc.Move(gen, mv), new calc.Field());
		if (r && r.move && r.move.type && r.move.type !== "???") type = r.move.type;
	} catch (e) {}
	return (bgMoveTypeCache[key] = type);
}

// a long Z-move name splits into two lines at the space nearest its middle ("Supersonic / Skystrike")
function bgZLines(name) {
	if (name.length <= 14 || name.indexOf(" ") === -1) return name;
	var mid = name.length / 2, best = -1;
	for (var i = 0; i < name.length; i++) if (name[i] === " " && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
	return name.slice(0, best) + String.fromCharCode(10) + name.slice(best + 1);
}

// ---- Z-crystals: show any eligible move as its Z-move (checkbox on the move, or all at once on the crystal) ----
var bgZOn = {};  // "label|species|slot" -> true while shown as a Z-move (this page view only)
var BG_GENERIC_Z = ["Breakneck Blitz", "All-Out Pummeling", "Supersonic Skystrike", "Acid Downpour", "Tectonic Rage",
	"Continental Crush", "Savage Spin-Out", "Never-Ending Nightmare", "Corkscrew Crash", "Inferno Overdrive", "Hydro Vortex",
	"Bloom Doom", "Gigavolt Havoc", "Shattered Psyche", "Subzero Slammer", "Devastating Drake", "Black Hole Eclipse", "Twinkle Tackle"];
// Remix items that work as Z-crystals: Gift Bag (Delibird: any Z-crystal, + Z-Celebrate), Clanging Scale
// (Kommo-o line: Drakonic Wave -> Clangorous Soulblaze), Light Ball (Pikachu: Catastropika)
var BG_SIG_Z = {
	"Gift Bag": {species: /^Delibird/, any: true},
	"Clanging Scale": {species: /^(Jangmo-o|Hakamo-o|Kommo-o)/, moves: {"Drakonic Wave": "Clangorous Soulblaze"}},
	"Light Ball": {species: /^Pikachu/, moves: {"Volt Tackle": "Catastropika"}}
};
var BG_TYPE_Z = {};
Object.keys(BG_ITEM_TYPES).forEach(function (w) { if (/ium$/.test(w)) BG_TYPE_Z[BG_ITEM_TYPES[w]] = w + " Z"; });
function bgZBlurb(name) { return (REMIX_MOVE_BLURBS[name] || "").replace(/^(\d+|Varies) BP(, | \| |$)/, "").replace(/^\| /, ""); }
function bgZMove(species, set, mv, type) {
	var item = set.item || "", sz = BG_SIG_Z[item];
	if (sz) {
		if (!sz.species.test(species)) return null;
		if (sz.moves) {
			var zn = sz.moves[mv];
			if (!zn) return null;
			var ai = REMIX_MOVE_AI_BP[zn];
			return {name: zn, bp: ai ? ai[1] : ((moves[zn] || {}).bp || 0), note: bgZBlurb(zn)};
		}
		// any type: use that type's crystal
		var md0 = moves[mv] || {}, mt = md0.type || type;
		if (md0.category === "Status") return bgZStatus(mv);
		return bgZMove(species, $.extend({}, set, {item: BG_TYPE_Z[type] || BG_TYPE_Z[mt]}), mv, type);
	}
	if (!/ Z$/.test(item)) return null;
	var md = moves[mv] || {}, crystalType = BG_ITEM_TYPES[item.split(" ")[0]];
	try {
		var z = new calc.Move(gen, mv, {useZ: true, item: item, species: species, ability: set.ability});
		// a type crystal (Groundium Z) only powers moves of its type; a signature crystal only its own Z-move
		var fits = crystalType ? crystalType === type : z && BG_GENERIC_Z.indexOf(z.name) === -1;
		if (fits && z && z.name && z.name !== mv && z.bp) {
			var blurb = (REMIX_MOVE_BLURBS[z.name] || "").replace(/^(\d+|Varies) BP(, | \| |$)/, "").replace(/^\| /, "");
			return {name: z.name, bp: z.bp, note: blurb};
		}
	} catch (e) {}
	// status moves: a Z-crystal of the move's type gives the move's Z-Effect
	var ztype = BG_ITEM_TYPES[item.split(" ")[0]];
	if (md.category === "Status" && ztype && ztype === (md.type || type)) return bgZStatus(mv);
	return null;
}
function bgZStatus(mv) {
	var desc = REMIX_MOVE_DESCS[mv] || "", m = desc.match(/Z[- ]?(?:Effect|Power|Move)?:?\s*(.+?)\.?$/i);
	return {name: "Z-" + mv, bp: 0, note: m ? "Z-Effect: " + m[1] : "Z-Effect"};
}
function bgZAllBox(species, label, set) {
	if (!/ Z$/.test(set.item || "") && !BG_SIG_Z[set.item]) return "";
	var slots = [0, 1, 2, 3].filter(function (i) { var mv = (set.moves || [])[i]; return mv && bgZMove(species, set, mv, (moves[mv] || {}).type); });
	if (!slots.length) return "";
	var all = slots.every(function (i) { return bgZOn[label + "|" + species + "|" + i]; });
	return "<label class='bg-zall" + (BG_SIG_Z[set.item] ? " bg-zall-side" : "") + "' title='Show all eligible moves as Z-moves'><input type='checkbox' data-zall='" + bgEsc(label + "|" + species) +
		"' data-slots='" + slots.join(",") + "'" + (all ? " checked" : "") + ">All Z</label>";
}
$(document).on("click", "#bg-row .bg-zchk, #bg-row .bg-zall", function (e) { e.stopPropagation(); });
$(document).on("change", "#bg-row .bg-zchk input", function () {
	var k = this.getAttribute("data-z");
	if (this.checked) bgZOn[k] = true; else delete bgZOn[k];
	remixRenderBossGuide();
});
$(document).on("change", "#bg-row .bg-zall input[data-zall]", function () {
	var base = this.getAttribute("data-zall"), on = this.checked;
	this.getAttribute("data-slots").split(",").forEach(function (i) { if (on) bgZOn[base + "|" + i] = true; else delete bgZOn[base + "|" + i]; });
	remixRenderBossGuide();
});

// ---- Mega Evolution: a Pokemon holding its Mega Stone shows as its Mega (ability, types, stats, art, move types);
// the "Mega" checkbox turns that off to see the normal form. On by default, this page view only. ----
var bgMegaOff = {};  // "label|species" -> true while shown as the normal form
var BG_SIG_MEGA = {"Treasure Chest": "Persian", "Frosty Spoon": "Alakazam", "Dragon Scale": "Dragonite", "Chipped Tooth": "Kingler"};
function bgMegaForm(species, item) {
	if (!item || /-Mega/.test(species)) return null;
	var form = species + "-Mega", xy = / ([XY])$/.exec(item);
	if (item === "Mega Shard" || item === "Mega Prism") {
		// Shard: under 575 BST, Prism: 575 and up
		var bs = (pokedex[species] || {}).bs, bst = 0;
		BG_STATS.forEach(function (st) { bst += bs && bs[st[0]] || 0; });
		if ((bst >= 575) !== (item === "Mega Prism")) return null;
	} else if (BG_SIG_MEGA[item] !== species && ((calc.MEGA_STONES || {})[item] !== species)) return null;
	if (xy && pokedex[form + "-" + xy[1]]) return form + "-" + xy[1];
	return pokedex[form] && !(xy && xy[1] === "X") ? form : null;
}
// What a card shows: {species, set, mega (its Mega form, if it has one), on}
function bgShown(species, label, set) {
	var mega = bgMegaForm(species, set.item), on = !!mega && !bgMegaOff[label + "|" + species];
	if (!on) return {species: species, set: set, mega: mega, on: false};
	var slots = typeof REMIX_MEGA_ABILITIES !== "undefined" && REMIX_MEGA_ABILITIES[mega], ab = remixBlankAbility(mega);
	if (!ab && slots) ab = slots[1][Math.max(0, slots[0].indexOf(set.ability))];
	return {species: mega, set: $.extend({}, set, {ability: ab || set.ability}), mega: mega, on: true};
}
function bgMegaBox(species, label, shown, cls) {
	if (!shown.mega) return "";
	return "<label class='bg-zall bg-mega " + (cls || "") + "' title='Show it Mega Evolved (off: before it Mega Evolves)'><input type='checkbox' data-mega='" +
		bgEsc(label + "|" + species) + "'" + (shown.on ? " checked" : "") + ">" + (cls ? "Mega" : "") + "</label>"; // beside the stone's icon: just the box
}
$(document).on("change", "#bg-row .bg-mega input", function () {
	var k = this.getAttribute("data-mega");
	if (this.checked) delete bgMegaOff[k]; else bgMegaOff[k] = true;
	remixRenderBossGuide();
});

// Display order of a set's 4 moves (drag to reorder in edit mode)
function bgMoveOrder(key) {
	var o = bgEdit(key).v;
	return Array.isArray(o) && o.length === 4 ? o : [0, 1, 2, 3];
}

// The note under a move name, as a list of "effects" joined by " | " (the fit pass lays them out on two lines).
// The BP beside the name is the switch-in AI's power (hits x crit); the first effect explains it:
//  - variable multi-hit (2-5, 1-3): "*30 BP, 2-5 Hits" (and the name's BP gets a *)
//  - fixed multi-hit: "35 BP, Hits 2x"; always-crit: "*60 BP+Crit"
// Then the blurb's effects, tidied: stats changed together are grouped (Atk/Acc), an attacking move's own
// +1 reads "Boosts Atk/Acc", "2-Turn" -> "2 Turns", sleep says how long, and in Doubles spread moves are marked.
var BG_STAT_RE = "(?:Atk|Def|Sp[.] Atk|Sp[.] Def|Spe|Acc|Eva)";
function bgMoveEffects(mv, blurb, doubles) {
	var md = moves[mv] || {}, attacking = md.category && md.category !== "Status" && md.bp;
	var out = [];
	blurb.split(/, | \| /).forEach(function (x) {
		x = x.trim();
		if (!x) return;
		// a bare stat after a stat change joins it: "+1 Atk, Acc" -> "+1 Atk/Acc"
		if (new RegExp("^" + BG_STAT_RE + "$").test(x) && out.length && new RegExp(BG_STAT_RE + "$").test(out[out.length - 1])) {
			out[out.length - 1] += "/" + x; return;
		}
		out.push(x);
	});
	out = out.map(function (x) {
		x = x.replace(/\b(\d+)-Turn\b/, "$1 Turns").replace(/^([+-]\d) Priority$/, "$1 Prio").replace(/^Turn 1 Only$/, "T1 Only");
		if (/^Sleep$/i.test(x)) return "2 Turn Sleep";
		if (/^(ALWAYS|\d+%) Sleep$/i.test(x)) return x + " (2 Turns)";
		var m = new RegExp("^((?:ALWAYS |[0-9]+% )?)[+]([0-9]) (" + BG_STAT_RE + "(?:/" + BG_STAT_RE + ")*|All Stats)$").exec(x);
		if (m && attacking) return m[1] + "Boosts " + m[3] + (m[2] !== "1" ? " (+" + m[2] + ")" : "");
		// an attacking move's drop on the foe: "ALWAYS Lowers Sp. Def", "50% Lowers Sp. Def (-2)" (the user's own drops keep "User -2 ...")
		var d = new RegExp("^((?:ALWAYS |[0-9]+% )?)-([0-9]) (" + BG_STAT_RE + "(?:/" + BG_STAT_RE + ")*|All Stats)$").exec(x);
		// a chance reads "25% Sp. Def Drop"; "Lowers" only when it's guaranteed
		if (d && attacking) return (/%/.test(d[1]) ? d[1] + d[3] + " Drop" : d[1] + "Lowers " + d[3]) + (d[2] !== "1" ? " (-" + d[2] + ")" : "");
		return x;
	});
	if (doubles && md.target === "allAdjacentFoes") out.unshift("Spread");
	if (doubles && md.target === "allAdjacent") out.unshift("Hits All");
	return out;
}
function bgMoveNote(mv, ai, doubles) {
	var note = (REMIX_MOVE_BLURBS[mv] || "").replace(/^(\d+|Varies) BP(, | \| |$)/, "").replace(/^\| /, "");
	var hits = ai ? ai[2] : 1, base = ai ? ai[1] : 0, star = false, first = "";
	var crit = !!(ai && ai[3]) || /always crits?/i.test(note);
	var eff = bgMoveEffects(mv, note, doubles).filter(function (x) { return !/^always crits?$/i.test(x); });
	var critTxt = crit ? "+Crit" : "";
	if (hits > 1) {
		var hi = -1;
		eff.forEach(function (x, i) { if (hi < 0 && /^\d+(\s*-\s*\d+)? Hits?$/i.test(x)) hi = i; });
		var hm = hi >= 0 ? /^(\d+)(?:\s*-\s*(\d+))?/.exec(eff[hi]) : null;
		if (hi >= 0) eff.splice(hi, 1);
		if (!hm || hm[2]) { star = true; first = "*" + base + " BP" + critTxt + ", " + (hm ? hm[1] + "-" + hm[2] : hits) + " Hits"; }
		else { if (crit) star = true; first = (crit ? "*" : "") + base + " BP" + critTxt + ", Hits " + hm[1] + "x"; }
	} else if (crit) { star = true; first = "*" + base + " BP+Crit"; }
	if (first) eff.unshift(first);
	return {note: eff.join(" | "), star: star};
}

// Would "Name (75 BP)" have to shrink below 80% to fit a move cell's one line? (25px name, 20px BP, 264px wide cell)
function bgTooWide(name, bpTxt) {
	var c = bgTooWide.ctx || (bgTooWide.ctx = document.createElement("canvas").getContext("2d"));
	var fam = getComputedStyle(document.getElementById("boss-guide") || document.body).fontFamily;
	c.font = "bold 25px " + fam;
	var w = c.measureText(name).width;
	c.font = "italic bold 20px " + fam;
	return (w + c.measureText(" " + bpTxt).width) * 0.8 > 264;
}
// An item's hover text for this Pokemon: a signature item shows only what it does for THIS holder (REMIX_ITEM_BY_MON,
// from remix-data/item_by_mon.json), and just its general boost for anyone else. Otherwise the full description.
function bgItemDesc(item, species) {
	var full = REMIX_ITEM_DESCS[item] || "", by = typeof REMIX_ITEM_BY_MON !== "undefined" && REMIX_ITEM_BY_MON[item];
	if (!by) return full;
	var holder = by.hasOwnProperty(species), own = holder ? by[species] : by["*"];
	return own && RemixView.itemMonOpen(item, holder ? species : "") ? own : full;
}
function bgCard(n, species, label, set, info) {
	// species = the Pokemon in the set (edits are kept under it); form = what's shown (its Mega, if on)
	var shown = bgShown(species, label, set), form = shown.species;
	set = shown.set;
	var p = pokedex[form] || {}, types = p.types || [];
	var itemDesc = set.item ? bgItemDesc(set.item, species) : "";
	var summary = set.item ? (REMIX_ITEM_SUMMARIES[set.item] || "") : "";
	var icon = set.item ? remixItemIcon(set.item) : "";
	var sigInfo = set.item && typeof REMIX_SIGNATURE_ITEMS !== "undefined" && REMIX_SIGNATURE_ITEMS[set.item];
	var sig = sigInfo && sigInfo.holders.indexOf(species) !== -1 ? (set.item === "Thick Club" ? "Doubles Attack" : "Signature Item!" + String.fromCharCode(10) + "Hover to see effects!") : "";
	var monNote = (info.mons || {})[species] || "";
	var ordKey = "ord:" + label + ":" + species;
	var h = "<div class='bg-card'>";
	h += "<div class='bg-head'>" + bgNameHtml(n, label, form) +
		"<div class='bg-types'>" + types.map(function (t) {
			return "<span class='bg-type bg-t-" + bgEsc(t) + "'>" + bgEsc(t) + "</span>";
		}).join("") + "</div></div>";
	h += "<div class='bg-body'><div class='bg-artbox' data-set='" + bgEsc(species + " (" + label + ")") +
		"' title='Click: load into the calc'>" + bgBossFlip(label, species, bgArt(form, set)) + plBallHtml(set) + "</div><div class='bg-side'>";
	var abDesc = REMIX_ABILITY_DESCS[set.ability] || "";
	// "(Italic / Underline = Boosted)" only when this set has a move the ability boosts
	var boosts = (BG_FLAG_BOOSTS[set.ability] || BG_RULE_BOOSTS[set.ability]) &&
		(set.moves || []).some(function (x) { return x && bgAbilityBoosts(set.ability, x); });
	h += "<div class='bg-ability' data-tip='" + bgEsc(abDesc) + "'>" +
		bgEd("div", "bg-abname" + (boosts ? " bg-abboost" : ""), "ab:" + (set.ability || ""), set.ability || "—", true) +
		(boosts ? "<div class='bg-abhint'>(Italic / Underline = Boosted)</div>" : "") + "</div>";
	// signature Z items (Gift Bag, Clanging Scale, Light Ball): "All Z" sits under the icon, leaving the note its room
	var sigZ = !!BG_SIG_Z[set.item], iconImg = icon ? "<img class='bg-itemicon' data-tk='bg-itemicon' src='" + icon + "' alt='' draggable='false'>" : "";
	h += "<div class='bg-item' data-tip='" + bgEsc(itemDesc) + "'>" +
		(sigZ ? "<div class='bg-iconcol'>" + iconImg + bgZAllBox(species, label, set) + "</div>" : iconImg) + bgMegaBox(species, label, shown) +
		"<div class='bg-itemtext'>" + bgItemName(set.item) + (sigZ ? "" : bgZAllBox(species, label, set)) +
		(sig || summary || bgEditing ? bgEd("small", "bg-itsum", "is:" + (set.item || ""), sig || summary, false) : "") + "</div></div>";
	h += "<div class='bg-natrow'>" + bgEd("div", "bg-natname", "natn:" + label + ":" + species, set.nature || "Hardy", true)
		.replace("<div ", "<div data-tip='" + bgEsc(bgNatureTip(set.nature)) + "' ") +
		bgEd("div", "bg-evs bg-wrapfit", "evs:" + label + ":" + species, bgEvText(set.evs), false) + "</div>";
	h += "<div class='bg-statbox'>" + (p.unrevealed ? "<div class='bg-unrevealed'>Unrevealed</div>" : bgBars(p.bs, bgMonTop(p.bs))) + "</div>";
	h += "</div></div>";
	h += "<div class='bg-moves' data-ord='" + bgEsc(ordKey) + "'>";
	bgMoveOrder(ordKey).forEach(function (slot) {
		var mv = (set.moves || [])[slot];
		var drag = bgEditing ? "<span class='bg-drag' draggable='true' title='Drag to move'>&#10303;</span>" : "";
		if (!mv) { h += "<div class='bg-move bg-empty' data-slot='" + slot + "'>" + drag + "—</div>"; return; }
		var md = moves[mv] || {}, type = bgMoveType(form, set, mv, md.type || "Normal");
		var ai = REMIX_MOVE_AI_BP[mv], bp = ai ? ai[0] : 0, boosted = ai && ai[0] !== ai[1];
		var fp = mv === "Fling" && set.item && md.remix && md.remix.flingPower && md.remix.flingPower[set.item];
		var fu = fp && md.remix.flingUsers && md.remix.flingUsers[set.item];
		if (fu && fu.indexOf(species) < 0) fp = 30; // strong only when its own Pokémon throws it
		if (fp) { bp = fp; boosted = false; }
		var mn = bgMoveNote(mv, ai, info && info.doubles), note = mn.note, star = mn.star;
		var zm = bgZMove(species, set, mv, type), zKey = label + "|" + species + "|" + slot, zOn = zm && bgZOn[zKey];
		var shown = mv, tip = REMIX_MOVE_DESCS[mv] || "";  // just the in-game text (the AI power is already on the move)
		if (zOn) { shown = zm.name; bp = zm.bp; boosted = false; star = false; note = zm.note; tip = zm.name + (zm.note ? ": " + zm.note : ""); }
		var zBox = "";
		// a name too wide for one line with its BP keeps its full size: its BP moves to the start of the note ("(105 BP) | 35 BP, Hits 3x")
		var bpTxt = bp ? "(" + (star ? "*" : "") + bp + " BP)" : "", bpDown = "";
		if (!zOn && !bgEditing && bpTxt && bgTooWide(bgEdit("mv:" + mv + ":name").t || mv, bpTxt)) {
			bpDown = " data-bp='" + bgEsc(bpTxt) + "'" + (boosted ? " data-bpboost='1'" : ""); bp = 0;
		}
		h += "<div class='bg-move bg-t-" + bgEsc(type) + (zOn ? " bg-zon" : "") + "' data-slot='" + slot + "' data-tip='" + bgEsc(tip) + "'>" + drag + zBox +
			(zOn ? "<div class='bg-mvtop bg-wrapfit bg-zname' data-start='25'>" : "<div class='bg-mvtop bg-fit' data-tk='bg-mvtop'>") +
			(zOn ? "<b class='bg-mvname'>" + bgEsc(bgZLines(shown)) + "</b>" :
				bgEd("b", "bg-mvname" + (boosts && bgAbilityBoosts(set.ability, mv) ? " bg-boosted" : ""), "mv:" + mv + ":name", mv, false)) +
			(bp ? " <span class='bg-bp" + (boosted ? " bg-boost" : "") + "'>(" + (star ? "*" : "") + bp + " BP)</span>" : "") + "</div>" +
			(zOn ? "<div class='bg-mvnote'>" + bgEsc(note) + "</div>" : bgEd("div", "bg-mvnote", "mv:" + mv + ":note", note, false).replace("<div ", "<div" + bpDown + " ")) + "</div>";
	});
	h += "</div>";
	if (monNote || bgEditing || bgEdit("mn:" + label + ":" + species).t) h += bgEd("div", "bg-note", "mn:" + label + ":" + species, monNote, false);
	return h + "</div>";
}

function bgToolbar() {
	if (!BG_CAN_EDIT) return "";
	return "<div class='bg-tools'><button type='button' class='btn bg-edit-btn'>" + (bgEditing ? "&#10003; Done editing" : "&#9998;&#65039; Edit layout") + "</button>" + (typeof remixTeamBuilder !== "undefined" ? remixTeamBuilder.button : "") +
		(bgEditing ? "<span class='bg-tool-help'>Click a cell to type. A&minus;/A+ or Ctrl+wheel resizes text, art and the item icon. " +
			"Alt+drag moves a part on every card. Drag &#10303; to reorder moves.</span>" +
			"<button type='button' class='btn bg-size' data-d='-1'>A&minus;</button><button type='button' class='btn bg-size' data-d='1'>A+</button>" +
			"<button type='button' class='btn bg-reset' title='Undo your edits (text, size and position) on the selected part'>Reset selected</button>" +
			"<button type='button' class='btn bg-export' title='Download guide_edits.json: put it in remix-data/ and rebuild to make these edits permanent for everyone'>&#128190; Save to file</button>" : "") +
		"</div>";
}

// Trainer list for the title dropdown (enemy side)
function bgTrainerOptions(current) {
	if (typeof REMIX_TRAINER_INFO === "undefined") return "";
	return Object.keys(REMIX_TRAINER_INFO).sort(function (a, b) {
		return REMIX_TRAINER_INFO[a].id - REMIX_TRAINER_INFO[b].id;
	}).map(function (l) {
		var inf = REMIX_TRAINER_INFO[l], title = bgEdit("tt:" + l).t || inf.title;
		return "<option value='" + bgEsc(l) + "'" + (l === current ? " selected" : "") + ">" + bgEsc(title + " (#" + inf.id + ")") + "</option>";
	}).join("");
}

// One layout. side "p2" = enemy trainer team, "p1" = your box.
function bgTeam(side) {
	var cards = [], title, label = "", info = {mons: {}, notes: ""}, maxLv = 0, key;
	if (side === "p2") {
		var mons = typeof CURRENT_OPPOSING_MONS !== "undefined" ? CURRENT_OPPOSING_MONS || [] : [];
		if (!mons.length) return {empty: "Pick an enemy trainer set to see their team here."};
		label = get_current_trainer().replace(/\)$/, "");
		info = (typeof REMIX_TRAINER_INFO !== "undefined" && REMIX_TRAINER_INFO[label]) || {title: label, notes: "", mons: {}};
		title = info.title; key = label;
		mons.forEach(function (full) {
			var name = full.split("[")[0], species = name.substring(0, name.indexOf(" ("));
			var set = setdex[species] && setdex[species][label];
			if (set) cards.push({species: species, label: label, set: set, sub: set.sub_index || 0});
		});
		cards.sort(function (a, b) { return a.sub - b.sub; });
	} else {
		$(".player-poks img.trainer-pok").each(function () {
			var id = this.getAttribute("data-id") || "", species = id.substring(0, id.indexOf(" ("));
			var setName = id.substring(id.indexOf("(") + 1, id.lastIndexOf(")"));
			var set = setdex[species] && setdex[species][setName];
			if (set && !cards.some(function (c) { return c.species === species && c.label === setName; })) {
				cards.push({species: species, label: setName, set: set});
			}
		});
		if (!cards.length) return {empty: "Import your team (Import Sets From PkHex) to see it here."};
		title = "Your Team"; key = "__player";
		// the player's own order (cards dragged around); a Pokémon that's new to the team goes to the end
		var own = plData.order || [], at = function (c) { var i = own.indexOf(c.species + "|" + c.label); return i === -1 ? own.length : i; };
		cards = cards.map(function (c, i) { return [at(c), i, c]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
	}
	cards.forEach(function (c) { maxLv = Math.max(maxLv, c.set.level || 0); });
	return {cards: cards, title: title, key: key, label: label, info: info, maxLv: maxLv};
}

// ---- Your Team: player layouts (Simple / Stats / Moves / Full), filled in by the player ----
// Everything typed here (title, notes, nicknames, flavor text, layout) is kept in this
// browser only (localStorage "remixPlayerTeam"); it's never part of the site's data.
var PL_KEY = "remixPlayerTeam";
// Layouts, from least to most info. Each lists the parts its cards show.
var PL_MODES = [["simple", "Simple"], ["stats", "Stats"], ["moves", "Moves"], ["movesstats", "Moves + Stats"],
	["items", "Items"], ["natures", "Natures + EVs"], ["guide", "Full w/o Move Data"], ["full", "Full"]];
var PL_PARTS = {
	simple: {}, stats: {bars: 1}, moves: {moves: 1}, movesstats: {bars: 1, moves: 1},
	items: {bars: 1, moves: 1, item: 1}, natures: {bars: 1, moves: 1, item: 1, nature: 1}
};
var plData = {};
try { plData = JSON.parse(localStorage.getItem(PL_KEY) || "{}") || {}; } catch (e) { plData = {}; }
function plSave() { try { localStorage.setItem(PL_KEY, JSON.stringify(plData)); } catch (e) {} }
function plMode() { return plData.mode || "full"; }
function plGet(group, k, def) { var g = plData[group] || {}; return g[k] != null ? g[k] : def; }
function plSet(group, k, v) { (plData[group] = plData[group] || {})[k] = v; plSave(); }

// contenteditable text the player owns; data-pl = "group|key", empty ones show their placeholder
function plEd(tag, cls, group, key, text, placeholder) {
	return "<" + tag + " class='pl-ed " + cls + "' contenteditable='true' spellcheck='false' data-pl='" + bgEsc(group + "|" + key) +
		"' data-ph='" + bgEsc(placeholder || "") + "'>" + bgEsc(text) + "</" + tag + ">";
}

// the layout buttons sit under the big Import button at the bottom of the Player Team Layout
function plBarHtml() {
	return "<div class='pl-bar'><span class='pl-bar-label'>Layout:</span><span class='pl-modes'>" + PL_MODES.map(function (m) {
		return "<button type='button' class='pl-mode" + (plMode() === m[0] ? " on" : "") + "' data-mode='" + m[0] + "'>" + m[1] + "</button>";
	}).join("") + "</span><label class='pl-balls' title='Show the Poké Ball each Pokémon is in (from RemixHex) in the art&#39;s corner'><input type='checkbox'" + (plData.balls === false ? "" : " checked") + ">Show Poké Balls</label></div>" +
		"<div class='pl-arthint'><b class='pl-arthint-btn'>&#8644;</b> on a Pokémon's art: " + (window.matchMedia && matchMedia("(hover: none) and (pointer: coarse)").matches ? "<b>tap</b> to shuffle its art. The two buttons under it flip it and move the Pokémon to another place" : "<b>click</b> to shuffle its art, <b>right click</b> to add your own, if you want to recolor or draw your team. The button under it flips the art, and dragging the art onto another card moves the Pokémon there") + "</div>";
}
function plHeader(t) {
	return "<div class='bg-title pl-title'>" + plEd("span", "pl-tt", "top", "title", plGet("top", "title", "Player's Team"), "Player's Team") +
		(t.maxLv ? " - <u>Level " + t.maxLv + "</u>" : "") + "</div>" +
		plEd("div", "pl-sub", "top", "sub", plGet("top", "sub", ""), "Click to write your rules or notes here (e.g. No changing team members unless one dies.)");
}

// Simple / Stats / Moves cards: nickname, types, flavor line, art (+ stat bars, + move names)
function plCard(n, c, mode) {
	var shown = bgShown(c.species, c.label, c.set);
	var p = pokedex[shown.species] || {}, types = p.types || [], k = c.species + "|" + c.label, part = PL_PARTS[mode] || {};
	// nickname: typed here, else the imported one (kept with the set), else the species
	var nick = plGet("nick", k, c.set.nickname || c.species);
	var h = "<div class='bg-card pl-card'>";
	h += plEd("div", "pl-nick bg-fit", "nick", k, nick, c.species);
	h += "<div class='bg-types pl-types'>" + types.map(function (t) {
		return "<span class='bg-type bg-t-" + bgEsc(t) + "'>" + bgEsc(t) + "</span>";
	}).join("") + "</div>";
	h += plEd("div", "pl-flavor bg-fit", "note", k, plGet("note", k, ""), "Click to add a note (e.g. Our \"Starter\", After Kiawe)");
	// stat bars sit inside the bottom of the art box, behind the art: 200 reaches a quarter of the way up
	// held item: just its icon in the art's top corner (hover for the name and effect)
	var itemIcon = part.item && c.set.item ? remixItemIcon(c.set.item) : "";
	h += "<div class='bg-artbox pl-art" + (part.bars ? " pl-hasbars" : "") + "' data-set='" + bgEsc(c.species + " (" + c.label + ")") + "' title='Click: load into the calc'>" + bgArt(shown.species, c.set) + plBallHtml(c.set) + bgMegaBox(c.species, c.label, shown, "pl-mega") +
		(itemIcon ? "<img class='pl-itemcorner' src='" + itemIcon + "' alt='' draggable='false' data-tip='" +
			bgEsc(c.set.item + ": " + bgItemDesc(c.set.item, c.species)) + "'>" : "") +
		(part.bars && p.bs ? "<div class='pl-artbars'>" + (p.unrevealed ? "<div class='bg-unrevealed'>Unrevealed</div>" : bgBars(p.bs, 200)) + "</div>" : "") + "</div>";
	if (part.nature) {
		h += "<div class='bg-natrow pl-natrow'><div class='bg-natname' data-tip='" + bgEsc(bgNatureTip(c.set.nature)) + "'>" + bgEsc(c.set.nature || "Hardy") + "</div>" +
			"<div class='bg-evs bg-wrapfit'>" + bgEsc(bgEvText(c.set.evs)) + "</div></div>";
	}
	if (part.moves) {
		h += "<div class='bg-moves pl-moves'>" + [0, 1, 2, 3].map(function (i) {
			var mv = (c.set.moves || [])[i];
			if (!mv) return "<div class='bg-move bg-empty'>&mdash;</div>";
			var type = bgMoveType(shown.species, shown.set, mv, (moves[mv] || {}).type || "Normal");
			return "<div class='bg-move bg-t-" + bgEsc(type) + "' data-tip='" + bgEsc(REMIX_MOVE_DESCS[mv] || "") + "'><b class='bg-mvtop bg-fit'>" + bgEsc(mv) + "</b></div>";
		}).join("") + "</div>";
	}
	return h + "</div>";
}
function plRenderHtml(t) {
	var mode = plMode(), h = plHeader(t) + "<div class='bg-grid pl-grid pl-" + mode + "'>", seen = {};
	plShared = {};
	t.cards.forEach(function (c) { if (seen[c.label]) plShared[c.label] = true; seen[c.label] = true; });
	t.cards.forEach(function (c, i) {
		// Guide = the boss guide card with move names only (CSS hides BP and blurbs); Full = the boss guide card
		h += mode === "full" || mode === "guide" ? bgCard(i + 1, c.species, c.label, c.set, t.info) : plCard(i + 1, c, mode);
	});
	if (!bgEditing && t.cards.length > 1) h = h.replace(/<div class='bg-artbox([^>]*) title='Click: load into the calc'/g, "<div draggable='true' class='bg-artbox$1 title='Click: load into the calc. Drag it onto another Pokémon to move it there'");
	return h + "</div>";
}
// drag a Pokémon's art onto another card: it takes that place, the others move along
var plDragged = null;
$(document).on("dragstart", "#bg-row .pl-grid .bg-artbox", function (ev) {
	if (bgEditing) return;
	plDragged = $(this).closest(".bg-card")[0];
	ev.originalEvent.dataTransfer.effectAllowed = "move"; ev.originalEvent.dataTransfer.setData("text/plain", "");
	$(plDragged).addClass("pl-moving");
});
$(document).on("dragover", "#bg-row .pl-grid .bg-card", function (ev) {
	if (!plDragged) return;
	ev.preventDefault();
	if (!$(this).hasClass("pl-dropto")) { $(".pl-dropto").removeClass("pl-dropto"); if (this !== plDragged) $(this).addClass("pl-dropto"); }
});
$(document).on("drop", "#bg-row .pl-grid .bg-card", function (ev) {
	if (!plDragged) return;
	ev.preventDefault();
	plMove(plDragged, this);
});
function plMove(card, target) {
	var all = [].slice.call(target.parentNode.children), from = all.indexOf(card), to = all.indexOf(target), cards = bgTeam("p1").cards || [];
	if (from === -1 || from === to || cards.length !== all.length) return;
	cards.splice(to, 0, cards.splice(from, 1)[0]);
	plData.order = cards.map(function (c) { return c.species + "|" + c.label; }); plSave();
	bgRenderSide("p1"); bgScaleAll();
}
// touch: tap the move button, then tap the card whose place it should take (the button again = never mind)
var plTapped = null;
function plTapEnd() { plTapped = null; $(".pl-tapmove").removeClass("pl-tapmove"); $(".pl-tapfrom").removeClass("pl-tapfrom"); $(".pl-tapsay").remove(); }
document.addEventListener("click", function (ev) {
	var t = ev.target.closest ? ev.target : null, btn = t && t.closest("#bg-row .pl-artmove"), card = t && t.closest("#bg-row .pl-grid .bg-card");
	if (plTapped && !document.contains(plTapped)) plTapEnd();
	if (!plTapped && !btn) return;
	if (plTapped) {
		var from = plTapped;
		plTapEnd();
		if (!card) return; // a tap anywhere else only stops it
		ev.stopPropagation(); ev.preventDefault();
		plMove(from, card);
		return;
	}
	ev.stopPropagation(); ev.preventDefault();
	plTapped = card;
	$(card).addClass("pl-tapfrom").parent().addClass("pl-tapmove");
	$("<div class='pl-tapsay' role='status'>").text("Now tap the Pokémon whose place it should take").appendTo("body");
}, true);
$(document).on("dragend", function () { plDragged = null; $(".pl-dropto, .pl-moving").removeClass("pl-dropto pl-moving"); });

$(document).on("change", "#bg-row .pl-balls input", function () {
	plData.balls = this.checked; plSave(); bgRenderSide("p1"); bgScaleAll();
	$("#bg-row .pl-bar-slot").html(plBarHtml());
});
$(document).on("click", "#bg-row .pl-mode", function () {
	plData.mode = this.getAttribute("data-mode"); plSave(); bgRenderSide("p1"); bgScaleAll();
	$("#bg-row .pl-bar-slot").html(plBarHtml());
});
// Save as image: draws the Player Team Layout to a PNG (html2canvas, loaded the first time it's used)
function plLoadShot(done) {
	if (window.html2canvas) return done();
	var sc = document.createElement("script");
	sc.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
	sc.onload = done; sc.onerror = function () { alert("Couldn't load the image saver. Check your connection and try again."); };
	document.head.appendChild(sc);
}
$(document).on("click", "#bg-row .pl-saveimg", function () {
	var btn = $(this), panel = document.getElementById("boss-guide-p");
	if (!panel || !$(panel).is(":visible")) return;
	btn.prop("disabled", true).text("Saving...");
	plLoadShot(function () {
		window.html2canvas(panel, {backgroundColor: "#000", useCORS: true, scale: 2,
			ignoreElements: function (el) { return el.classList && (el.classList.contains("pl-artswap") || el.classList.contains("pl-artreset") || el.classList.contains("pl-artflip") || el.classList.contains("pl-artmove") || el.classList.contains("pl-shiny") || el.classList.contains("bg-mega")); }
		}).then(function (cv) {
			var a = document.createElement("a");
			a.download = (plGet("top", "title", "Player's Team") || "team").replace(/[^\w -]+/g, "").trim() + ".png";
			a.href = cv.toDataURL("image/png"); a.click();
		}).catch(function () { alert("Sorry, the image couldn't be made."); })
			.then(function () { btn.prop("disabled", false).html("&#128247; Save as image"); });
	});
});
// the bottom Import button = the calc's own Import Sets From PkHex button
$(document).on("click", "#bg-row .pl-import", function () { $("#import").trigger("click"); });
$(document).on("input", "#bg-row .pl-ed", function () {
	var parts = this.getAttribute("data-pl").split("|"), group = parts.shift();
	plSet(group, parts.join("|"), this.textContent);
});
// Enter finishes a line instead of adding new lines
$(document).on("keydown", "#bg-row .pl-ed", function (e) { if (e.key === "Enter") { e.preventDefault(); this.blur(); } });

function bgRenderSide(side) {
	bgSideNow = side;
	var box = $(side === "p2" ? "#boss-guide" : "#boss-guide-p");
	if (side === "p2" && BG_PUB) {
		box.find(".bg-scale").html("<div class='bg-empty-msg bg-soon'>" + bgEsc(RemixView.trainerMessage) + "</div>");
		return;
	}
	var t = bgTeam(side), h;
	if (!t.empty) bgSetTeamTop(t.cards);
	if (t.empty && side === "p2") h = "<div class='bg-title'><span class='bg-tpick' role='button' tabindex='0' title='Pick a trainer'><u class='bg-tt'>Choose a Trainer</u>" +
		"<span class='bg-caret'>&#9662;</span><span class='bg-tpick-hint'>Click to pick a trainer</span></span></div>" +
		"<div class='bg-empty-msg'>" + t.empty + "</div>";
	else if (t.empty) h = "<div class='bg-empty-msg'>" + t.empty + "</div>";
	else if (side === "p1" && !bgEditing) h = plRenderHtml(t);
	else {
		var title = bgEd("u", "bg-tt", "tt:" + t.key, t.title, false);
		if (side === "p2" && !bgEditing && t.info.id) {
			title = "<span class='bg-tpick' role='button' tabindex='0' title='Pick another trainer'>" + title + "<span class='bg-caret'>&#9662;</span>" +
				"<span class='bg-tpick-hint'>Click to see another trainer</span></span>";
		}
		// doubles battles (from the game's trainer data) get a clear badge on the left of the name
		h = "<div class='bg-title'>" + (t.info.doubles ? "<span class='bg-dbl' title='This is a Double Battle'>DOUBLE BATTLE</span>" : "") +
			title + (t.maxLv ? " - <u>Level " + t.maxLv + "</u>" : "") + "</div>" +
			(side === "p2" ? "<div class='bg-guideinfo'><b><u>Every BP listed next to the move name is what the switch-in AI sees it as.</u></b> " +
				"Hover over any Ability, Item or Move to see what it does in detail. " +
				"Click a Pok&eacute;mon to jump to its Pok&eacute;mon changes.</div>" : "") +
			// optional trainer notes row: only shows once something is typed in it (edit mode)
			(side === "p2" && (bgEditing || bgEdit("ti:" + t.key).t) ? bgEd("div", "bg-tinfo", "ti:" + t.key, "", false) : "") +
			"<div class='bg-grid'>";
		t.cards.forEach(function (c, i) { h += bgCard(i + 1, c.species, c.label, c.set, t.info); });
		h += "</div>";
		if (t.info.notes || bgEditing || bgEdit("tn:" + t.key).t) h += bgEd("div", "bg-notes", "tn:" + t.key, t.info.notes || "", false);
	}
	// the banner (picture, name, Where and When, the two notes) stands above the team; while editing the layout the plain title is back
	var banner = side === "p2" && typeof remixTrainerBanner !== "undefined" && !bgEditing && !t.empty;
	if (banner) h = h.slice(h.indexOf("<div class='bg-grid'>"));
	box.find(".bg-scale").html(h);
	box.find(".bg-ed").attr("contenteditable", bgEditing ? "true" : null);
	if (side === "p2" && typeof remixBossNotes !== "undefined") remixBossNotes.show(t); // the notes under the fight
}

function remixRenderBossGuide() {
	var row = $("#bg-row");
	if (!remixDetailed) { row.hide(); return; }
	if (!row.length) {
		row = $("<div id='bg-row'><div class='rx-sec' data-sec='boss'><span class='rx-sec-title'>Trainer Rosters</span><span class='rx-sec-blurb'>" + (BG_PUB ? "Coming later: every trainer's full team." : "Every trainer's full team: sets, items, abilities, natures, EVs and what each move does. Pick a trainer from the title.") + "</span>" + (typeof remixTrainerBanner !== "undefined" ? remixTrainerBanner.toggle() : "") +
			"<button type='button' class='rx-sec-hide'>Hide</button></div><div class='bg-toolbar-slot'></div>" +
			"<div id='boss-guide' class='bg-panel' data-side='p2'><div class='bg-scale'></div></div>" +
			"<div class='rx-sec bg-mine-bar'><span class='rx-sec-title'>Player Team Layout</span><span class='rx-sec-blurb'>Your own team as a shareable layout: import it from PkHex, add nicknames, notes and your own art, then save it as an image.</span><button type='button' class='rx-sec-hide bg-mine-toggle'></button></div>" +
			"<div id='boss-guide-p' class='bg-panel' data-side='p1'><div class='bg-scale'></div></div>" +
			"<div class='pl-bottom'><div class='pl-bottom-row'><button type='button' class='btn pl-import' title='Paste your team from PkHex (Showdown text)'>Import Sets From PkHex</button>" +
			"<button type='button' class='btn pl-saveimg' title='Download your team layout as a PNG picture'>&#128247; Save as image</button></div>" +
			"<div class='pl-bar-slot'></div></div></div>");
		var dai = $(".wrapper > #dai-panel");
		if (dai.length) row.insertBefore(dai); else $(".wrapper").append(row);
	}
	row.toggleClass("bg-editing", bgEditing).show();
	row.find(".bg-mine-toggle").html(bgShowMine ? "Hide" : "Show");
	row.find("#boss-guide-p, .pl-bottom").toggle(bgShowMine);
	row.find(".pl-bar-slot").html(plBarHtml());
	row.find(".bg-toolbar-slot").html(bgToolbar());
	bgTplStyle();
	bgRenderSide("p2");
	if (bgShowMine) bgRenderSide("p1");
	bgScaleAll();
}

// Fixed design width, scaled to the space available (zoom keeps clicks/editing working)
function bgScaleAll() {
	$("#bg-row .bg-scale").each(function () {
		var w = this.parentNode.clientWidth - 8, phone = document.body.classList.contains("dz-calc");
		var design = phone ? BG_DESIGN_W / 3 : BG_DESIGN_W; // phones: one card below the other
		this.style.width = design + "px";
		this.style.zoom = w > 0 ? Math.min(1, w / design) : 1;
	});
	bgFitAll("#bg-row");
}

// Shrink one-line cells until they fit (cells you sized by hand keep your size)
function bgFitAll(root) {
	// Move name + BP: the BP is always 80% of the name (.bg-bp); a line that doesn't fit shrinks as a
	// whole, only as much as it needs (the .bg-fit pass below, in 0.25px steps).
	// EV spreads: one line, or two set rows (a line break in the text); shrink until every row fits
	$(root).find(".bg-wrapfit").each(function () {
		var el = this, rows = el.textContent.split(String.fromCharCode(10)).length;
		var start = el.getAttribute("data-start");
		el.style.fontSize = start ? start + "px" : rows > 1 ? "14px" : ""; el.style.whiteSpace = "pre";
		var size = parseFloat(getComputedStyle(el).fontSize);
		while ((el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) && size > 9) { size -= 0.5; el.style.fontSize = size + "px"; }
	});
	// move notes: the effects (" | " between them) go on two lines, split where the two lines are most even,
	// joined with ", " inside a line; the text shrinks until both lines fit. One long effect wraps (balanced).
	// Only when two lines can't hold it at a readable size does it fall back to wrapping with " | ".
	var meas = bgFitAll.ctx || (bgFitAll.ctx = document.createElement("canvas").getContext("2d"));
	$(root).find(".bg-mvnote").each(function () {
		var el = this;
		el.style.display = "";
		if (bgEditing) { el.style.whiteSpace = ""; return; }
		var src = el.getAttribute("data-src");
		if (src == null) { src = el.textContent; el.setAttribute("data-src", src); }
		var eff = src.split(/\s*\|\s*|\n/).filter(Boolean);
		// a long move name's BP leads the note: "(105 BP) | 35 BP, Hits 3x"
		var bpTxt = el.getAttribute("data-bp");
		if (bpTxt) eff.unshift(bpTxt);
		// no note at all: the note row goes away, so the name sits in the middle of the box
		if (!eff.length) { el.style.display = "none"; return; }
		var join = function (list) { return list.length && list[0] === bpTxt ? [list[0]].concat(list.length > 1 ? [list.slice(1).join(", ")] : []).join(" | ") : list.join(", "); };
		var html = function (text) {
			var e = bgEsc(text);
			if (!bpTxt) return e;
			e = e.replace(bgEsc(bpTxt), "<span class='bg-bp" + (el.getAttribute("data-bpboost") ? " bg-boost" : "") + "'>" + bgEsc(bpTxt) + "</span>");
			// the explanation right after it: a bit bigger than the effects, smaller than the BP
			return e.replace(/(<\/span>) (\*?\d+ BP[^<]*)$/, "$1 <span class='bg-bpx'>$2</span>");
		};
		el.style.fontSize = el.getAttribute("data-fs") ? el.getAttribute("data-fs") + "px" : "";
		el.style.paddingTop = el.style.paddingBottom = "";
		var cs = getComputedStyle(el), size = parseFloat(cs.fontSize), w = el.clientWidth - 2;
		// the note always takes two lines' room, so a one-line note sits in the middle and the name never moves
		var room = (parseFloat(cs.lineHeight) || size * 1.15) * 2;
		var centre = function () { var pad = Math.max(0, (room - el.scrollHeight) / 2); el.style.paddingTop = el.style.paddingBottom = pad + "px"; };
		var lh = function () { return parseFloat(getComputedStyle(el).lineHeight) || size * 1.15; };
		if (eff.length < 2) {
			el.innerHTML = html(eff.join("")); el.style.whiteSpace = "normal"; el.style.textWrap = "balance";
			while ((el.scrollHeight > lh() * 2 + 2 || el.scrollWidth > el.clientWidth + 1) && size > 9) { size -= 0.25; el.style.fontSize = size + "px"; }
			return centre();
		}
		meas.font = cs.fontWeight + " " + size + "px " + cs.fontFamily;
		var best = null;
		// a long name's BP + the line explaining it (*75 BP+Crit, 30 BP, Hits 3x) make line 1; the effects line 2
		var bpx = bpTxt && eff.length > 2 && /^\*?\d+ BP/.test(eff[1]);
		if (bpx) {
			var a1 = eff[0] + " " + eff[1], a2 = eff.slice(2).join(", ");
			best = {w: Math.max(meas.measureText(a1).width * 1.3, meas.measureText(a2).width), l1: a1, l2: a2};
		}
		for (var k = 1; !bpx && k < eff.length; k++) {
			var l1 = join(eff.slice(0, k)), l2 = eff.slice(k).join(", ");
			var wmax = Math.max(meas.measureText(l1).width, meas.measureText(l2).width);
			if (!best || wmax < best.w) best = {w: wmax, l1: l1, l2: l2};
		}
		var fitSize = Math.min(size, size * w / best.w);
		if (fitSize >= 11) {
			el.innerHTML = html(best.l1) + "<br>" + html(best.l2);
			el.style.whiteSpace = "nowrap"; el.style.fontSize = Math.floor(fitSize * 4) / 4 + "px";
			while (el.scrollWidth > el.clientWidth + 1 && fitSize > 9) { fitSize -= 0.25; el.style.fontSize = fitSize + "px"; }
		} else {
			el.innerHTML = html(eff.join(" | ")); el.style.whiteSpace = "normal"; el.style.textWrap = "balance";
			while ((el.scrollHeight > lh() * 2 + 2 || el.scrollWidth > el.clientWidth + 1) && size > 9) { size -= 0.25; el.style.fontSize = size + "px"; }
		}
		centre();
	});
	$(root).find(".bg-fit").each(function () {
		var el = this, fixed = el.getAttribute("data-fs") || $(el).find("[data-fs]").length;
		if (fixed) return;
		el.style.fontSize = "";
		var size = parseFloat(getComputedStyle(el).fontSize);
		while (el.scrollWidth > el.clientWidth + 1 && size > 8) { size -= 0.25; el.style.fontSize = size + "px"; }
	});
}

function remixShowDetailedState() {
	$("body").toggleClass("detailed-layout", remixDetailed);
	$("#detailed-toggle").html("&#128203; Detailed Team Layout: " + (remixDetailed ? "On" : "Off"));
	remixRenderBossGuide();
}
function remixToggleDetailed() {
	remixDetailed = !remixDetailed;
	try { localStorage.setItem("remixDetailedLayout", remixDetailed ? "1" : "0"); } catch (e) {}
	remixShowDetailedState();
}

// Trainer picker: click the title for a search box. It matches anywhere in the trainer's name
// (typing "hapu" finds "Island Kahuna Hapu"), not just the start.
function bgFindKey(s) { return String(s || "").normalize("NFD").toLowerCase().replace(/[^a-z0-9#]+/g, " "); }
function bgTrainerList(q) {
	if (typeof REMIX_TRAINER_INFO === "undefined") return [];
	var words = bgFindKey(q).split(" ").filter(Boolean), hit = function (t) { var k = bgFindKey(t); return words.every(function (w) { return k.indexOf(w) !== -1; }); };
	if (typeof REMIX_TRAINER_ART !== "undefined" && REMIX_TRAINER_ART.fights) { // remix-data/boss_fights.txt: story order, "Gladion 3 (Mount Lanakila)"
		var by = {}, used = {}, out = [], head = null;
		Object.keys(REMIX_TRAINER_INFO).forEach(function (l) { by[REMIX_TRAINER_INFO[l].id] = l; });
		var add = function (o) { if (head) { out.push({head: head}); head = null; } out.push(o); };
		REMIX_TRAINER_ART.fights.forEach(function (f) {
			if (f.group) { head = f.group; return; }
			f.ids.forEach(function (i) { used[i] = 1; });
			if (!f.show.length) { if (hit(f.name)) add({text: f.name, soon: true}); return; }
			f.show.forEach(function (s) { var l = by[s[0]]; if (l && hit(f.name + " " + s[1] + " " + REMIX_TRAINER_INFO[l].title + " #" + s[0])) add({label: l, text: f.name, extra: s[1]}); });
		});
		// everyone else with EVs; the many Rainbow Rocket Grunts only when you search for them
		head = "Others with EVs, no level cap";
		Object.keys(by).forEach(function (i) {
			var l = by[i], inf = REMIX_TRAINER_INFO[l];
			if (used[i] || !inf.evs || /[\u0000-\u001f\u25cf]/.test(inf.title) || (!words.length && /Grunt$/.test(inf.title))) return;
			var p = REMIX_TRAINER_ART.places[i], t = inf.title + (p ? " (" + p[0] + ")" : "");
			var same = t + JSON.stringify(inf.team); if (used[same]) return; used[same] = 1; // the same team twice
			if (hit(t + " #" + i)) add({label: l, text: t, extra: "#" + i});
		});
		return out;
	}
	return Object.keys(REMIX_TRAINER_INFO).filter(function (l) { return !/[\u0000-\u001f\u25cf]/.test(REMIX_TRAINER_INFO[l].title); }) // the game's empty trainer slots
		.sort(function (a, b) { return REMIX_TRAINER_INFO[a].id - REMIX_TRAINER_INFO[b].id; })
		.map(function (l) { var inf = REMIX_TRAINER_INFO[l]; return { label: l, text: (bgEdit("tt:" + l).t || inf.title) + " (#" + inf.id + ")" }; })
		.filter(function (o) { var k = bgFindKey(o.text + " " + o.label); return words.every(function (w) { return k.indexOf(w) !== -1; }); });
}
function bgFindRender(box, q) {
	var list = bgTrainerList(q), first = list.map(function (o) { return !!o.label; }).indexOf(true);
	box.find(".bg-tfind-list").html(list.length ? list.map(function (o, i) {
		if (o.head) return "<div class='bg-tfind-head'>" + bgEsc(o.head) + "</div>";
		if (o.soon) return "<div class='bg-tfind-soon' title='In your boss plan, but not in the game with a team yet'>" + bgEsc(o.text) + "<small>no team yet</small></div>";
		return "<div class='bg-tfind-opt" + (i === first ? " on" : "") + "' data-label='" + bgEsc(o.label) + "'>" + bgEsc(o.text) + (o.extra ? "<small>" + bgEsc(o.extra) + "</small>" : "") + "</div>";
	}).join("") : "<div class='bg-tfind-none'>No trainer matches</div>");
}
$(document).on("click", "#bg-row .bg-tpick", function (e) {
	if ($(e.target).closest(".bg-tfind").length) return;
	var pick = $(this), box = pick.find(".bg-tfind");
	if (box.length) { box.remove(); return; }
	box = $("<div class='bg-tfind'><input class='bg-tfind-in' placeholder='Search trainers...' spellcheck='false'><div class='bg-tfind-list'></div></div>").appendTo(pick);
	bgFindRender(box, "");
	box.find("input").focus();
});
$(document).on("input", "#bg-row .bg-tfind-in", function () { bgFindRender($(this).closest(".bg-tfind"), this.value); });
$(document).on("keydown", "#bg-row .bg-tfind-in", function (e) {
	var box = $(this).closest(".bg-tfind"), opts = box.find(".bg-tfind-opt"), i = opts.index(opts.filter(".on"));
	if ((e.key === "ArrowDown" || e.key === "ArrowUp") && opts.length) {
		e.preventDefault(); i = (i + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
		opts.removeClass("on").eq(i).addClass("on")[0].scrollIntoView({ block: "nearest" });
	} else if (e.key === "Enter" && opts.length) { bgPickTrainer(opts.eq(Math.max(0, i)).attr("data-label")); }
	else if (e.key === "Escape") { box.closest(".bg-tpick").focus(); box.remove(); }
});
$(document).on("mousedown", "#bg-row .bg-tfind-opt", function (e) { e.preventDefault(); bgPickTrainer(this.getAttribute("data-label")); });
$(document).on("mousedown", function (e) { if (!$(e.target).closest(".bg-tpick").length) $("#bg-row .bg-tfind").remove(); });

// Load the picked trainer's first Pokemon on the enemy side
function bgPickTrainer(label) {
	$("#bg-row .bg-tfind").remove();
	var inf = REMIX_TRAINER_INFO[label];
	if (!inf) return;
	var sp = (inf.team || []).filter(function (s) { return setdex[s] && setdex[s][label]; })[0];
	if (!sp) return;
	var set = sp + " (" + label + ")";
	$("input.set-selector").last().val(set).change();
	$(".opposing .select2-chosen").text(set);
}

// ---- edit mode ----
function bgSelect(el) {
	$("#bg-row .bg-selected").removeClass("bg-selected");
	bgSelected = el;
	if (el) $(el).addClass("bg-selected");
}
function bgResize(el, d) {
	if (!el) return;
	if (el.classList.contains("bg-itemicon")) {
		var cur = bgEdit("tpl:bg-itemicon").fs || el.offsetWidth || 32;
		bgSetEdit("tpl:bg-itemicon", "fs", Math.max(12, cur + d * 4));
		bgTplStyle(); bgFitAll("#bg-row");
		return;
	}
	var k = el.getAttribute("data-ek");
	if (!k) return;
	if (el.classList.contains("bg-art")) {
		var hgt = Math.max(30, Math.round(el.offsetHeight) + d * 10);
		$("#bg-row [data-ek='" + k.replace(/'/g, "\\'") + "']").css({height: hgt + "px", "max-height": "none"});
		bgSetEdit(k, "fs", hgt);
		return;
	}
	var size = Math.max(6, Math.round(parseFloat(getComputedStyle(el).fontSize)) + d);
	$("#bg-row [data-ek='" + k.replace(/'/g, "\\'") + "']").css("font-size", size + "px").attr("data-fs", size);
	bgSetEdit(k, "fs", size);
}
$(document).on("click", "#bg-row .bg-edit-btn", function () {
	bgEditing = !bgEditing; bgSelected = null; $("#bg-tip").hide(); remixRenderBossGuide();
});
$(document).on("focus click", "#bg-row.bg-editing .bg-ed", function () { bgSelect(this); });
$(document).on("click", "#bg-row.bg-editing .bg-itemicon, #bg-row.bg-editing .bg-ablabel, #bg-row.bg-editing .bg-stats", function () { bgSelect(this); });
$(document).on("input", "#bg-row.bg-editing .bg-ed", function () {
	var k = this.getAttribute("data-ek"), t = this.innerText.replace(/\s+$/, "");
	bgSetEdit(k, "t", t === this.getAttribute("data-def") ? null : t);
});
$(document).on("keydown", "#bg-row.bg-editing .bg-ed", function (ev) {
	if (ev.key === "Enter" && !$(this).is(".bg-notes, .bg-note")) { ev.preventDefault(); this.blur(); }
});
$(document).on("mousedown", "#bg-row .bg-size, #bg-row .bg-reset", function (ev) { ev.preventDefault(); }); // keep the selection
$(document).on("click", "#bg-row .bg-size", function () { bgResize(bgSelected, +$(this).attr("data-d")); });
$(document).on("click", "#bg-row .bg-reset", function () {
	if (!bgSelected) return;
	var k = bgSelected.getAttribute("data-ek"), tk = bgSelected.getAttribute("data-tk");
	if (k) delete bgEdits[k];
	if (tk) delete bgEdits["tpl:" + tk];
	bgSaveEdits(); remixRenderBossGuide();
});
$(document).on("click", "#bg-row .bg-export", function () {
	var all = $.extend(true, {}, bgAllEdits(), bgEdits);
	var a = document.createElement("a");
	a.href = URL.createObjectURL(new Blob([JSON.stringify(all, null, 1)], {type: "application/json"}));
	a.download = "guide_edits.json"; a.click();
});
document.addEventListener("wheel", function (ev) {
	if (!bgEditing || !ev.ctrlKey) return;
	var el = ev.target.closest && ev.target.closest("#bg-row .bg-ed, #bg-row .bg-art, #bg-row .bg-itemicon");
	if (!el) return;
	ev.preventDefault(); bgSelect(el); bgResize(el, ev.deltaY < 0 ? 1 : -1);
}, {passive: false});

// Alt+drag: move that part (on every card). Offsets are in design px, so divide by the zoom.
var bgMove = null;
$(document).on("mousedown", "#bg-row.bg-editing [data-tk]", function (ev) {
	if (!ev.altKey || ev.button !== 0) return;
	ev.preventDefault(); ev.stopPropagation();
	var tk = this.getAttribute("data-tk"), e = bgEdit("tpl:" + tk);
	var zoom = parseFloat($(this).closest(".bg-scale")[0].style.zoom) || 1;
	bgSelect(this);
	bgMove = {tk: tk, x: ev.clientX, y: ev.clientY, dx: e.dx || 0, dy: e.dy || 0, zoom: zoom};
});
$(document).on("mousemove", function (ev) {
	if (!bgMove) return;
	var dx = Math.round(bgMove.dx + (ev.clientX - bgMove.x) / bgMove.zoom), dy = Math.round(bgMove.dy + (ev.clientY - bgMove.y) / bgMove.zoom);
	bgEdits["tpl:" + bgMove.tk] = $.extend(bgEdits["tpl:" + bgMove.tk] || {}, {dx: dx, dy: dy});
	bgTplStyle();
});
$(document).on("mouseup", function () { if (bgMove) { bgMove = null; bgSaveEdits(); } });

// Drag a move (by its handle) onto another move of the same Pokemon to swap their places
var bgDragFrom = null;
$(document).on("dragstart", "#bg-row .bg-drag", function (ev) {
	bgDragFrom = this.closest(".bg-move");
	ev.originalEvent.dataTransfer.effectAllowed = "move";
	ev.originalEvent.dataTransfer.setData("text/plain", "move");
});
$(document).on("dragover", "#bg-row.bg-editing .bg-move", function (ev) {
	if (bgDragFrom && bgDragFrom.parentNode === this.parentNode) { ev.preventDefault(); $(this).addClass("bg-dropto"); }
});
$(document).on("dragleave drop", "#bg-row .bg-move", function () { $(this).removeClass("bg-dropto"); });
$(document).on("drop", "#bg-row.bg-editing .bg-move", function (ev) {
	ev.preventDefault();
	var from = bgDragFrom; bgDragFrom = null;
	if (!from || from === this || from.parentNode !== this.parentNode) return;
	var list = this.parentNode, cells = $(list).children(".bg-move").get();
	var a = cells.indexOf(from), b = cells.indexOf(this);
	cells.splice(b, 0, cells.splice(a, 1)[0]);
	var order = cells.map(function (c) { return +c.getAttribute("data-slot"); });
	bgSetEdit(list.getAttribute("data-ord"), "v", order.join() === "0,1,2,3" ? null : order);
	remixRenderBossGuide();
});


// Hover text for abilities / items / moves (off while editing)
$(document).on("mouseenter", "#bg-row [data-tip]", function () {
	var t = this.getAttribute("data-tip");
	if (!t || bgEditing) return;
	var tip = $("#bg-tip");
	if (!tip.length) tip = $("<div id='bg-tip'></div>").appendTo("body");
	var r = this.getBoundingClientRect(), wide = $(this).hasClass("bg-move");  // move text: a wider, shorter box
	tip.toggleClass("bg-tip-wide", wide);
	tip.text(t).css({left: Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - (wide ? 530 : 330)),
		top: r.bottom + window.scrollY + 4}).show();
}).on("mouseleave", "#bg-row [data-tip]", function () { $("#bg-tip").hide(); });

$(document).on("click", "#bg-row .bg-artbox", function (ev) {
	if (bgEditing) { if (!ev.altKey) bgSelect($(this).find(".bg-art")[0]); return; }
	var set = $(this).attr("data-set"), p1 = $(this).closest(".bg-panel").attr("data-side") === "p1";
	$("input.set-selector")[p1 ? "first" : "last"]().val(set).change();
	$(p1 ? ".player .select2-chosen" : ".opposing .select2-chosen").text(set);
});
// Re-render when the enemy trainer changes or your box changes
$(document).on("change", ".opposing", function () { setTimeout(remixRenderBossGuide, 0); });
var bgBoxTimer = null;
$(function () {
	setTimeout(remixShowDetailedState, 0);
	var box = document.querySelector(".player-poks");
	if (box && window.MutationObserver) {
		new MutationObserver(function () {
			if (bgEditing) return;
			clearTimeout(bgBoxTimer); bgBoxTimer = setTimeout(remixRenderBossGuide, 100);
		}).observe(box, {childList: true, subtree: true});
	}
});
var bgResizeTimer = null;
$(window).on("resize", function () {
	clearTimeout(bgResizeTimer);
	bgResizeTimer = setTimeout(bgScaleAll, 150);
});
