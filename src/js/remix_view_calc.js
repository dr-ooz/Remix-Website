// Public view, calc side (remix_view.js decides which view). Runs after the calc's data and before anything reads it, so
// every feature (damage, type charts, Doubles AI, team layouts) already gets the hidden version:
//  - no trainer sets at all; unrevealed Pokemon have 0 base stats and no abilities, but keep their types;
//    signature items with no revealed holder can be picked, but they're gray, stay unticked and do nothing.
var REMIX_PUB = typeof RemixView === "undefined" || RemixView.pub;
function remixMasked(name) { return REMIX_PUB && (typeof RemixView === "undefined" || RemixView.masked(name)); }
// The 18 type items' basic 1.2x isn't a secret: any revealed Pokemon can use it from the start. Their signature effects
// only work for their own Pokemon, so those stay hidden until that Pokemon is revealed.
var REMIX_TYPE_ITEMS = ["Silk Scarf", "Charcoal", "Mystic Water", "Magnet", "Miracle Seed", "Never-Melt Ice", "Chi Bracelet", "Poison Barb", "Soft Sand",
	"Sharp Beak", "Kaleidoscope", "Silver Powder", "Hard Stone", "Spell Tag", "Dragon Fang", "Black Glasses", "Metal Coat", "Fairy Flower"];
function remixItemUnrevealed(item) {
	return REMIX_PUB && REMIX_TYPE_ITEMS.indexOf(item) === -1 && (typeof RemixView === "undefined" || RemixView.itemMasked(item));
}
// Signature item none of whose Pokemon is revealed yet: it shows in the lists but can't be switched on. An unrevealed
// Pokemon can't switch on ANY signature item (locking only its own would give away which ones are its own).
function remixItemLocked(item, name) {
	return !!item && REMIX_PUB && (remixItemUnrevealed(item) ||
		!!name && typeof REMIX_ITEM_REVEAL !== "undefined" && !!REMIX_ITEM_REVEAL[item] && remixMasked(name));
}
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
	// locked items do nothing anywhere, whatever the tick box says: the page's own item rules (auto status, number of
	// hits, side effects) are gone, and every Pokemon is built without the item
	for (var li in typeof REMIX_ITEM_EFFECTS === "undefined" ? {} : REMIX_ITEM_EFFECTS) if (remixItemLocked(li)) delete REMIX_ITEM_EFFECTS[li];
	var RealPokemon = calc.Pokemon;
	var SafePokemon = function (gen, name, options) {
		if (options && remixItemLocked(options.item, name)) options = Object.assign({}, options, {item: undefined});
		return new RealPokemon(gen, name, options);
	};
	SafePokemon.prototype = RealPokemon.prototype;
	Object.keys(RealPokemon).concat(Object.getOwnPropertyNames(RealPokemon)).forEach(function (k) {
		if (typeof RealPokemon[k] === "function") SafePokemon[k] = RealPokemon[k];
	});
	calc.Pokemon = SafePokemon;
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

// Item box of a locked item: gray and unticked; ticking it only says why.
function remixMarkLockedItems() {
	if (REMIX_PUB) $(".poke-info").each(function () {
		var name = remixCurrentSpecies($(this));
		$(this).find("select.item option").each(function () { $(this).toggleClass("rx-locked", remixItemLocked(this.value, name)); });
	});
}
function remixLockedPop(box) {
	$(".rx-lockpop").remove();
	// kept inside the item row, so it stays with it when the page moves
	var row = box.parent().css("position", "relative");
	var pop = $("<div class='rx-lockpop' role='status'></div>").text(remixItemUnrevealed(box.closest(".poke-info").find("select.item").val()) ? "This item isn't revealed yet!" : "This Pokémon isn't revealed yet!").appendTo(row);
	pop.css({left: box[0].offsetLeft - 12 + "px", bottom: row[0].clientHeight - box[0].offsetTop + 9 + "px"});
	clearTimeout(remixLockedPop.t);
	remixLockedPop.t = setTimeout(function () { pop.remove(); }, 2600);
}
if (REMIX_PUB) $(document).on("click", ".remix-item-on", function (e) {
	if (!remixHeldLocked($(this).closest(".poke-info"))) return;
	e.preventDefault();
	remixLockedPop($(this));
}).on("change", "select.item", function (e) {
	if (e.originalEvent && remixHeldLocked($(this).closest(".poke-info"))) remixLockedPop($(this).closest(".poke-info").find(".remix-item-on")); // picked by hand
});
