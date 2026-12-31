function placeBsBtn() {
	var importBtn =
		"<button id='import' class='bs-btn bs-btn-default'>Import</button>";
	$("#import-1_wrapper").append(importBtn);

	$("#import.bs-btn").click(function () {
		var pokes = document.getElementsByClassName("import-team-text")[0].value;
		var name =
			document.getElementsByClassName("import-name-text")[0].value.trim() ===
			""
				? "Custom Set"
				: document.getElementsByClassName("import-name-text")[0].value;
		addSets(pokes, name);
	});
}

function ExportPokemon(pokeInfo) {
	var pokemon = createPokemon(pokeInfo);
	var EV_counter = 0;
	var finalText = "";
	finalText = pokemon.name + (pokemon.item ? " @ " + pokemon.item : "") + "\n";
	// Ability must be the line right after the name: the importer reads it from there.
	finalText += pokemon.ability ? "Ability: " + pokemon.ability + "\n" : "";
	finalText += "Level: " + pokemon.level + "\n";
	finalText +=
		pokemon.nature && gen > 2 ? pokemon.nature + " Nature" + "\n" : "";
	finalText +=
		pokemon.teraType && gen > 8 ? "Tera Type: " + pokemon.teraType + "\n" : "";
	if (gen > 2) {
		var EVs_Array = [];
		for (var stat in pokemon.evs) {
			var ev = pokemon.evs[stat] ? pokemon.evs[stat] : 0;
			if (ev > 0) {
				EVs_Array.push(ev + " " + calc.Stats.displayStat(stat));
			}
			EV_counter += ev;
			if (EV_counter > 510) break;
		}
		if (EVs_Array.length > 0) {
			finalText += "EVs: ";
			finalText += serialize(EVs_Array, " / ");
			finalText += "\n";
		}
	}

	var IVs_Array = [];
	for (var stat in pokemon.ivs) {
		var iv = pokemon.ivs[stat] ? pokemon.ivs[stat] : 0;
		if (iv < 31) {
			IVs_Array.push(iv + " " + calc.Stats.displayStat(stat));
		}
	}
	if (IVs_Array.length > 0) {
		finalText += "IVs: ";
		finalText += serialize(IVs_Array, " / ");
		finalText += "\n";
	}

	for (var i = 0; i < 4; i++) {
		var moveName = pokemon.moves[i].name;
		if (moveName !== "(No Move)") {
			finalText += "- " + moveName + "\n";
		}
	}
	finalText = finalText.trim();
	$("textarea.import-team-text").val(finalText);
	return finalText;
}

// One saved set as Showdown text (same layout as ExportPokemon).
var REMIX_STAT_LABEL = {hp: "HP", at: "Atk", df: "Def", sa: "SpA", sd: "SpD", sp: "Spe"};
function remixSetText(species, set) {
	var t = species + (set.item ? " @ " + set.item : "") + "\n";
	if (set.ability) t += "Ability: " + set.ability + "\n";
	t += "Level: " + (set.level || 100) + "\n";
	if (set.nature) t += set.nature + " Nature\n";
	var evs = [], ivs = [];
	for (var s in REMIX_STAT_LABEL) {
		if (set.evs && set.evs[s] > 0) evs.push(set.evs[s] + " " + REMIX_STAT_LABEL[s]);
		if (set.ivs && set.ivs[s] !== undefined && set.ivs[s] < 31) ivs.push(set.ivs[s] + " " + REMIX_STAT_LABEL[s]);
	}
	if (evs.length) t += "EVs: " + evs.join(" / ") + "\n";
	if (ivs.length) t += "IVs: " + ivs.join(" / ") + "\n";
	(set.moves || []).forEach(function (m) { if (m && m !== "(No Move)") t += "- " + m + "\n"; });
	return t.trim();
}

// Every imported set, in the order shown in your team box, then any others.
function remixExportAllSets() {
	var customsets = {};
	try { customsets = JSON.parse(localStorage.customsets || "{}"); } catch (e) {}
	var done = {}, out = [];
	var add = function (species, setName) {
		var key = species + "|" + setName;
		if (done[key] || !customsets[species] || !customsets[species][setName]) return;
		done[key] = true;
		out.push(remixSetText(species, customsets[species][setName]));
	};
	$("#p1 img.trainer-pok").each(function () {
		var id = this.getAttribute("data-id") || "";
		var open = id.indexOf(" (");
		if (open > 0) add(id.substring(0, open), id.substring(open + 2, id.lastIndexOf(")")));
	});
	for (var species in customsets) {
		if (species === "Aegislash-Shield") continue; // stored twice with Aegislash-Blade
		for (var setName in customsets[species]) add(species, setName);
	}
	var text = out.join("\n\n");
	$("textarea.import-team-text").val(text);
	if (!out.length) alert("No saved sets to export yet.");
	return text;
}

$("#exportL").click(function () {
	ExportPokemon($("#p1"));
});

$("#exportR").click(function () {
	ExportPokemon($("#p2"));
});

function serialize(array, separator) {
	var text = "";
	for (var i = 0; i < array.length; i++) {
		if (i < array.length - 1) {
			text += array[i] + separator;
		} else {
			text += array[i];
		}
	}
	return text;
}

function getAbility(row) {
	var ability = row[1] ? row[1].trim().replace(/^Steel Wool$/, "Abrasive Coat") : ""; // Remix: its name until 12-26, RemixHex still writes it
	if (calc.ABILITIES[7].indexOf(ability) !== -1) return ability;
}

function getTeraType(row) {
	var teraType = row[1] ? row[1].trim() : "";
	if (Object.keys(calc.TYPE_CHART[9]).slice(1).indexOf(teraType) !== -1)
		return teraType;
}

function statToLegacyStat(stat) {
	switch (stat) {
		case "hp":
			return "hp";
		case "atk":
			return "at";
		case "def":
			return "df";
		case "spa":
			return "sa";
		case "spd":
			return "sd";
		case "spe":
			return "sp";
	}
}

function getStats(currentPoke, rows, offset) {
	currentPoke.nature = "Serious";
	var currentEV;
	var currentIV;
	var currentAbility;
	var currentTeraType;
	var currentNature;
	currentPoke.level = 100;
	for (var x = offset; x < offset + 9; x++) {
		var currentRow = rows[x] ? rows[x].split(/[/:]/) : "";
		var evs = {};
		var ivs = {};
		var ev;
		var j;

		switch (currentRow[0]) {
			case "Level":
				currentPoke.level = parseInt(currentRow[1].trim());
				break;
			case "EVs":
				for (j = 1; j < currentRow.length; j++) {
					currentEV = currentRow[j].trim().split(" ");
					currentEV[1] = statToLegacyStat(currentEV[1].toLowerCase());
					evs[currentEV[1]] = parseInt(currentEV[0]);
				}
				currentPoke.evs = evs;
				break;
			case "IVs":
				for (j = 1; j < currentRow.length; j++) {
					currentIV = currentRow[j].trim().split(" ");
					currentIV[1] = statToLegacyStat(currentIV[1].toLowerCase());
					ivs[currentIV[1]] = parseInt(currentIV[0]);
				}
				currentPoke.ivs = ivs;
				break;
		}
		currentAbility = rows[x] ? rows[x].trim().split(":") : "";
		if (currentAbility[0] == "Ability") {
			currentPoke.ability = currentAbility[1].trim();
		}

		currentTeraType = rows[x] ? rows[x].trim().split(":") : "";
		if (currentTeraType[0] == "Tera Type") {
			currentPoke.teraType = currentTeraType[1].trim();
		}

		var currentBall = rows[x] ? rows[x].trim().split(":") : "";
		if (currentBall[0] == "Ball" && currentBall[1]) currentPoke.ball = currentBall[1].trim(); // Remix: RemixHex writes the Poke Ball

		if (/^Shiny: *Yes$/i.test((rows[x] || "").trim()) && !rows.slice(offset, x).some(function (r) { return !r.trim(); })) currentPoke.shiny = true; // Remix: its shiny art in the player team layout (not the next Pokémon's line: the loop reads past the empty one)

		currentNature = rows[x] ? rows[x].trim().split(" ") : "";
		if (currentNature[1] == "Nature") {
			currentPoke.nature = currentNature[0];
		}
	}
	return currentPoke;
}

function getItem(currentRow, j) {
	for (; j < currentRow.length; j++) {
		var item = remixItemName(currentRow[j].trim());
		// Current gen's list first: Remix items (e.g. Petrified Wood) are only in the Gen 7 list.
		var genItems = calc.ITEMS[typeof gen !== "undefined" ? gen : 9] || calc.ITEMS[9];
		if (genItems.indexOf(item) != -1 || calc.ITEMS[9].indexOf(item) != -1) {
			return item;
		}
	}
}

function getMoves(currentPoke, rows, offset) {
	var movesFound = false;
	var moves = [];
	for (var x = offset; x < offset + 12; x++) {
		if (rows[x]) {
			if (rows[x][0] == "-") {
				movesFound = true;
				var move = rows[x]
					.substr(2, rows[x].length - 2)
					.replace("[", "")
					.replace("]", "")
					.replace("  ", "");
				moves.push(move);
			} else {
				if (movesFound == true) {
					break;
				}
			}
		}
	}
	currentPoke.moves = moves;
	return currentPoke;
}

function addToDex(poke) {
	var dexObject = {};
	if ($("#randoms").prop("checked")) {
		if (GEN9RANDOMBATTLE[poke.name] == undefined)
			GEN9RANDOMBATTLE[poke.name] = {};
		if (GEN8RANDOMBATTLE[poke.name] == undefined)
			GEN8RANDOMBATTLE[poke.name] = {};
		if (GEN7RANDOMBATTLE[poke.name] == undefined)
			GEN7RANDOMBATTLE[poke.name] = {};
		if (GEN6RANDOMBATTLE[poke.name] == undefined)
			GEN6RANDOMBATTLE[poke.name] = {};
		if (GEN5RANDOMBATTLE[poke.name] == undefined)
			GEN5RANDOMBATTLE[poke.name] = {};
		if (GEN4RANDOMBATTLE[poke.name] == undefined)
			GEN4RANDOMBATTLE[poke.name] = {};
		if (GEN3RANDOMBATTLE[poke.name] == undefined)
			GEN3RANDOMBATTLE[poke.name] = {};
		if (GEN2RANDOMBATTLE[poke.name] == undefined)
			GEN2RANDOMBATTLE[poke.name] = {};
		if (GEN1RANDOMBATTLE[poke.name] == undefined)
			GEN1RANDOMBATTLE[poke.name] = {};
	} else {
		if (SETDEX_SV[poke.name] == undefined) SETDEX_SV[poke.name] = {};
		if (SETDEX_SS[poke.name] == undefined) SETDEX_SS[poke.name] = {};
		if (SETDEX_SM[poke.name] == undefined) SETDEX_SM[poke.name] = {};
		if (SETDEX_XY[poke.name] == undefined) SETDEX_XY[poke.name] = {};
		if (SETDEX_BW[poke.name] == undefined) SETDEX_BW[poke.name] = {};
		if (SETDEX_DPP[poke.name] == undefined) SETDEX_DPP[poke.name] = {};
		if (SETDEX_ADV[poke.name] == undefined) SETDEX_ADV[poke.name] = {};
		if (SETDEX_GSC[poke.name] == undefined) SETDEX_GSC[poke.name] = {};
		if (SETDEX_RBY[poke.name] == undefined) SETDEX_RBY[poke.name] = {};
	}
	if (poke.ability !== undefined) {
		dexObject.ability = poke.ability;
	}
	if (poke.teraType !== undefined) {
		dexObject.teraType = poke.teraType;
	}
	dexObject.level = poke.level;
	dexObject.evs = poke.evs;
	dexObject.ivs = poke.ivs;
	dexObject.moves = poke.moves;
	dexObject.nature = poke.nature;
	dexObject.item = poke.item;
	dexObject.isCustomSet = poke.isCustomSet;
	var customsets;
	if (localStorage.customsets) {
		customsets = JSON.parse(localStorage.customsets);
	} else {
		customsets = {};
	}
	if (!customsets[poke.name]) {
		customsets[poke.name] = {};
	}
	customsets[poke.name][poke.nameProp] = dexObject;
	if (poke.name === "Aegislash-Blade") {
		if (!customsets["Aegislash-Shield"]) {
			customsets["Aegislash-Shield"] = {};
		}
		customsets["Aegislash-Shield"][poke.nameProp] = dexObject;
	}
	updateDex(customsets);
}

function updateDex(customsets) {
	for (var pokemon in customsets) {
		for (var moveset in customsets[pokemon]) {
			if (!SETDEX_SV[pokemon]) SETDEX_SV[pokemon] = {};
			SETDEX_SV[pokemon][moveset] = customsets[pokemon][moveset];
			if (!SETDEX_SS[pokemon]) SETDEX_SS[pokemon] = {};
			SETDEX_SS[pokemon][moveset] = customsets[pokemon][moveset];
			if (!SETDEX_SM[pokemon]) SETDEX_SM[pokemon] = {};
			SETDEX_SM[pokemon][moveset] = customsets[pokemon][moveset];
			if (!SETDEX_XY[pokemon]) SETDEX_XY[pokemon] = {};
			SETDEX_XY[pokemon][moveset] = customsets[pokemon][moveset];
			if (!SETDEX_BW[pokemon]) SETDEX_BW[pokemon] = {};
			SETDEX_BW[pokemon][moveset] = customsets[pokemon][moveset];
			if (!SETDEX_DPP[pokemon]) SETDEX_DPP[pokemon] = {};
			SETDEX_DPP[pokemon][moveset] = customsets[pokemon][moveset];
			if (!SETDEX_ADV[pokemon]) SETDEX_ADV[pokemon] = {};
			SETDEX_ADV[pokemon][moveset] = customsets[pokemon][moveset];
			if (!SETDEX_GSC[pokemon]) SETDEX_GSC[pokemon] = {};
			SETDEX_GSC[pokemon][moveset] = customsets[pokemon][moveset];
			if (!SETDEX_RBY[pokemon]) SETDEX_RBY[pokemon] = {};
			SETDEX_RBY[pokemon][moveset] = customsets[pokemon][moveset];
		}
	}
	localStorage.customsets = JSON.stringify(customsets);
}

function addSets(pokes, name) {
	var rows = pokes.split("\n");
	var currentRow;
	var currentPoke;
	var addedpokes = 0;
	for (var i = 0; i < rows.length; i++) {
		currentRow = rows[i].split(/[()@]/);
		for (var j = 0; j < currentRow.length; j++) {
			currentRow[j] = checkExeptions(currentRow[j].trim());
			if (calc.SPECIES[9][currentRow[j].trim()] !== undefined) {
				currentPoke = calc.SPECIES[9][currentRow[j].trim()];
				currentPoke.name = currentRow[j].trim();
				currentPoke.item = getItem(currentRow, j + 1);
				if (j === 1 && currentRow[0].trim()) {
					currentPoke.nameProp = currentRow[0].trim();
				} else {
					currentPoke.nameProp = name;
				}
				currentPoke.isCustomSet = true;
				currentPoke.ability = getAbility(rows[i + 1].split(":"));
				currentPoke.teraType = getTeraType(rows[i + 1].split(":"));
				currentPoke = getStats(currentPoke, rows, i + 1);
				currentPoke = getMoves(currentPoke, rows, i);
				addToDex(currentPoke);
				addedpokes++;
			}
		}
	}
	if (addedpokes > 0) {
		alert("Successfully imported " + addedpokes + " set(s)");
		$(allPokemon("#importedSetsOptions")).css("display", "inline");
	} else {
		alert("No sets imported, please check your syntax and try again");
	}
}

// Remix: names from older exports / RemixHex builds -> the site's current name
var REMIX_IMPORT_ALIASES = {"Minior-Red": "Minior-Twinkle", "Minior-Fairy": "Minior-Twinkle", "Minior-Fire": "Minior-Blaze",
	"Minior-Electric": "Minior-Surge", "Minior-Grass": "Minior-Verdant", "Minior-Water": "Minior-Tidal", "Minior-Ice": "Minior-Frost",
	"Minior-Dragon": "Minior-Draco", "Minior": "Minior-Meteor"};
function checkExeptions(poke) {
	if (poke && calc.SPECIES[9][poke] === undefined) {
		var alias = REMIX_IMPORT_ALIASES[poke] ||
			(typeof REMIX_SPECIES_RENAMES !== "undefined" && REMIX_SPECIES_RENAMES.rename && REMIX_SPECIES_RENAMES.rename[poke]);
		if (alias && calc.SPECIES[9][alias] !== undefined) return alias;
	}
	switch (poke) {
		case "Aegislash":
			poke = "Aegislash-Blade";
			break;
		// case "Basculin-Blue-Striped":
		// 	poke = "Basculin";
		// 	break;
		case "Mimikyu-Busted-Totem":
			poke = "Mimikyu-Totem";
			break;
		case "Mimikyu-Busted":
			poke = "Mimikyu";
			break;
		case "Pikachu-Belle":
		case "Pikachu-Cosplay":
		case "Pikachu-Libre":
		case "Pikachu-Original":
		case "Pikachu-Partner":
		case "Pikachu-PhD":
		case "Pikachu-Pop-Star":
		case "Pikachu-Rock-Star":
			poke = "Pikachu";
			break;
		case "Vivillon-Fancy":
		case "Vivillon-Pokeball":
			poke = "Vivillon";
			break;
		case "Florges-White":
		case "Florges-Blue":
		case "Florges-Orange":
		case "Florges-Yellow":
			poke = "Florges";
			break;
		case "Deerling-Spring":
		case "Deerling-Summer":
		case "Deerling-Autumn":
		case "Deerling-Winter":
			poke = "Deerling";
			break;
		case "Sawsbuck-Spring":
		case "Sawsbuck-Summer":
		case "Sawsbuck-Autumn":
		case "Sawsbuck-Winter":
			poke = "Sawsbuck";
			break;
	}
	return poke;
}

$(allPokemon("#clearThisSet")).click(function () {
	var playerText = document.querySelector('.calc-trigger.player .select2-chosen').textContent;
	var name = playerText.split(' (')[0];

	var customsets;
	if (localStorage.customsets) {
		customsets = JSON.parse(localStorage.customsets);
	} else {
		customsets = {};
	}

	if (customsets[name]) {
		if (
			confirm(
				"Are you sure you want to delete your " + name + " Custom Set? This action cannot be undone."
			)
		) {
			customsets[name] = {};
			updateDex(customsets);
			alert("Your Custom Set was successfully deleted. Please refresh the page.");
			$(allPokemon("#importedSetsOptions")).css("display", "inline");
		}
	}
});

$(allPokemon("#clearSets")).click(function () {
	if (
		confirm(
			"Are you sure you want to delete ALL your custom sets? This action cannot be undone."
		)
	) {
		localStorage.removeItem("customsets");
		alert("Custom Sets successfully cleared. Please refresh the page.");
		$(allPokemon("#importedSetsOptions")).hide();
		loadDefaultLists();
	}
});

$(allPokemon("#importedSets")).click(function () {
	var pokeID = $(this).closest(".poke-info").prop("id"); // the panel (p1 / p2)
	var showCustomSets = $(this).prop("checked");
	if (showCustomSets) {
		loadCustomList(pokeID);
	} else {
		loadDefaultLists();
	}
});

$(document).ready(function () {
	var customSets;
	placeBsBtn();
	if (localStorage.customsets) {
		customSets = JSON.parse(localStorage.customsets);
		updateDex(customSets);
		$(allPokemon("#importedSetsOptions")).css("display", "inline");
		// Remix: a remembered imported set that opened before these were loaded: load it again properly.
		$(".poke-info input.set-selector").each(function () {
			var id = $(this).val() || "", open = id.indexOf(" (");
			if (open < 0) return;
			var species = id.substring(0, open), setName = id.substring(open + 2, id.lastIndexOf(")"));
			if (customSets[species] && customSets[species][setName]) $(this).change();
		});
	} else {
		loadDefaultLists();
	}
});

// Remix: drag Pokémon from RemixHex (one, several or the whole party) onto the calculator = the same as Import.
// RemixHex sends the files and the set text together; only the text is used here.
(function () {
	function fromHex(ev) {
		var t = ev.dataTransfer && ev.dataTransfer.types ? Array.prototype.slice.call(ev.dataTransfer.types) : [];
		return t.indexOf("Files") > -1 && t.indexOf("text/plain") > -1 && !!document.querySelector(".import-team-text");
	}
	var away;
	function sign(on) {
		var s = document.getElementById("hex-drop");
		if (!on) { if (s) s.remove(); return; }
		if (s) return;
		s = document.createElement("div");
		s.id = "hex-drop";
		s.textContent = "Drop to import";
		s.style.cssText = "position:fixed;inset:0;z-index:99999;pointer-events:none;display:flex;align-items:center;justify-content:center;background:rgba(18,16,23,.72);color:#fff;font:700 30px Verdana,sans-serif;border:3px solid #8a5ab8;box-sizing:border-box";
		document.body.appendChild(s);
	}
	document.addEventListener("dragover", function (ev) {
		if (!fromHex(ev)) return;
		ev.preventDefault();
		ev.dataTransfer.dropEffect = "copy";
		sign(true);
		clearTimeout(away);
		away = setTimeout(function () { sign(false); }, 400); // dragover repeats all the time while something is held over the page
	});
	document.addEventListener("drop", function (ev) {
		if (!fromHex(ev)) return;
		ev.preventDefault();
		clearTimeout(away);
		sign(false);
		var text = ev.dataTransfer.getData("text/plain").replace(/\r/g, "").trim();
		if (!text) return;
		document.querySelector(".import-team-text").value = text;
		$("#import.bs-btn").trigger("click");
	});
})();
