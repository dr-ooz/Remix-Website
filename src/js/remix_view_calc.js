// Public view, calc side (remix_view.js decides which view). Runs after the calc's data and before anything reads it, so
// every feature (damage, type charts, Doubles AI, team layouts) already gets the hidden version:
//  - no trainer sets at all; unrevealed Pokemon have 0 base stats and no abilities, but keep their types;
//    signature items with no revealed holder aren't in the item lists.
var REMIX_PUB = typeof RemixView === "undefined" || RemixView.pub;
function remixMasked(name) { return REMIX_PUB && (typeof RemixView === "undefined" || RemixView.masked(name)); }
if (REMIX_PUB) (function () {
	["RBY", "GSC", "ADV", "DPP", "BW", "XY", "SM", "SS", "SV"].forEach(function (k) { window["SETDEX_" + k] = {}; });
	calc.SPECIES.forEach(function (dex) {
		for (var name in dex) {
			if (!remixMasked(name)) continue;
			for (var s in dex[name].bs) dex[name].bs[s] = 0;
			dex[name].unrevealed = true;
			delete dex[name].abilities; delete dex[name].ab;
		}
	});
	for (var g = 1; g <= 9; g++) for (var sp of calc.Generations.get(g).species) {
		if (!remixMasked(sp.name)) continue;
		for (var st in sp.baseStats) sp.baseStats[st] = 0;
		delete sp.abilities;
	}
	[typeof REMIX_SINGLE_ABILITY === "undefined" ? {} : REMIX_SINGLE_ABILITY, typeof REMIX_MEGA_ABILITIES === "undefined" ? {} : REMIX_MEGA_ABILITIES].forEach(function (t) {
		for (var n in t) if (remixMasked(n)) delete t[n];
	});
	// what a signature item does for an unrevealed Pokemon doesn't show through the calc either
	for (var it in typeof REMIX_ITEM_EFFECTS === "undefined" ? {} : REMIX_ITEM_EFFECTS) (REMIX_ITEM_EFFECTS[it] || []).forEach(function (r) {
		if (r.species) r.species = r.species.filter(function (n) { return !remixMasked(n); }).concat("(unrevealed)");
	});
	// signature items can't be picked (item boxes, Doubles AI, imported sets) until one of their Pokemon is revealed, so
	// nobody can work out what they do or who holds them by trying them
	calc.ITEMS.forEach(function (list, g) {
		calc.ITEMS[g] = list.filter(function (it) { return typeof RemixView !== "undefined" && !RemixView.itemMasked(it); });
	});
})();

// The two Pokemon in the calc: the unrevealed ones' names ([] = calculate as usual)
function remixUnrevealedNow() {
	if (!REMIX_PUB) return [];
	return ["#p1", "#p2"].map(function (p) { return remixCurrentSpecies($(p)); }).filter(function (n, i, l) { return n && remixMasked(n) && l.indexOf(n) === i; });
}
function remixUnrevealedText(names) {
	return names.join(" and ") + (names.length > 1 ? " aren't" : " isn't") + " revealed yet, so there's nothing to calculate. Stats and abilities show up here once " +
		(names.length > 1 ? "they are" : "it is") + ".";
}
function remixShowUnrevealed() {
	var names = remixUnrevealedNow();
	["#p1", "#p2"].forEach(function (p) {
		if (!$(p).find(".remix-unrev-label").length) $("<div class='remix-unrev-label'>Stats: Unrevealed</div>").insertBefore($(p).find(".hp").closest("table"));
		$(p).toggleClass("rx-unrevealed", names.indexOf(remixCurrentSpecies($(p))) !== -1);
	});
	$("body").toggleClass("rx-noresult", !!names.length);
	if (!names.length) return;
	$("[id^=resultDamageL], [id^=resultDamageR]").text("Unrevealed");
	$("#mainResult").text(remixUnrevealedText(names));
	$("#damageValues").text("");
}
