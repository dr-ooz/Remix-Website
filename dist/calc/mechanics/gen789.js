"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __read = (this && this.__read) || function (o, n) {
    var m = typeof Symbol === "function" && o[Symbol.iterator];
    if (!m) return o;
    var i = m.call(o), r, ar = [], e;
    try {
        while ((n === void 0 || n-- > 0) && !(r = i.next()).done) ar.push(r.value);
    }
    catch (error) { e = { error: error }; }
    finally {
        try {
            if (r && !r.done && (m = i["return"])) m.call(i);
        }
        finally { if (e) throw e.error; }
    }
    return ar;
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
var __values = (this && this.__values) || function(o) {
    var s = typeof Symbol === "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length === "number") return {
        next: function () {
            if (o && i >= o.length) o = void 0;
            return { value: o && o[i++], done: !o };
        }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
};
exports.__esModule = true;

var util_1 = require("../util");
var items_1 = require("../items");
var move_1 = require("../move");
var result_1 = require("../result");
var util_2 = require("./util");
function calculateSMSSSV(gen, attacker, defender, move, field) {
    if (gen.num === 7 && remixHasTrifecta(attacker) && move.hasType("Normal") && move.category !== "Status" &&
        !move.remixTrifectaType) {
        var locked = move.overrides && move.overrides.remixTrifectaType;
        move.remixTrifectaType = locked || remixTrifectaPick(gen, attacker, [defender], field);
    }
    (0, util_2.checkAirLock)(attacker, field);
    (0, util_2.checkAirLock)(defender, field);
    (0, util_2.checkForecast)(attacker, field.weather);
    (0, util_2.checkForecast)(defender, field.weather);
    (0, util_2.checkItem)(attacker, field.isMagicRoom);
    (0, util_2.checkItem)(defender, field.isMagicRoom);
    (0, util_2.checkWonderRoom)(attacker, field.isWonderRoom);
    (0, util_2.checkWonderRoom)(defender, field.isWonderRoom);
    (0, util_2.checkSeedBoost)(attacker, field);
    (0, util_2.checkSeedBoost)(defender, field);
    (0, util_2.checkDauntlessShield)(attacker, gen);
    (0, util_2.checkDauntlessShield)(defender, gen);
    (0, util_2.computeFinalStats)(gen, attacker, defender, field, "def", "spd", "spe");
    (0, util_2.checkIntimidate)(gen, attacker, defender);
    (0, util_2.checkIntimidate)(gen, defender, attacker);
    (0, util_2.checkDownload)(attacker, defender, field.isWonderRoom);
    (0, util_2.checkDownload)(defender, attacker, field.isWonderRoom);
    (0, util_2.checkIntrepidSword)(attacker, gen);
    (0, util_2.checkIntrepidSword)(defender, gen);
    (0, util_2.computeFinalStats)(gen, attacker, defender, field, "atk", "spa");
    (0, util_2.checkInfiltrator)(attacker, field.defenderSide);
    (0, util_2.checkInfiltrator)(defender, field.attackerSide);
    var desc = {
        attackerName: attacker.name,
        attackerTera: attacker.teraType,
        moveName: move.name,
        defenderName: defender.name,
        defenderTera: defender.teraType,
        isDefenderDynamaxed: defender.isDynamaxed,
        isWonderRoom: field.isWonderRoom
    };
    var result = new result_1.Result(gen, attacker, defender, move, field, 0, desc);
    if (move.category === "Status" && !move.named("Nature Power")) {
        return result;
    }
    var breaksProtect = move.breaksProtect ||
        move.isZ ||
        attacker.isDynamaxed ||
        (attacker.hasAbility("Unseen Fist") && move.flags.contact);
    if (field.defenderSide.isProtected && !breaksProtect) {
        desc.isProtected = true;
        return result;
    }
    var defenderIgnoresAbility = defender.hasAbility("Power Construct", "Full Metal Body", "Neutralizing Gas", "Prism Armor", "Shadow Shield", "Energy Shield", "Resilient", "Birds' Eye View");
    var attackerIgnoresAbility = attacker.hasAbility("Mold Breaker", "Teravolt", "Turboblaze");
    var moveIgnoresAbility = move.named("G-Max Drum Solo", "G-Max Fire Ball", "G-Max Hydrosnipe", "Light That Burns the Sky", "Menacing Moonraze Maelstrom", "Moongeist Beam", "Searing Sunraze Smash", "Sunsteel Strike") || !!(move.remix && move.remix.ignoresAbilities);
    if (!defenderIgnoresAbility &&
        !defender.hasAbility("Poison Heal") &&
        (attackerIgnoresAbility || moveIgnoresAbility)) {
        if (attackerIgnoresAbility)
            desc.attackerAbility = attacker.ability;
        if (defender.hasItem("Ability Shield")) {
            desc.defenderItem = defender.item;
        }
        else {
            defender.ability = "";
        }
    }
    var remixCritImmune = gen.num === 7 && (defender.hasAbility("Oblivious", "Scribble", "Schooling") ||
        defender.remixItemFx().critImmune ||
        defender.named("Darmanitan-Zen"));
    var isCritical = !defender.hasAbility("Battle Armor", "Shell Armor") &&
        !remixCritImmune &&
        !field.defenderSide.isLuckyChant &&
        (move.isCrit || attacker.remixItemFx().alwaysCrit ||
            (gen.num === 7 && !!move.remix && move.remix.highCrit &&
                (attacker.hasItem("Scope Lens", "Razor Claw") || attacker.hasAbility("Super Luck"))) ||
            (attacker.hasAbility("Merciless") &&
                (gen.num === 7 ? !!defender.status : defender.hasStatus("psn", "tox"))) ||
            (gen.num === 7 && attacker.hasAbility("Plague") && attacker.named("Raticate-Plague") && !!defender.status &&
                attacker.curHP() <= Math.floor(attacker.maxHP() / 5))) &&
        move.timesUsed === 1;
    var type = move.type;
    if (move.named("Weather Ball")) {
        var holdingUmbrella = attacker.hasItem("Utility Umbrella");
        type =
            field.hasWeather("Sun", "Harsh Sunshine") && !holdingUmbrella
                ? "Fire"
                : field.hasWeather("Rain", "Heavy Rain") && !holdingUmbrella
                    ? "Water"
                    : field.hasWeather("Sand")
                        ? "Rock"
                        : field.hasWeather("Hail", "Snow")
                            ? "Ice"
                            : "Normal";
        desc.weather = field.weather;
        desc.moveType = type;
    }
    else if (move.named("Ancient Force") &&
        attacker.item &&
        attacker.item.includes("Plate")) {
        type = (0, items_1.getItemBoostType)(attacker.item);
    }
    else if (move.named("Techno Blast") &&
        attacker.item &&
        attacker.item.includes("Drive")) {
        type = (0, items_1.getTechnoBlast)(attacker.item);
    }
    else if (move.named("Multi-Attack") &&
        attacker.item &&
        attacker.item.includes("Memory")) {
        type = (0, items_1.getMultiAttack)(attacker.item);
    }
    else if (move.named("Natural Gift") &&
        attacker.item &&
        attacker.item.includes("Berry")) {
        var gift = (0, items_1.getNaturalGift)(gen, attacker.item);
        type = gift.t;
        desc.moveType = type;
        desc.attackerItem = attacker.item;
    }
    else if (move.named("Nature Power") ||
        (move.named("Terrain Pulse") && (0, util_2.isGrounded)(attacker, field))) {
        type = field.hasTerrain("Electric")
            ? "Electric"
            : field.hasTerrain("Grassy")
                ? "Grass"
                : field.hasTerrain("Misty")
                    ? "Fairy"
                    : field.hasTerrain("Psychic")
                        ? "Psychic"
                        : "Normal";
        desc.terrain = field.terrain;
        desc.moveType = type;
    }
    else if (move.named("Revelation Dance") || (move.remix && move.remix.matchUserType)) {
        type = attacker.types[0];
    }
    else if (move.named("Aura Wheel")) {
        if (attacker.named("Morpeko")) {
            type = "Electric";
        }
        else if (attacker.named("Morpeko-Hangry")) {
            type = "Dark";
        }
    }
    else if (move.named("Raging Bull")) {
        if (attacker.named("Tauros-Paldea-Combat")) {
            type = "Fighting";
        }
        else if (attacker.named("Tauros-Paldea-Blaze")) {
            type = "Fire";
        }
        else if (attacker.named("Tauros-Paldea-Aqua")) {
            type = "Water";
        }
    }
    var hasAteAbilityTypeChange = false;
    var isAerilate = false;
    var isPixilate = false;
    var isRefrigerate = false;
    var isGalvanize = false;
    var isLiquidVoice = false;
    var isNormalize = false;
    var isRemixAte = false;
    var noTypeChange = move.named("Revelation Dance", "Ancient Force", "Nature Power", "Techno Blast", "Multi Attack", "Natural Gift", "Weather Ball", "Terrain Pulse") ||
        (move.named("Tera Blast") && attacker.teraType) ||
        (move.remix && move.remix.matchUserType);
    if (!move.isZ && !noTypeChange) {
        var normal = move.hasType("Normal");
        if ((isAerilate = attacker.hasAbility("Aerilate") && normal)) {
            type = "Flying";
        }
        else if ((isGalvanize = attacker.hasAbility("Galvanize") && normal)) {
            type = "Electric";
        }
        else if ((isLiquidVoice =
            attacker.hasAbility("Liquid Voice") && !!move.flags.sound)) {
            type = "Water";
        }
        else if ((isPixilate = attacker.hasAbility("Pixilate") && normal)) {
            type = "Fairy";
        }
        else if ((isRefrigerate = attacker.hasAbility("Refrigerate") && normal)) {
            type = "Ice";
        }
        else if ((isRemixAte = gen.num === 7 && normal && !!move.remixTrifectaType && remixHasTrifecta(attacker))) {
            type = move.remixTrifectaType;
            if (!attacker.hasAbility("Trifecta"))
                desc.attackerItem = attacker.item;
        }
        else if ((isRemixAte = gen.num === 7 && attacker.hasAbility("Incinerate") && normal)) {
            type = "Fire";
        }
        else if ((isRemixAte = gen.num === 7 && attacker.hasAbility("Plague") && attacker.named("Raticate-Plague") && normal)) {
            type = "Ghost";
        }
        else if ((isRemixAte = gen.num === 7 && attacker.hasAbility("Ectoplasm") && move.hasType("Poison"))) {
            type = "Ghost";
        }
        else if ((isRemixAte = gen.num === 7 && attacker.hasAbility("RKS System") && normal)) {
            type = attacker.types[0];
        }
        else if (gen.num === 7 && normal && attacker.hasAbility("Star Power") &&
            !attacker.named("Minior-Meteor") && attacker.types[1]) {
            type = attacker.types[1];
            desc.attackerAbility = attacker.ability;
        }
        else if (gen.num === 7 && normal && attacker.hasAbility("Amplifier") && !!move.flags.sound) {
            type = attacker.types[0];
            desc.attackerAbility = attacker.ability;
        }
        else if ((isRemixAte = gen.num === 7 && normal && !!attacker.remixItemFx().ate)) {
            type = attacker.remixItemFx().ate;
            desc.attackerItem = attacker.item;
        }
        else if ((isNormalize = attacker.hasAbility("Normalize"))) {
            type = "Normal";
        }
        if (isGalvanize ||
            isPixilate ||
            isRefrigerate ||
            isAerilate ||
            isNormalize ||
            isRemixAte) {
            desc.attackerAbility = attacker.ability;
            hasAteAbilityTypeChange = true;
        }
        else if (isLiquidVoice) {
            desc.attackerAbility = attacker.ability;
        }
    }
    if (move.named("Tera Blast") && attacker.teraType) {
        type = attacker.teraType;
    }
    move.type = type;
    if ((attacker.hasAbility("Triage") && move.drain) ||
        (attacker.hasAbility("Gale Wings") &&
            move.hasType("Flying") &&
            attacker.curHP() === attacker.maxHP())) {
        move.priority = 1;
        desc.attackerAbility = attacker.ability;
    }
    if (gen.num === 7 && attacker.remixItemFx().fullHpPriority && move.category !== "Status" &&
        attacker.curHP() === attacker.maxHP()) {
        move.priority += 1;
        desc.attackerItem = attacker.item;
    }
    if (gen.num === 7 && attacker.hasAbility("Rapid Fire") && !!move.remix && move.remix.rapidfire) {
        move.priority += 3;
    }
    if (gen.num === 7 && move.hasType("Poison")) {
        var extraSE = __spreadArray(__spreadArray([], __read((attacker.hasAbility("Corrosion") ? ["Steel", "Rock", "Ground"] : [])), false), __read((attacker.hasAbility("Neurotoxin") ? ["Psychic"] : [])), false);
        if (extraSE.length) {
            var remix = __assign({}, (move.remix || {}));
            remix.superEffectiveVs = __spreadArray(__spreadArray([], __read((remix.superEffectiveVs || [])), false), __read(extraSE), false);
            move.remix = remix;
        }
    }
    var isGhostRevealed = attacker.hasAbility("Scrappy") || field.defenderSide.isForesight;
    var isRingTarget = defender.hasItem("Ring Target") && !defender.hasAbility("Klutz");
    var type1Effectiveness = (0, util_2.getMoveEffectiveness)(gen, move, defender.types[0], isGhostRevealed, field.isGravity, isRingTarget);
    var type2Effectiveness = defender.types[1]
        ? (0, util_2.getMoveEffectiveness)(gen, move, defender.types[1], isGhostRevealed, field.isGravity, isRingTarget)
        : 1;
    var typeEffectiveness = type1Effectiveness * type2Effectiveness;
    if (defender.teraType) {
        typeEffectiveness = (0, util_2.getMoveEffectiveness)(gen, move, defender.teraType, isGhostRevealed, field.isGravity, isRingTarget);
    }
    var remixAddType = defender.remixItemFx().addType;
    if (remixAddType && !defender.teraType && !defender.types.includes(remixAddType)) {
        typeEffectiveness *= (0, util_2.getMoveEffectiveness)(gen, move, remixAddType, isGhostRevealed, field.isGravity, isRingTarget);
        desc.defenderItem = defender.item;
    }
    if (typeEffectiveness === 0 &&
        move.hasType("Ground") &&
        defender.hasItem("Iron Ball") &&
        !defender.hasAbility("Klutz")) {
        typeEffectiveness = 1;
    }
    if (typeEffectiveness === 0 && (move.named("Thousand Arrows") || (move.remix && move.remix.groundsTarget))) {
        typeEffectiveness = 1;
    }
    if (gen.num === 7 && move.flags.bullet && defender.hasAbility("Bulletproof") && typeEffectiveness > 0.5) {
        typeEffectiveness = 0.5;
        desc.defenderAbility = defender.ability;
    }
    if (typeEffectiveness === 0) {
        return result;
    }
    if ((move.named("Sky Drop") &&
        (defender.hasType("Flying") ||
            defender.weightkg >= 200 ||
            field.isGravity)) ||
        (move.named("Synchronoise") &&
            !defender.hasType(attacker.types[0]) &&
            (!attacker.types[1] || !defender.hasType(attacker.types[1]))) ||
        (move.named("Dream Eater") &&
            !(defender.hasStatus("slp") || defender.hasAbility("Comatose"))) ||
        (move.named("Steel Roller") && !field.terrain) ||
        (move.named("Poltergeist") && !defender.item)) {
        return result;
    }
    if ((field.hasWeather("Harsh Sunshine") && move.hasType("Water")) ||
        (field.hasWeather("Heavy Rain") && move.hasType("Fire"))) {
        desc.weather = field.weather;
        return result;
    }
    if (field.hasWeather("Strong Winds") &&
        defender.hasType("Flying") &&
        gen.types.get((0, util_1.toID)(move.type)).effectiveness["Flying"] > 1) {
        typeEffectiveness /= 2;
        desc.weather = field.weather;
    }
    if ((defender.hasAbility("Wonder Guard") && typeEffectiveness <= 1) ||
        (move.hasType("Grass") && defender.hasAbility("Sap Sipper")) ||
        (move.hasType("Fire") &&
            defender.hasAbility("Flash Fire", "Well-Baked Body")) ||
        (move.hasType("Water") &&
            defender.hasAbility("Dry Skin", "Storm Drain", "Water Absorb")) ||
        (move.hasType("Electric") &&
            !(move.remix && move.remix.ignoresAbsorb) &&
            defender.hasAbility("Lightning Rod", "Motor Drive", "Volt Absorb")) ||
        (move.hasType("Ground") &&
            !field.isGravity &&
            !(move.named("Thousand Arrows") || (move.remix && move.remix.groundsTarget)) &&
            !defender.hasItem("Iron Ball") &&
            defender.hasAbility("Levitate")) ||
        (gen.num !== 7 && move.flags.bullet && defender.hasAbility("Bulletproof")) ||
        (move.flags.sound &&
            !move.named("Clangorous Soul") &&
            defender.hasAbility("Soundproof")) ||
        (move.priority > 0 &&
            defender.hasAbility("Queenly Majesty", "Dazzling", "Armor Tail")) ||
        (move.hasType("Ground") && defender.hasAbility("Earth Eater")) ||
        (move.flags.wind && defender.hasAbility("Wind Rider")) ||
        (move.hasType("Fairy") && !isPixilate && defender.hasAbility("Sinister")) ||
        (gen.num === 7 && ((move.hasType("Dark") && defender.hasAbility("Ethereal")) ||
            (move.hasType("Fire") && defender.hasAbility("Unmeltable")) ||
            (move.hasType("Water") && defender.hasAbility("Hydration")) ||
            (move.hasType("Fire", "Ice", "Electric") && defender.hasAbility("Trifecta")) ||
            (move.hasType("Poison") && defender.hasAbility("Purification")) ||
            (move.priority > 0 && defender.hasAbility("Swiftness", "Elegance"))))) {
        desc.defenderAbility = defender.ability;
        return result;
    }
    if (gen.num === 7 && (defender.remixItemFx().immune.includes(move.type) ||
        (defender.remixItemFx().trifecta && move.hasType("Fire", "Ice", "Electric")))) {
        desc.defenderItem = defender.item;
        return result;
    }
    if (move.hasType("Ground") &&
        !(move.named("Thousand Arrows") || (move.remix && move.remix.groundsTarget)) &&
        !field.isGravity &&
        defender.hasItem("Air Balloon")) {
        desc.defenderItem = defender.item;
        return result;
    }
    if (move.priority > 0 &&
        field.hasTerrain("Psychic") &&
        (0, util_2.isGrounded)(defender, field)) {
        desc.terrain = field.terrain;
        return result;
    }
    var weightBasedMove = move.named("Heat Crash", "Heavy Slam", "Low Kick", "Grass Knot");
    if (defender.isDynamaxed && weightBasedMove) {
        return result;
    }
    desc.HPEVs = "".concat(defender.evs.hp, " HP");
    var fixedDamage = (0, util_2.handleFixedDamageMoves)(attacker, move);
    if (fixedDamage) {
        if (attacker.hasAbility("Parental Bond") ||
            attacker.hasAbility("Beatdown")) {
            result.damage = [fixedDamage, fixedDamage];
            desc.attackerAbility = attacker.ability;
        }
        else {
            result.damage = fixedDamage;
        }
        return result;
    }
    if (move.named("Final Gambit")) {
        result.damage = attacker.curHP();
        return result;
    }
    if (move.named("Guardian of Alola")) {
        var zLostHP = Math.floor((defender.curHP() * 3) / 4);
        if (field.defenderSide.isProtected &&
            attacker.item &&
            attacker.item.includes(" Z")) {
            zLostHP = Math.ceil(zLostHP / 4 - 0.5);
        }
        result.damage = zLostHP;
        return result;
    }
    if (move.named("Cosmic Chaos")) {
        var lostHP = field.defenderSide.isProtected
            ? 0
            : Math.floor(defender.curHP() / 2);
        result.damage = lostHP;
        return result;
    }
    if (move.named("Spectral Thief")) {
        var stat = void 0;
        for (stat in defender.boosts) {
            if (defender.boosts[stat]) {
                attacker.boosts[stat] += attacker.hasAbility("Contrary")
                    ? -defender.boosts[stat]
                    : defender.boosts[stat];
                if (attacker.boosts[stat] > 6)
                    attacker.boosts[stat] = 6;
                if (attacker.boosts[stat] < -6)
                    attacker.boosts[stat] = -6;
                attacker.stats[stat] = (0, util_2.getModifiedStat)(attacker.rawStats[stat], attacker.boosts[stat]);
            }
        }
    }
    if (move.hits > 1) {
        desc.hits = move.hits;
    }
    var turnOrder = attacker.stats.spe > defender.stats.spe ? "first" : "last";
    var basePower = calculateBasePowerSMSSSV(gen, attacker, defender, move, field, hasAteAbilityTypeChange, desc);
    if (basePower === 0) {
        return result;
    }
    var attack = calculateAttackSMSSSV(gen, attacker, defender, move, field, desc, isCritical);
    var attackSource = move.named("Foul Play") ? defender : attacker;
    if (move.named("Twilight Cannon", "Light That Burns The Sky") ||
        (move.named("Tera Blast") && attackSource.teraType)) {
        move.category =
            attackSource.stats.atk > attackSource.stats.spa ? "Physical" : "Special";
    }
    var attackStat = move.named("Shell Side Arm") &&
        (0, util_2.getShellSideArmCategory)(attacker, defender) === "Physical"
        ? "atk"
        : move.named("Body Press")
            ? "def"
            : move.category === "Special"
                ? "spa"
                : "atk";
    var defense = calculateDefenseSMSSSV(gen, attacker, defender, move, field, desc, isCritical);
    var hitsPhysical = move.overrideDefensiveStat === "def" ||
        move.category === "Physical" ||
        (move.named("Shell Side Arm") &&
            (0, util_2.getShellSideArmCategory)(attacker, defender) === "Physical");
    var defenseStat = hitsPhysical ? "def" : "spd";
    var baseDamage = (0, util_2.getBaseDamage)(attacker.level, basePower, attack, defense);
    var isSpread = field.gameType !== "Singles" &&
        ["allAdjacent", "allAdjacentFoes"].includes(move.target);
    if (isSpread) {
        baseDamage = (0, util_2.pokeRound)((0, util_2.OF32)(baseDamage * 3072) / 4096);
    }
    if (attacker.hasAbility("Parental Bond (Child)") ||
        attacker.hasAbility("Beatdown (Second Hit)")) {
        baseDamage = (0, util_2.pokeRound)((0, util_2.OF32)(baseDamage * 1024) / 4096);
    }
    if (field.hasWeather("Sun") &&
        move.named("Hydro Steam") &&
        !attacker.hasItem("Utility Umbrella")) {
        baseDamage = (0, util_2.pokeRound)((0, util_2.OF32)(baseDamage * 6144) / 4096);
        desc.weather = field.weather;
    }
    else if (!defender.hasItem("Utility Umbrella")) {
        if ((field.hasWeather("Sun", "Harsh Sunshine") && move.hasType("Fire")) ||
            (field.hasWeather("Rain", "Heavy Rain") && move.hasType("Water"))) {
            baseDamage = (0, util_2.pokeRound)((0, util_2.OF32)(baseDamage * 6144) / 4096);
            desc.weather = field.weather;
        }
        else if (((field.hasWeather("Sun") && move.hasType("Water")) ||
            (field.hasWeather("Rain") && move.hasType("Fire"))) &&
            gen.num === 7 && attacker.remixItemFx().weatherNeutral && !move.named("Scald", "Steam Eruption")) {
            desc.attackerItem = attacker.item;
        }
        else if ((field.hasWeather("Sun") && move.hasType("Water")) ||
            (field.hasWeather("Rain") && move.hasType("Fire"))) {
            baseDamage = (0, util_2.pokeRound)((0, util_2.OF32)(baseDamage * 2048) / 4096);
            desc.weather = field.weather;
        }
    }
    if (hasTerrainSeed(defender) &&
        field.hasTerrain(defender.item.substring(0, defender.item.indexOf(" "))) &&
        items_1.SEED_BOOSTED_STAT[defender.item] === defenseStat) {
        desc.defenderItem = defender.item;
    }
    if (isCritical) {
        baseDamage = Math.floor((0, util_2.OF32)(baseDamage * 1.5));
        desc.isCritical = isCritical;
    }
    var stabMod = 4096;
    var remixItemStab = attacker.remixItemFx().stab.includes(move.type) ||
        attacker.remixItemFx().addType === move.type;
    if (attacker.hasOriginalType(move.type) || remixItemStab) {
        stabMod += 2048;
        if (!attacker.hasOriginalType(move.type) && remixItemStab) {
            if (desc.remixFinalBP)
                desc.remixFinalBP = (0, util_2.pokeRound)(desc.remixFinalBP * 1.5);
            desc.attackerItem = attacker.item;
        }
    }
    else if (attacker.hasAbility("Protean", "Libero", "Versatility") &&
        !attacker.teraType) {
        stabMod += 2048;
        desc.attackerAbility = attacker.ability;
    }
    var teraType = attacker.teraType;
    if (teraType === move.type) {
        stabMod += 2048;
        desc.attackerTera = teraType;
    }
    if (attacker.hasAbility("Adaptability", "Titan's Core") && attacker.hasType(move.type)) {
        stabMod += teraType && attacker.hasOriginalType(teraType) ? 1024 : 2048;
        desc.attackerAbility = attacker.ability;
    }
    var applyBurn = attacker.hasStatus("brn") &&
        move.category === "Physical" &&
        !attacker.hasAbility("Guts") &&
        !(gen.num === 7 && attacker.hasAbility("Marvel Scale", "Quick Feet", "Flare Heal")) &&
        !move.named("Facade");
    desc.isBurned = applyBurn;
    var finalMods = calculateFinalModsSMSSSV(gen, attacker, defender, move, field, desc, isCritical, typeEffectiveness);
    var protect = false;
    if (field.defenderSide.isProtected &&
        (attacker.isDynamaxed ||
            (move.isZ && attacker.item && attacker.item.includes(" Z")))) {
        protect = true;
        desc.isProtected = true;
    }
    var finalMod = (0, util_2.chainMods)(finalMods, 41, 131072);
    var childDamage;
    var remixFx = move.remix || {};
    var parentalBondHits = !(gen.num === 7 && remixFx.chargeTurn);
    if (attacker.hasAbility("Parental Bond") && move.hits === 1 && !isSpread && parentalBondHits &&
        !move.remixLaterHit) {
        var child = attacker.clone();
        child.ability = "Parental Bond (Child)";
        var childDefender = gen.num === 7 ? defender.clone() : defender;
        (0, util_2.checkMultihitBoost)(gen, child, childDefender, move, field, desc);
        if (gen.num === 7)
            remixAfterFirstHit(gen, child, childDefender, move, field);
        childDamage = calculateSMSSSV(gen, child, childDefender, move, field)
            .damage;
        desc.attackerAbility = attacker.ability;
    }
    if (attacker.hasAbility("Beatdown") && move.hits === 1 && !isSpread && !move.remixLaterHit) {
        var child = attacker.clone();
        child.ability = "Beatdown (Second Hit)";
        var childDefender = defender.clone();
        (0, util_2.checkMultihitBoost)(gen, child, childDefender, move, field, desc);
        remixAfterFirstHit(gen, child, childDefender, move, field);
        childDamage = calculateSMSSSV(gen, child, childDefender, move, field)
            .damage;
        desc.attackerAbility = attacker.ability;
    }
    var damage = [];
    for (var i = 0; i < 16; i++) {
        damage[i] = (0, util_2.getFinalDamage)(baseDamage, i, typeEffectiveness, applyBurn, stabMod, finalMod, protect);
    }
    if (move.dropsStats && move.timesUsed > 1) {
        var simpleMultiplier = attacker.hasAbility("Simple") ? 2 : 1;
        desc.moveTurns = "over ".concat(move.timesUsed, " turns");
        var hasWhiteHerb = attacker.hasItem("White Herb");
        var usedWhiteHerb = false;
        var dropCount = attacker.boosts[attackStat];
        var _loop_1 = function (times) {
            var newAttack = (0, util_2.getModifiedStat)(attack, dropCount);
            var damageMultiplier = 0;
            damage = damage.map(function (affectedAmount) {
                if (times) {
                    var newBaseDamage = (0, util_2.getBaseDamage)(attacker.level, basePower, newAttack, defense);
                    var newFinalDamage = (0, util_2.getFinalDamage)(newBaseDamage, damageMultiplier, typeEffectiveness, applyBurn, stabMod, finalMod, protect);
                    damageMultiplier++;
                    return affectedAmount + newFinalDamage;
                }
                return affectedAmount;
            });
            if (attacker.hasAbility("Contrary")) {
                dropCount = Math.min(6, dropCount + move.dropsStats);
                desc.attackerAbility = attacker.ability;
            }
            else {
                dropCount = Math.max(-6, dropCount - move.dropsStats * simpleMultiplier);
                if (attacker.hasAbility("Simple")) {
                    desc.attackerAbility = attacker.ability;
                }
            }
            if (hasWhiteHerb && attacker.boosts[attackStat] < 0 && !usedWhiteHerb) {
                dropCount += move.dropsStats * simpleMultiplier;
                usedWhiteHerb = true;
                desc.attackerItem = attacker.item;
            }
        };
        for (var times = 0; times < move.timesUsed; times++) {
            _loop_1(times);
        }
    }
    desc.attackBoost = move.named("Foul Play")
        ? defender.boosts[attackStat]
        : attacker.boosts[attackStat];
    if (gen.num === 7 && childDamage) {
        desc.remixHits = [[damage[0], damage[15]], [childDamage[0], childDamage[15]]];
    }
    else if (gen.num === 7 && move.hits > 1 && !move.remixLaterHit) {
        var hitDamages = [damage];
        var hitAttacker = attacker.clone();
        var hitDefender = defender.clone();
        for (var h = 1; h < move.hits; h++) {
            (0, util_2.checkMultihitBoost)(gen, hitAttacker, hitDefender, move, field, desc);
            if (remixFx.perHitDrop && remixCanLowerStats(hitAttacker, hitDefender, remixFx.perHitDrop, field)) {
                remixApplyBoosts(gen, hitDefender, remixFx.perHitDrop);
            }
            var laterHit = move.clone();
            laterHit.hits = 1;
            laterHit.remixLaterHit = true;
            hitDamages.push(calculateSMSSSV(gen, hitAttacker.clone(), hitDefender.clone(), laterHit, field).damage);
        }
        desc.remixHits = hitDamages.map(function (d) { return [d[0], d[d.length - 1]]; });
        var allSame = hitDamages.every(function (d) { return d.every(function (v, i) { return v === damage[i]; }); });
        if (!allSame) {
            damage = remixCombineHits(hitDamages);
            desc.remixHitsCombined = move.hits;
            move.hits = 1;
        }
    }
    result.damage = childDamage ? [damage, childDamage] : damage;
    return result;
}
exports.calculateSMSSSV = calculateSMSSSV;
function remixStatCondition(st, field) {
    if (!st.weather && !st.terrain)
        return true;
    return !!((st.weather && field.weather && st.weather.includes(field.weather)) ||
        (st.terrain && field.terrain && st.terrain.includes(field.terrain)));
}
function remixCanLowerStats(attacker, defender, boosts, field) {
    if (attacker.hasAbility("Sheer Force"))
        return false;
    if (defender.hasItem("Covert Cloak", "Clear Amulet"))
        return false;
    if (field && defender.remixItemFx().weatherItems.some(function (w) {
        return field.weather && w.weather.includes(field.weather) && w.items.includes("Clear Amulet");
    }))
        return false;
    if (defender.hasAbility("Clear Body", "Full Metal Body", "Titanic", "Flower Veil", "Shield Dust"))
        return false;
    if (boosts.def && defender.hasAbility("Big Pecks"))
        return false;
    return true;
}
function remixApplyBoosts(gen, pokemon, boosts) {
    for (var stat in boosts) {
        var s = stat;
        var n = boosts[stat];
        if (pokemon.hasAbility("Simple"))
            n *= 2;
        if (pokemon.hasAbility("Contrary"))
            n = -n;
        pokemon.boosts[s] = Math.max(-6, Math.min(6, pokemon.boosts[s] + n));
        pokemon.stats[s] = (0, util_2.getModifiedStat)(pokemon.rawStats[s], pokemon.boosts[s], gen);
    }
}
function remixAfterFirstHit(gen, attacker, defender, move, field) {
    var fx = move.remix || {};
    if (fx.targetDrop && remixCanLowerStats(attacker, defender, fx.targetDrop, field)) {
        remixApplyBoosts(gen, defender, fx.targetDrop);
    }
    if (fx.selfBoost && !attacker.hasAbility("Sheer Force")) {
        remixApplyBoosts(gen, attacker, fx.selfBoost);
    }
}
function remixCombineHits(hits) {
    var e_1, _a, e_2, _b;
    var dist = new Map([[0, 1]]);
    var _loop_2 = function (h) {
        var next = new Map();
        dist.forEach(function (count, total) {
            var e_3, _a;
            try {
                for (var h_1 = (e_3 = void 0, __values(h)), h_1_1 = h_1.next(); !h_1_1.done; h_1_1 = h_1.next()) {
                    var d = h_1_1.value;
                    next.set(total + d, (next.get(total + d) || 0) + count);
                }
            }
            catch (e_3_1) { e_3 = { error: e_3_1 }; }
            finally {
                try {
                    if (h_1_1 && !h_1_1.done && (_a = h_1["return"])) _a.call(h_1);
                }
                finally { if (e_3) throw e_3.error; }
            }
        });
        dist = next;
    };
    try {
        for (var hits_1 = __values(hits), hits_1_1 = hits_1.next(); !hits_1_1.done; hits_1_1 = hits_1.next()) {
            var h = hits_1_1.value;
            _loop_2(h);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (hits_1_1 && !hits_1_1.done && (_a = hits_1["return"])) _a.call(hits_1);
        }
        finally { if (e_1) throw e_1.error; }
    }
    var values = Array.from(dist.keys()).sort(function (a, b) { return a - b; });
    var totalCount = Array.from(dist.values()).reduce(function (a, b) { return a + b; }, 0);
    var out = [];
    for (var i = 0; i < 16; i++) {
        var target = i === 0 ? 0 : i === 15 ? totalCount - 1 : ((i + 0.5) / 16) * totalCount;
        var seen = 0;
        try {
            for (var values_1 = (e_2 = void 0, __values(values)), values_1_1 = values_1.next(); !values_1_1.done; values_1_1 = values_1.next()) {
                var v = values_1_1.value;
                seen += dist.get(v);
                if (seen > target) {
                    out.push(v);
                    break;
                }
            }
        }
        catch (e_2_1) { e_2 = { error: e_2_1 }; }
        finally {
            try {
                if (values_1_1 && !values_1_1.done && (_b = values_1["return"])) _b.call(values_1);
            }
            finally { if (e_2) throw e_2.error; }
        }
    }
    return out;
}
function calculateBasePowerSMSSSV(gen, attacker, defender, move, field, hasAteAbilityTypeChange, desc) {
    var _a, _b, _c, _d, _e, _f;
    var turnOrder = attacker.stats.spe > defender.stats.spe ? "first" : "last";
    var basePower;
    switch (move.remix && move.remix.noVanilla ? "" : move.name) {
        case "Payback":
            basePower = move.bp * (turnOrder === "last" ? 2 : 1);
            desc.moveBP = basePower;
            break;
        case "Bolt Beak":
        case "Fishious Rend":
            basePower = move.bp * (turnOrder !== "last" ? 2 : 1);
            desc.moveBP = basePower;
            break;
        case "Pursuit":
            var switching = field.defenderSide.isSwitching === "out";
            basePower = move.bp * (switching ? 2 : 1);
            if (switching)
                desc.isSwitching = "out";
            desc.moveBP = basePower;
            break;
        case "Electro Ball":
            var r = Math.floor(attacker.stats.spe / defender.stats.spe);
            basePower = r >= 4 ? 150 : r >= 3 ? 120 : r >= 2 ? 80 : r >= 1 ? 60 : 40;
            if (defender.stats.spe === 0)
                basePower = 40;
            desc.moveBP = basePower;
            break;
        case "Gyro Ball":
            basePower = Math.min(150, Math.floor((25 * defender.stats.spe) / attacker.stats.spe) + 1);
            if (attacker.stats.spe === 0)
                basePower = 1;
            desc.moveBP = basePower;
            break;
        case "Punishment":
            basePower = Math.min(200, 60 + 20 * (0, util_2.countBoosts)(gen, defender.boosts));
            desc.moveBP = basePower;
            break;
        case "Low Kick":
        case "Grass Knot":
            var w = defender.weightkg * (0, util_2.getWeightFactor)(defender);
            basePower =
                w >= 200
                    ? 120
                    : w >= 100
                        ? 100
                        : w >= 50
                            ? 80
                            : w >= 25
                                ? 60
                                : w >= 10
                                    ? 40
                                    : 20;
            desc.moveBP = basePower;
            break;
        case "Hex":
            basePower =
                move.bp * (defender.status || defender.hasAbility("Comatose") ? 2 : 1);
            desc.moveBP = basePower;
            break;
        case "Barb Barrage (GameFreak)":
            basePower = move.bp * (defender.hasStatus("psn", "tox") ? 2 : 1);
            desc.moveBP = basePower;
            break;
        case "Heavy Slam":
        case "Heat Crash":
            var wr = (attacker.weightkg * (0, util_2.getWeightFactor)(attacker)) /
                (defender.weightkg * (0, util_2.getWeightFactor)(defender));
            basePower =
                wr >= 5 ? 120 : wr >= 4 ? 100 : wr >= 3 ? 80 : wr >= 2 ? 60 : 40;
            desc.moveBP = basePower;
            break;
        case "Stored Power":
        case "Power Trip":
            basePower = 20 + 20 * (0, util_2.countBoosts)(gen, attacker.boosts);
            desc.moveBP = basePower;
            break;
        case "Acrobatics":
            basePower =
                move.bp * (attacker.hasItem("Flying Gem") || !attacker.item ? 2 : 1);
            desc.moveBP = basePower;
            break;
        case "Assurance":
            basePower =
                move.bp *
                    (defender.hasAbility("Parental Bond (Child)") ||
                        defender.hasAbility("Beatdown (Second Hit)")
                        ? 2
                        : 1);
            break;
        case "Wake-Up Slap":
            basePower =
                move.bp *
                    (defender.hasStatus("slp") || defender.hasAbility("Comatose") ? 2 : 1);
            desc.moveBP = basePower;
            break;
        case "Smelling Salts":
            basePower = move.bp * (defender.hasStatus("par") ? 2 : 1);
            desc.moveBP = basePower;
            break;
        case "Weather Ball":
            basePower =
                move.bp * (field.weather && !field.hasWeather("Strong Winds") ? 2 : 1);
            if (field.hasWeather("Sun", "Harsh Sunshine", "Rain", "Heavy Rain") &&
                attacker.hasItem("Utility Umbrella"))
                basePower = move.bp;
            desc.moveBP = basePower;
            break;
        case "Terrain Pulse":
            basePower =
                move.bp * ((0, util_2.isGrounded)(attacker, field) && field.terrain ? 2 : 1);
            desc.moveBP = basePower;
            break;
        case "Rising Voltage":
            basePower =
                move.bp *
                    ((0, util_2.isGrounded)(defender, field) && field.hasTerrain("Electric") ? 2 : 1);
            desc.moveBP = basePower;
            break;
        case "Psyblade":
            basePower = move.bp * (field.hasTerrain("Electric") ? 1.5 : 1);
            if (field.hasTerrain("Electric")) {
                desc.moveBP = basePower;
                desc.terrain = field.terrain;
            }
            break;
        case "Fling":
            basePower = (_c = (_b = (_a = move.remix) === null || _a === void 0 ? void 0 : _a.flingPower) === null || _b === void 0 ? void 0 : _b[attacker.item || ""]) !== null && _c !== void 0 ? _c : (0, items_1.getFlingPower)(attacker.item);
            {
                var own = (_e = (_d = move.remix) === null || _d === void 0 ? void 0 : _d.flingUsers) === null || _e === void 0 ? void 0 : _e[attacker.item || ""];
                if (own && !own.includes(attacker.name))
                    basePower = 30;
            }
            desc.moveBP = basePower;
            desc.attackerItem = attacker.item;
            break;
        case "Dragon Energy":
        case "Eruption":
        case "Water Spout":
            basePower = Math.max(1, Math.floor((150 * attacker.curHP()) / attacker.maxHP()));
            desc.moveBP = basePower;
            break;
        case "Flail":
        case "Reversal":
            var p = Math.floor((48 * attacker.curHP()) / attacker.maxHP());
            basePower =
                p <= 1
                    ? 200
                    : p <= 4
                        ? 150
                        : p <= 9
                            ? 100
                            : p <= 16
                                ? 80
                                : p <= 32
                                    ? 40
                                    : 20;
            desc.moveBP = basePower;
            break;
        case "Natural Gift":
            if ((_f = attacker.item) === null || _f === void 0 ? void 0 : _f.includes("Berry")) {
                var gift = (0, items_1.getNaturalGift)(gen, attacker.item);
                basePower = gift.p;
                desc.attackerItem = attacker.item;
                desc.moveBP = move.bp;
            }
            else {
                basePower = move.bp;
            }
            break;
        case "Nature Power":
            move.category = "Special";
            move.secondaries = true;
            switch (field.terrain) {
                case "Electric":
                    basePower = 90;
                    desc.moveName = "Thunderbolt";
                    break;
                case "Grassy":
                    basePower = 95;
                    desc.moveName = "Energy Ball";
                    break;
                case "Misty":
                    basePower = 100;
                    desc.moveName = "Moonblast";
                    break;
                case "Psychic":
                    basePower = 90;
                    desc.moveName = "Psychic";
                    break;
                default:
                    basePower = 35;
                    desc.hits = 3;
                    desc.moveName = "Tri Attack";
            }
            break;
        case "Water Shuriken":
            basePower =
                attacker.named("Greninja-Ash") && attacker.hasAbility("Battle Bond")
                    ? 20
                    : 15;
            desc.moveBP = basePower;
            break;
        case "Triple Axel":
            basePower = move.hits === 2 ? 30 : move.hits === 3 ? 40 : 20;
            desc.moveBP = basePower;
            break;
        case "Triple Kick":
            basePower = move.hits === 2 ? 15 : move.hits === 3 ? 20 : 10;
            desc.moveBP = basePower;
            break;
        case "Crush Grip":
        case "Chromosome Crush":
            basePower =
                100 * Math.floor((defender.curHP() * 4096) / defender.maxHP());
            basePower =
                Math.floor(Math.floor((120 * basePower + 2048 - 1) / 4096) / 100) || 1;
            desc.moveBP = basePower;
            break;
        default:
            basePower = move.bp;
    }
    if (basePower === 0) {
        return 0;
    }
    if (move.named("Breakneck Blitz", "Bloom Doom", "Inferno Overdrive", "Hydro Vortex", "Gigavolt Havoc", "Subzero Slammer", "Supersonic Skystrike", "Savage Spin-Out", "Acid Downpour", "Tectonic Rage", "Continental Crush", "All-Out Pummeling", "Shattered Psyche", "Never-Ending Nightmare", "Devastating Drake", "Black Hole Eclipse", "Corkscrew Crash", "Twinkle Tackle")) {
        desc.moveBP = move.bp;
    }
    var bpMods = calculateBPModsSMSSSV(gen, attacker, defender, move, field, desc, basePower, hasAteAbilityTypeChange, turnOrder);
    basePower = (0, util_2.OF16)(Math.max(1, (0, util_2.pokeRound)((basePower * (0, util_2.chainMods)(bpMods, 41, 2097152)) / 4096)));
    desc.remixFinalBP = basePower;
    if (attacker.teraType &&
        move.type === attacker.teraType &&
        attacker.hasType(attacker.teraType) &&
        move.hits === 1 &&
        move.priority <= 0 &&
        move.bp > 0 &&
        !move.named("Dragon Energy", "Eruption", "Water Spout") &&
        basePower < 60 &&
        gen.num >= 9) {
        basePower = 60;
        desc.moveBP = 60;
    }
    return basePower;
}
exports.calculateBasePowerSMSSSV = calculateBasePowerSMSSSV;
function calculateBPModsSMSSSV(gen, attacker, defender, move, field, desc, basePower, hasAteAbilityTypeChange, turnOrder) {
    var e_4, _a;
    var bpMods = [];
    var resistedKnockOffDamage = !defender.item ||
        (defender.named("Dialga-Origin") && defender.hasItem("Adamant Crystal")) ||
        (defender.named("Palkia-Origin") && defender.hasItem("Lustrous Globe")) ||
        (defender.name.includes("Giratina-Origin") &&
            defender.item.includes("Griseous")) ||
        (defender.name.includes("Arceus") && defender.item.includes("Plate")) ||
        (defender.name.includes("Genesect") && defender.item.includes("Drive")) ||
        (defender.named("Groudon", "Groudon-Primal") &&
            defender.hasItem("Red Orb")) ||
        (defender.named("Kyogre", "Kyogre-Primal") &&
            defender.hasItem("Blue Orb")) ||
        (defender.name.includes("Silvally") && defender.item.includes("Memory")) ||
        defender.item.includes(" Z") ||
        (defender.named("Zacian") && defender.hasItem("Rusted Sword")) ||
        (defender.named("Zamazenta") && defender.hasItem("Rusted Shield")) ||
        (defender.named("Venomicon-Epilogue") && defender.hasItem("Vile Vial"));
    if (!resistedKnockOffDamage && defender.item) {
        var item = gen.items.get((0, util_1.toID)(defender.item));
        resistedKnockOffDamage =
            !!item.megaEvolves && defender.name.includes(item.megaEvolves);
    }
    if ((move.named("Facade") && attacker.hasStatus("brn", "par", "psn", "tox")) ||
        (move.named("Brine") && defender.curHP() <= defender.maxHP() / 2) ||
        (move.named("Venoshock") && defender.hasStatus("psn", "tox")) ||
        (move.named("Lash Out") && (0, util_2.countBoosts)(gen, attacker.boosts) < 0)) {
        bpMods.push(8192);
        desc.moveBP = basePower * 2;
    }
    else if (move.named("Expanding Force") &&
        (0, util_2.isGrounded)(attacker, field) &&
        field.hasTerrain("Psychic")) {
        move.target = "allAdjacentFoes";
        bpMods.push(6144);
        desc.moveBP = basePower * 1.5;
    }
    else if ((move.named("Knock Off") && !resistedKnockOffDamage) ||
        (move.named("Misty Explosion") &&
            (0, util_2.isGrounded)(attacker, field) &&
            field.hasTerrain("Misty")) ||
        (move.named("Grav Apple") && field.isGravity)) {
        bpMods.push(6144);
        desc.moveBP = basePower * 1.5;
    }
    else if (move.named("Solar Beam", "Solar Blade") &&
        field.hasWeather("Rain", "Heavy Rain", "Sand", "Hail", "Snow")) {
        bpMods.push(2048);
        desc.moveBP = basePower / 2;
        desc.weather = field.weather;
    }
    else if (move.named("Collision Course", "Electro Drift")) {
        var isGhostRevealed = attacker.hasAbility("Scrappy") || field.defenderSide.isForesight;
        var isRingTarget = defender.hasItem("Ring Target") && !defender.hasAbility("Klutz");
        var types = defender.teraType ? [defender.teraType] : defender.types;
        var type1Effectiveness = (0, util_2.getMoveEffectiveness)(gen, move, types[0], isGhostRevealed, field.isGravity, isRingTarget);
        var type2Effectiveness = types[1]
            ? (0, util_2.getMoveEffectiveness)(gen, move, types[1], isGhostRevealed, field.isGravity, isRingTarget)
            : 1;
        if (type1Effectiveness * type2Effectiveness >= 2) {
            bpMods.push(5461);
            desc.moveBP = basePower * (5461 / 4096);
        }
    }
    if (gen.num === 7 && field.attackerSide.isLunarAura && move.hasType("Psychic", "Fairy", "Ghost", "Dark")) {
        bpMods.push(6144);
        desc.moveBP = basePower * 1.5;
    }
    if (gen.num === 7 && field.isMudslide && move.hasType("Electric")) {
        bpMods.push(1365);
        desc.moveBP = basePower / 3;
    }
    var rx = move.remix;
    if (rx) {
        var mult = 1;
        var weather = field.weather === "Harsh Sunshine" ? "Sun" : field.weather === "Heavy Rain" ? "Rain" : field.weather;
        if (rx.statusBoost && defender.status) {
            mult *= rx.statusBoost[defender.status === "tox" ? "psn" : defender.status] || rx.statusBoost.any || 1;
        }
        if (rx.weatherBoost && weather && rx.weatherBoost[weather])
            mult *= rx.weatherBoost[weather];
        if (rx.terrainBoost && field.terrain)
            mult *= rx.terrainBoost[field.terrain] || rx.terrainBoost.any || 1;
        if (rx.gravityBoost && field.isGravity)
            mult *= rx.gravityBoost;
        if (rx.lunarAuraBoost && field.attackerSide.isLunarAura)
            mult *= rx.lunarAuraBoost;
        if (rx.mudslideBoost && field.isMudslide)
            mult *= rx.mudslideBoost;
        if (rx.stealBoost && defender.item && !attacker.item)
            mult *= 1.5;
        if (rx.berryBoost && defender.item && defender.item.endsWith("Berry"))
            mult *= 1.5;
        if (mult !== 1) {
            bpMods.push(Math.round(4096 * mult));
            desc.moveBP = basePower * mult;
        }
    }
    if (field.attackerSide.isHelpingHand) {
        bpMods.push(6144);
        desc.isHelpingHand = true;
    }
    var terrainMultiplier = gen.num > 7 ? 5325 : 6144;
    if ((0, util_2.isGrounded)(attacker, field)) {
        if ((field.hasTerrain("Electric") && move.hasType("Electric")) ||
            (field.hasTerrain("Grassy") && move.hasType("Grass")) ||
            (field.hasTerrain("Psychic") && move.hasType("Psychic")) ||
            (gen.num === 7 && field.hasTerrain("Misty") && move.hasType("Fairy"))) {
            bpMods.push(terrainMultiplier);
            desc.terrain = field.terrain;
        }
    }
    if ((0, util_2.isGrounded)(defender, field)) {
        if ((gen.num !== 7 && field.hasTerrain("Misty") && move.hasType("Dragon")) ||
            (field.hasTerrain("Grassy") && move.named("Bulldoze", "Earthquake"))) {
            bpMods.push(2048);
            desc.terrain = field.terrain;
        }
    }
    if ((attacker.hasAbility("Technician") && basePower <= 60) ||
        (gen.num !== 7 && attacker.hasAbility("Flare Boost") &&
            attacker.hasStatus("brn") &&
            move.category === "Special") ||
        (gen.num !== 7 && attacker.hasAbility("Toxic Boost") &&
            attacker.hasStatus("psn", "tox") &&
            move.category === "Physical") ||
        (gen.num === 7 && ((attacker.hasAbility("Showstopper") && !!move.remix && move.remix.showstopper) ||
            (attacker.hasAbility("Toxic Boost") && move.hasType("Poison")) ||
            (attacker.hasAbility("Titanic") && move.hasType("Ice", "Rock", "Steel")) ||
            (attacker.hasAbility("Levitate") && move.hasType("Flying")) ||
            (attacker.hasAbility("Sand Force") && field.hasWeather("Sand")) ||
            (attacker.hasAbility("Seasonal Spirit") && move.hasType({ Summer: "Grass", Autumn: "Fighting", Winter: "Ice" }[attacker.name.split("-")[1]] || "Fairy")))) ||
        (attacker.hasAbility("Mega Launcher") && move.flags.pulse) ||
        (gen.num === 7 && attacker.hasAbility("Iron Fist") && move.flags.punch) ||
        (attacker.hasAbility("Strong Jaw") && move.flags.bite) ||
        (attacker.hasAbility("Steely Spirit") && move.hasType("Steel")) ||
        (attacker.hasAbility("Sharpness") && move.flags.slicing)) {
        bpMods.push(6144);
        desc.attackerAbility = attacker.ability;
    }
    var aura = "".concat(move.type, " Aura");
    var isAttackerAura = attacker.hasAbility(aura);
    var isDefenderAura = defender.hasAbility(aura);
    var isUserAuraBreak = attacker.hasAbility("Aura Break") ||
        defender.hasAbility("Aura Break") ||
        attacker.hasAbility("Distortion") ||
        defender.hasAbility("Distortion");
    var isFieldAuraBreak = field.isAuraBreak;
    var isFieldFairyAura = field.isFairyAura && move.type === "Fairy";
    var isFieldDarkAura = field.isDarkAura && move.type === "Dark";
    var auraActive = isAttackerAura || isDefenderAura || isFieldFairyAura || isFieldDarkAura;
    var auraBreak = isFieldAuraBreak || isUserAuraBreak;
    if (auraActive) {
        if (auraBreak) {
            bpMods.push(3072);
            desc.attackerAbility = attacker.ability;
            desc.defenderAbility = defender.ability;
        }
        else {
            bpMods.push(5448);
            if (isAttackerAura)
                desc.attackerAbility = attacker.ability;
            if (isDefenderAura)
                desc.defenderAbility = defender.ability;
        }
    }
    if ((attacker.hasAbility("Sheer Force") &&
        (move.secondaries || move.named("Jet Punch", "Order Up")) &&
        !move.isMax) ||
        (gen.num !== 7 && attacker.hasAbility("Sand Force") &&
            field.hasWeather("Sand") &&
            move.hasType("Rock", "Ground", "Steel")) ||
        (attacker.hasAbility("Analytic") &&
            (turnOrder !== "first" || field.defenderSide.isSwitching === "out")) ||
        (attacker.hasAbility("Tough Claws") && move.flags.contact) ||
        (attacker.hasAbility("Punk Rock") && move.flags.sound)) {
        bpMods.push(5325);
        desc.attackerAbility = attacker.ability;
    }
    if (field.attackerSide.isBattery && move.category === "Special") {
        bpMods.push(5325);
        desc.isBattery = true;
    }
    if (field.attackerSide.isPowerSpot) {
        bpMods.push(5325);
        desc.isPowerSpot = true;
    }
    if (attacker.hasAbility("Rivalry") &&
        ![attacker.gender, defender.gender].includes("N")) {
        if (attacker.gender === defender.gender) {
            bpMods.push(5120);
            desc.rivalry = "buffed";
        }
        else {
            bpMods.push(3072);
            desc.rivalry = "nerfed";
        }
        desc.attackerAbility = attacker.ability;
    }
    if (!move.isMax && hasAteAbilityTypeChange) {
        bpMods.push(4915);
    }
    if ((attacker.hasAbility("Reckless") && (move.recoil || move.hasCrashDamage)) ||
        (gen.num !== 7 && attacker.hasAbility("Iron Fist") && move.flags.punch) ||
        (gen.num !== 7 && attacker.hasAbility("Amplifier") && move.flags.sound)) {
        bpMods.push(4915);
        desc.attackerAbility = attacker.ability;
    }
    if (gen.num === 7 && ((attacker.hasAbility("Wind Rider") && !!move.flags.wind) ||
        (attacker.hasAbility("Corrosion") && move.hasType("Poison")) ||
        (attacker.hasAbility("Amplifier") && move.flags.sound))) {
        bpMods.push(5325);
        desc.attackerAbility = attacker.ability;
    }
    if (gen.num === 7 && attacker.hasAbility("Steelworker") && move.hasType("Steel", "Fire")) {
        bpMods.push(6144);
        desc.attackerAbility = attacker.ability;
    }
    if (gen.num === 7 && attacker.hasAbility("Seaweed") && move.hasType("Grass")) {
        bpMods.push(6144);
        desc.attackerAbility = attacker.ability;
    }
    if (gen.num === 7 && attacker.hasAbility("Bloodbath") && move.hasType("Water")) {
        bpMods.push(6144);
        desc.attackerAbility = attacker.ability;
    }
    {
        var fx = attacker.remixItemFx();
        try {
            for (var _b = __values(fx.powerMult), _c = _b.next(); !_c.done; _c = _b.next()) {
                var pm = _c.value;
                if (!pm.weather || field.hasWeather.apply(field, __spreadArray([], __read(pm.weather), false))) {
                    bpMods.push(Math.round(4096 * pm.mult));
                    desc.attackerItem = attacker.item;
                }
            }
        }
        catch (e_4_1) { e_4 = { error: e_4_1 }; }
        finally {
            try {
                if (_c && !_c.done && (_a = _b["return"])) _a.call(_b);
            }
            finally { if (e_4) throw e_4.error; }
        }
        var pow = (fx.boost[move.type] || 1) * (fx.moveBoost[move.name] || 1);
        if (pow !== 1) {
            bpMods.push(Math.round(4096 * pow));
            desc.attackerItem = attacker.item;
        }
    }
    if (attacker.hasItem("Punching Glove") && move.flags.punch) {
        bpMods.push(4506);
        desc.attackerItem = attacker.item;
    }
    if (defender.hasAbility("Heatproof") && move.hasType("Fire")) {
        bpMods.push(2048);
        desc.defenderAbility = defender.ability;
    }
    else if (defender.hasAbility("Dry Skin") && move.hasType("Fire")) {
        bpMods.push(5120);
        desc.defenderAbility = defender.ability;
    }
    if (attacker.hasAbility("Supreme Overlord") && attacker.alliesFainted) {
        var powMod = [4096, 4506, 4915, 5325, 5734, 6144];
        bpMods.push(powMod[Math.min(5, attacker.alliesFainted)]);
        desc.attackerAbility = attacker.ability;
        desc.alliesFainted = attacker.alliesFainted;
    }
    if (gen.num === 7 && attacker.hasItem("Normal Gem") && move.hasType("Normal")) {
        bpMods.push(6144);
        desc.attackerItem = attacker.item;
    }
    else if (gen.num !== 7 && attacker.hasItem("".concat(move.type, " Gem"))) {
        bpMods.push(5325);
        desc.attackerItem = attacker.item;
    }
    else if (attacker.hasItem("Dragon Fang") && move.hasType("Dragon")) {
        bpMods.push(gen.num === 7 ? 4915 : 5325);
        desc.attackerItem = attacker.item;
    }
    else if ((attacker.hasItem("Adamant Orb") &&
        attacker.named("Dialga") &&
        move.hasType("Steel", "Dragon")) ||
        (attacker.hasItem("Lustrous Orb") &&
            attacker.named("Palkia") &&
            move.hasType("Water", "Dragon"))) {
        bpMods.push(6144);
        desc.attackerItem = attacker.item;
    }
    else if ((attacker.hasItem("Adamant Crystal") && attacker.named("Dialga-Origin")) ||
        (attacker.hasItem("Adamant Orb") &&
            attacker.named("Dialga") &&
            move.hasType("Steel", "Dragon")) ||
        (attacker.hasItem("Lustrous Orb") && attacker.named("Palkia")) ||
        (attacker.hasItem("Lustrous Globe") &&
            attacker.named("Palkia-Origin") &&
            move.hasType("Water", "Dragon")) ||
        ((attacker.hasItem("Griseous Orb") || attacker.hasItem("Griseous Core")) &&
            (attacker.named("Giratina-Origin") || attacker.named("Giratina")) &&
            move.hasType("Ghost", "Dragon")) ||
        (attacker.hasItem("Vile Vial") &&
            attacker.named("Venomicon-Epilogue") &&
            move.hasType("Poison", "Flying")) ||
        (attacker.hasItem("Soul Dew") &&
            attacker.named("Latios", "Latias", "Latios-Mega", "Latias-Mega") &&
            move.hasType("Psychic", "Dragon")) ||
        (attacker.item && move.hasType((0, items_1.getItemBoostType)(attacker.item)))) {
        bpMods.push(4915);
        desc.attackerItem = attacker.item;
    }
    else if ((attacker.hasItem("Muscle Band") && move.category === "Physical") ||
        (attacker.hasItem("Wise Glasses") && move.category === "Special")) {
        bpMods.push(4505);
        desc.attackerItem = attacker.item;
    }
    return bpMods;
}
exports.calculateBPModsSMSSSV = calculateBPModsSMSSSV;
function calculateAttackSMSSSV(gen, attacker, defender, move, field, desc, isCritical) {
    if (isCritical === void 0) { isCritical = false; }
    var attack;
    var attackSource = move.named("Foul Play") ? defender : attacker;
    if (move.named("Photon Geyser", "Light That Burns The Sky", "Twilight Cannon") ||
        (move.named("Tera Blast") && attackSource.teraType) ||
        (move.remix && move.remix.useHigherStat)) {
        move.category =
            attackSource.stats.atk > attackSource.stats.spa ? "Physical" : "Special";
    }
    var attackStat = move.named("Shell Side Arm") &&
        (0, util_2.getShellSideArmCategory)(attacker, defender) === "Physical"
        ? "atk"
        : move.named("Body Press")
            ? "def"
            : move.category === "Special"
                ? "spa"
                : "atk";
    desc.attackEVs = move.named("Foul Play")
        ? (0, util_2.getStatDescriptionText)(gen, defender, attackStat, defender.nature)
        : (0, util_2.getStatDescriptionText)(gen, attacker, attackStat, attacker.nature);
    if (attackSource.boosts[attackStat] === 0 ||
        (isCritical && attackSource.boosts[attackStat] < 0)) {
        attack = attackSource.rawStats[attackStat];
    }
    else if (defender.hasAbility("Unaware")) {
        attack = attackSource.rawStats[attackStat];
        desc.defenderAbility = defender.ability;
    }
    else {
        attack = attackSource.stats[attackStat];
        desc.attackBoost = attackSource.boosts[attackStat];
    }
    if (attacker.hasAbility("Hustle") && move.category === "Physical") {
        attack = (0, util_2.pokeRound)((attack * 3) / 2);
        desc.attackerAbility = attacker.ability;
    }
    var atMods = calculateAtModsSMSSSV(gen, attacker, defender, move, field, desc);
    attack = (0, util_2.OF16)(Math.max(1, (0, util_2.pokeRound)((attack * (0, util_2.chainMods)(atMods, 410, 131072)) / 4096)));
    return attack;
}
exports.calculateAttackSMSSSV = calculateAttackSMSSSV;
function calculateAtModsSMSSSV(gen, attacker, defender, move, field, desc) {
    var e_5, _a;
    var atMods = [];
    if (gen.num === 7 && move.category !== "Status") {
        var phys = move.category === "Physical";
        if ((attacker.hasAbility("Guts") && attacker.status) ||
            (attacker.hasAbility("Flare Boost") && attacker.hasStatus("brn")) ||
            (attacker.hasAbility("Solar Power") && field.hasWeather("Sun", "Harsh Sunshine")) ||
            (phys && attacker.hasAbility("Toxic Boost") && attacker.hasStatus("psn", "tox"))) {
            atMods.push(6144);
            desc.attackerAbility = attacker.ability;
        }
        try {
            for (var _b = __values(attacker.remixItemFx().stats), _c = _b.next(); !_c.done; _c = _b.next()) {
                var st = _c.value;
                if (st.stat === (phys ? "at" : "sa") && remixStatCondition(st, field)) {
                    atMods.push(Math.round(4096 * st.mult));
                    desc.attackerItem = attacker.item;
                }
            }
        }
        catch (e_5_1) { e_5 = { error: e_5_1 }; }
        finally {
            try {
                if (_c && !_c.done && (_a = _b["return"])) _a.call(_b);
            }
            finally { if (e_5) throw e_5.error; }
        }
        if (attacker.hasAbility("Infected") && attacker.curHP() <= attacker.maxHP() / 2) {
            atMods.push(2048);
            desc.attackerAbility = attacker.ability;
        }
        if ((defender.hasAbility("Titanic") && move.hasType("Ice")) ||
            (defender.hasAbility("Hydration") && move.hasType("Fire"))) {
            atMods.push(2048);
            desc.defenderAbility = defender.ability;
        }
    }
    if ((attacker.hasAbility("Slow Start") &&
        attacker.abilityOn &&
        (move.category === "Physical" ||
            (move.category === "Special" && move.isZ))) ||
        (attacker.hasAbility("Defeatist") &&
            attacker.curHP() <= attacker.maxHP() / 2)) {
        atMods.push(2048);
        desc.attackerAbility = attacker.ability;
    }
    else if ((gen.num !== 7 && attacker.hasAbility("Solar Power") &&
        field.hasWeather("Sun", "Harsh Sunshine") &&
        move.category === "Special") ||
        (gen.num !== 7 && attacker.named("Cherrim") &&
            attacker.hasAbility("Flower Gift") &&
            field.hasWeather("Sun", "Harsh Sunshine") &&
            move.category === "Physical") ||
        (attacker.hasAbility("Gorilla Tactics") &&
            move.category === "Physical" &&
            !attacker.isDynamaxed)) {
        atMods.push(6144);
        desc.attackerAbility = attacker.ability;
        desc.weather = field.weather;
    }
    else if (gen.num !== 7 &&
        field.attackerSide.isFlowerGift &&
        field.hasWeather("Sun", "Harsh Sunshine") &&
        move.category === "Physical") {
        atMods.push(6144);
        desc.weather = field.weather;
        desc.isFlowerGiftAttacker = true;
    }
    else if ((gen.num !== 7 && attacker.hasAbility("Guts") &&
        attacker.status &&
        move.category === "Physical") ||
        (attacker.curHP() <= attacker.maxHP() / 3 &&
            ((attacker.hasAbility("Overgrow") && move.hasType("Grass")) ||
                (attacker.hasAbility("Blaze") && move.hasType("Fire")) ||
                (attacker.hasAbility("Torrent") && move.hasType("Water")) ||
                (attacker.hasAbility("Swarm") && move.hasType("Bug")))) ||
        (move.category === "Special" &&
            attacker.abilityOn &&
            attacker.hasAbility("Plus", "Minus", "Interstellar", "Evoboost"))) {
        atMods.push(6144);
        desc.attackerAbility = attacker.ability;
    }
    else if (attacker.hasAbility("Flash Fire") &&
        attacker.abilityOn &&
        move.hasType("Fire")) {
        atMods.push(6144);
        desc.attackerAbility = "Flash Fire";
    }
    else if ((gen.num !== 7 && attacker.hasAbility("Steelworker") && move.hasType("Steel")) ||
        (attacker.hasAbility("Dragon's Maw") && move.hasType("Dragon")) ||
        (attacker.hasAbility("Transistor") && move.hasType("Electric")) ||
        (attacker.hasAbility("Rocky Payload") && move.hasType("Rock"))) {
        atMods.push(6144);
        desc.attackerAbility = attacker.ability;
    }
    else if (attacker.hasAbility("Stakeout") && attacker.abilityOn) {
        atMods.push(8192);
        desc.attackerAbility = attacker.ability;
    }
    else if ((attacker.hasAbility("Water Bubble", "Liquid Veil") &&
        move.hasType("Water")) ||
        (attacker.hasAbility("Huge Power", "Pure Power") &&
            move.category === "Physical")) {
        atMods.push(8192);
        desc.attackerAbility = attacker.ability;
    }
    if ((defender.hasAbility("Thick Fat") && move.hasType("Fire", "Ice")) ||
        (defender.hasAbility("Water Bubble", "Liquid Veil") &&
            move.hasType("Fire")) ||
        (defender.hasAbility("Purifying Salt") && move.hasType("Ghost"))) {
        atMods.push(2048);
        desc.defenderAbility = defender.ability;
    }
    var isTabletsOfRuinActive = defender.hasAbility("Tablets of Ruin") || field.isTabletsOfRuin;
    var isVesselOfRuinActive = defender.hasAbility("Vessel of Ruin") || field.isVesselOfRuin;
    if ((isTabletsOfRuinActive && move.category === "Physical") ||
        (isVesselOfRuinActive && move.category === "Special")) {
        if (defender.hasAbility("Tablets of Ruin") ||
            defender.hasAbility("Vessel of Ruin")) {
            desc.defenderAbility = defender.ability;
        }
        else {
            desc[move.category === "Special" ? "isVesselOfRuin" : "isTabletsOfRuin"] =
                true;
        }
        atMods.push(3072);
    }
    if ((attacker.hasAbility("Protosynthesis") &&
        (field.hasWeather("Sun") || attacker.hasItem("Booster Energy"))) ||
        (attacker.hasAbility("Quark Drive") &&
            (field.hasTerrain("Electric") || attacker.hasItem("Booster Energy")))) {
        if ((move.category === "Physical" &&
            (0, util_2.getMostProficientStat)(attacker) === "atk") ||
            (move.category === "Special" && (0, util_2.getMostProficientStat)(attacker) === "spa")) {
            atMods.push(5325);
            desc.attackerAbility = attacker.ability;
        }
    }
    if ((attacker.hasAbility("Hadron Engine") &&
        move.category === "Special" &&
        field.hasTerrain("Electric") &&
        (0, util_2.isGrounded)(attacker, field)) ||
        (attacker.hasAbility("Orichalcum Pulse") &&
            move.category === "Physical" &&
            field.hasWeather("Sun", "Harsh Sunshine") &&
            !attacker.hasItem("Utility Umbrella"))) {
        atMods.push(5461);
        desc.attackerAbility = attacker.ability;
    }
    if ((attacker.hasItem("Thick Club") &&
        attacker.named("Cubone", "Marowak", "Marowak-Alola", "Marowak-Alola-Totem") &&
        move.category === "Physical") ||
        (attacker.hasItem("Deep Sea Tooth") &&
            attacker.named("Clamperl") &&
            move.category === "Special") ||
        (gen.num !== 7 && attacker.hasItem("Light Ball") &&
            attacker.name.includes("Pikachu") &&
            !move.isZ)) {
        atMods.push(8192);
        desc.attackerItem = attacker.item;
    }
    else if (!move.isZ &&
        !move.isMax &&
        ((attacker.hasItem("Choice Band") && move.category === "Physical") ||
            (attacker.hasItem("Choice Specs") && move.category === "Special"))) {
        atMods.push(6144);
        desc.attackerItem = attacker.item;
    }
    return atMods;
}
exports.calculateAtModsSMSSSV = calculateAtModsSMSSSV;
function calculateDefenseSMSSSV(gen, attacker, defender, move, field, desc, isCritical) {
    if (isCritical === void 0) { isCritical = false; }
    var defense;
    var hitsPhysical = move.overrideDefensiveStat === "def" ||
        move.category === "Physical" ||
        (move.named("Shell Side Arm") &&
            (0, util_2.getShellSideArmCategory)(attacker, defender) === "Physical");
    var defenseStat = hitsPhysical ? "def" : "spd";
    desc.defenseEVs = (0, util_2.getStatDescriptionText)(gen, defender, defenseStat, defender.nature);
    if (defender.boosts[defenseStat] === 0 ||
        (isCritical && defender.boosts[defenseStat] > 0) ||
        move.ignoreDefensive) {
        defense = defender.rawStats[defenseStat];
    }
    else if (attacker.hasAbility("Unaware")) {
        defense = defender.rawStats[defenseStat];
        desc.attackerAbility = attacker.ability;
    }
    else {
        defense = defender.stats[defenseStat];
        desc.defenseBoost = defender.boosts[defenseStat];
    }
    if (field.hasWeather("Sand") && defender.hasType("Rock") && !hitsPhysical) {
        defense = (0, util_2.pokeRound)((defense * 3) / 2);
        desc.weather = field.weather;
    }
    if ((field.hasWeather("Snow") || (gen.num === 7 && field.hasWeather("Hail"))) &&
        defender.hasType("Ice") && hitsPhysical) {
        defense = (0, util_2.pokeRound)((defense * 3) / 2);
        desc.weather = field.weather;
    }
    var dfMods = calculateDfModsSMSSSV(gen, attacker, defender, move, field, desc, isCritical, hitsPhysical);
    return (0, util_2.OF16)(Math.max(1, (0, util_2.pokeRound)((defense * (0, util_2.chainMods)(dfMods, 410, 131072)) / 4096)));
}
exports.calculateDefenseSMSSSV = calculateDefenseSMSSSV;
function calculateDfModsSMSSSV(gen, attacker, defender, move, field, desc, isCritical, hitsPhysical) {
    var e_6, _a;
    var _b;
    if (isCritical === void 0) { isCritical = false; }
    if (hitsPhysical === void 0) { hitsPhysical = false; }
    var dfMods = [];
    if (gen.num === 7) {
        try {
            for (var _c = __values(defender.remixItemFx().stats), _d = _c.next(); !_d.done; _d = _c.next()) {
                var st = _d.value;
                if (st.stat === (hitsPhysical ? "df" : "sd") && remixStatCondition(st, field)) {
                    dfMods.push(Math.round(4096 * st.mult));
                    desc.defenderItem = defender.item;
                }
            }
        }
        catch (e_6_1) { e_6 = { error: e_6_1 }; }
        finally {
            try {
                if (_d && !_d.done && (_a = _c["return"])) _a.call(_c);
            }
            finally { if (e_6) throw e_6.error; }
        }
        var cloak = defender.hasAbility("Climate Cloak") && /^(Burmy|Wormadam)/.test(defender.name)
            ? (/-Sandy$/.test(defender.name) ? "Sand" : /-(Trash|Snow)$/.test(defender.name) ? "Hail" : "Grassy")
            : "";
        if ((hitsPhysical && defender.hasAbility("Marvel Scale") && defender.status) ||
            (hitsPhysical && defender.hasAbility("Sandy Shield") && field.hasWeather("Sand")) ||
            (!hitsPhysical && defender.hasAbility("Radiant Fur", "Permafrost"))) {
            dfMods.push(8192);
            desc.defenderAbility = defender.ability;
        }
        else if ((!hitsPhysical && defender.hasAbility("Rain Dish") && field.hasWeather("Rain", "Heavy Rain")) ||
            (cloak === "Grassy" && field.hasTerrain("Grassy")) ||
            (cloak && cloak !== "Grassy" && field.hasWeather(cloak))) {
            dfMods.push(6144);
            desc.defenderAbility = defender.ability;
        }
    }
    if (gen.num !== 7 && defender.hasAbility("Marvel Scale") && defender.status && hitsPhysical) {
        dfMods.push(6144);
        desc.defenderAbility = defender.ability;
    }
    else if (gen.num !== 7 &&
        defender.named("Cherrim") &&
        defender.hasAbility("Flower Gift") &&
        field.hasWeather("Sun", "Harsh Sunshine") &&
        !hitsPhysical) {
        dfMods.push(6144);
        desc.defenderAbility = defender.ability;
        desc.weather = field.weather;
    }
    else if (gen.num !== 7 &&
        field.defenderSide.isFlowerGift &&
        field.hasWeather("Sun", "Harsh Sunshine") &&
        !hitsPhysical) {
        dfMods.push(6144);
        desc.weather = field.weather;
        desc.isFlowerGiftDefender = true;
    }
    else if (defender.hasAbility("Grass Pelt", "Grassy Guard") &&
        field.hasTerrain("Grassy") &&
        hitsPhysical) {
        dfMods.push(defender.hasAbility("Grassy Guard") ? 8192 : 6144);
        desc.defenderAbility = defender.ability;
    }
    else if (defender.hasAbility("Fur Coat") && hitsPhysical) {
        dfMods.push(8192);
        desc.defenderAbility = defender.ability;
    }
    var isSwordOfRuinActive = attacker.hasAbility("Sword of Ruin") || field.isSwordOfRuin;
    var isBeadsOfRuinActive = attacker.hasAbility("Beads of Ruin") || field.isBeadsOfRuin;
    if ((isSwordOfRuinActive && hitsPhysical) ||
        (isBeadsOfRuinActive && !hitsPhysical)) {
        if (attacker.hasAbility("Sword of Ruin") ||
            attacker.hasAbility("Beads of Ruin")) {
            desc.attackerAbility = attacker.ability;
        }
        else {
            desc[hitsPhysical ? "isSwordOfRuin" : "isBeadsOfRuin"] = true;
        }
        dfMods.push(3072);
    }
    if ((defender.hasAbility("Protosynthesis") &&
        (field.hasWeather("Sun") || attacker.hasItem("Booster Energy"))) ||
        (defender.hasAbility("Quark Drive") &&
            (field.hasTerrain("Electric") || attacker.hasItem("Booster Energy")))) {
        if ((hitsPhysical && (0, util_2.getMostProficientStat)(defender) === "def") ||
            (!hitsPhysical && (0, util_2.getMostProficientStat)(defender) === "spd")) {
            desc.defenderAbility = defender.ability;
            dfMods.push(5324);
        }
    }
    if ((defender.hasItem("Eviolite") &&
        ((_b = gen.species.get((0, util_1.toID)(defender.name))) === null || _b === void 0 ? void 0 : _b.nfe)) ||
        (!hitsPhysical && defender.hasItem("Assault Vest"))) {
        dfMods.push(6144);
        desc.defenderItem = defender.item;
    }
    else if ((defender.hasItem("Metal Powder") &&
        defender.named("Ditto") &&
        hitsPhysical) ||
        (defender.hasItem("Deep Sea Scale") &&
            defender.named("Clamperl") &&
            !hitsPhysical)) {
        dfMods.push(8192);
        desc.defenderItem = defender.item;
    }
    return dfMods;
}
exports.calculateDfModsSMSSSV = calculateDfModsSMSSSV;
function calculateFinalModsSMSSSV(gen, attacker, defender, move, field, desc, isCritical, typeEffectiveness) {
    if (isCritical === void 0) { isCritical = false; }
    var finalMods = [];
    if (field.defenderSide.isReflect &&
        move.category === "Physical" &&
        (gen.num === 7 || !isCritical) &&
        !field.defenderSide.isAuroraVeil) {
        finalMods.push(field.gameType !== "Singles" ? 2732 : 2048);
        desc.isReflect = true;
    }
    else if (field.defenderSide.isLightScreen &&
        move.category === "Special" &&
        (gen.num === 7 || !isCritical) &&
        !field.defenderSide.isAuroraVeil) {
        finalMods.push(field.gameType !== "Singles" ? 2732 : 2048);
        desc.isLightScreen = true;
    }
    if (field.defenderSide.isAuroraVeil && (gen.num === 7 || !isCritical)) {
        finalMods.push(field.gameType !== "Singles" ? 2732 : 2048);
        desc.isAuroraVeil = true;
    }
    if (attacker.hasAbility("Neuroforce") && typeEffectiveness > 1) {
        finalMods.push(5120);
        desc.attackerAbility = attacker.ability;
    }
    else if ((attacker.hasAbility("Sniper") || attacker.hasAbility("Ruthless")) &&
        isCritical) {
        finalMods.push(6144);
        desc.attackerAbility = attacker.ability;
    }
    else if (attacker.hasAbility("Tinted Lens") && typeEffectiveness < 1) {
        finalMods.push(8192);
        desc.attackerAbility = attacker.ability;
    }
    if (defender.isDynamaxed &&
        move.named("Dynamax Cannon", "Behemoth Blade", "Behemoth Bash")) {
        finalMods.push(8192);
    }
    if (defender.hasAbility("Multiscale", "Shadow Shield", "Energy Shield") &&
        defender.curHP() === defender.maxHP() &&
        ((!field.defenderSide.isSR &&
            (!field.defenderSide.spikes || defender.hasType("Flying"))) ||
            defender.hasItem("Heavy-Duty Boots")) &&
        !attacker.hasAbility("Parental Bond (Child)") &&
        !attacker.hasAbility("Beatdown (Second Hit)") &&
        !move.remixLaterHit) {
        finalMods.push(2048);
        desc.defenderAbility = defender.ability;
    }
    if (gen.num === 7) {
        var dfx = defender.remixItemFx();
        if (dfx.resist[move.type]) {
            finalMods.push(Math.round(4096 * dfx.resist[move.type]));
            desc.defenderItem = defender.item;
        }
        var vs = attacker.remixItemFx().vsSteel[move.type];
        if (vs && defender.hasType("Steel")) {
            finalMods.push(Math.round(4096 * vs));
            desc.attackerItem = attacker.item;
        }
    }
    if (gen.num === 7 && ((defender.hasAbility("Permafrost") && move.hasType("Ice") && !defender.hasType("Ice")) ||
        (defender.hasAbility("Neurotoxin") && move.hasType("Psychic")))) {
        finalMods.push(1024);
        desc.defenderAbility = defender.ability;
    }
    if (gen.num === 7 && defender.hasAbility("Rock-Solid") && move.hasType("Rock", "Ground", "Steel", "Fighting")) {
        finalMods.push(defender.hasType("Rock") ? 1024 : 2048);
        desc.defenderAbility = defender.ability;
    }
    if (gen.num === 7 && defender.named("Zygarde-Complete") && defender.hasAbility("Power Construct") &&
        move.hasType("Fairy", "Flying")) {
        finalMods.push(move.hasType("Fairy") ? 1024 : 2048);
        desc.defenderAbility = defender.ability;
    }
    if (gen.num === 7 && defender.hasAbility("Amplifier") && move.flags.sound) {
        finalMods.push(2048);
        desc.defenderAbility = defender.ability;
    }
    if (defender.hasAbility("Fluffy", "Abrasive Coat") &&
        move.flags.contact &&
        !attacker.hasAbility("Long Reach")) {
        finalMods.push(2048);
        desc.defenderAbility = defender.ability;
    }
    else if ((defender.hasAbility("Punk Rock") && move.flags.sound) ||
        (defender.hasAbility("Ice Scales") && move.category === "Special")) {
        finalMods.push(2048);
        desc.defenderAbility = defender.ability;
    }
    if (defender.hasAbility("Solid Rock", "Filter", "Prism Armor", "Resilient") &&
        typeEffectiveness > 1) {
        finalMods.push(3072);
        desc.defenderAbility = defender.ability;
    }
    if (field.defenderSide.isFriendGuard) {
        finalMods.push(3072);
        desc.isFriendGuard = true;
    }
    if (defender.hasAbility("Fluffy") && move.hasType("Fire")) {
        finalMods.push(8192);
        desc.defenderAbility = defender.ability;
    }
    if (attacker.hasItem("Expert Belt") && typeEffectiveness > 1 && !move.isZ) {
        finalMods.push(4915);
        desc.attackerItem = attacker.item;
        if (desc.remixFinalBP)
            desc.remixFinalBP = (0, util_2.pokeRound)(desc.remixFinalBP * 4915 / 4096);
    }
    else if (attacker.hasItem("Life Orb")) {
        finalMods.push(5324);
        desc.attackerItem = attacker.item;
        if (desc.remixFinalBP)
            desc.remixFinalBP = (0, util_2.pokeRound)(desc.remixFinalBP * 5324 / 4096);
    }
    else if (attacker.hasItem("Metronome") &&
        move.timesUsedWithMetronome >= 1 &&
        (gen.num !== 7 || attacker.remixItemFx().metronomeStep > 0)) {
        var timesUsedWithMetronome = Math.floor(move.timesUsedWithMetronome);
        var step = gen.num === 7 ? Math.round(4096 * attacker.remixItemFx().metronomeStep) : 819;
        finalMods.push(Math.min(8192, 4096 + timesUsedWithMetronome * step));
        desc.attackerItem = attacker.item;
    }
    if (move.hasType((0, items_1.getBerryResistType)(defender.item)) &&
        (typeEffectiveness > 1 || move.hasType("Normal")) &&
        !attacker.hasAbility("Unnerve", "As One (Glastrier)", "As One (Spectrier)")) {
        if (defender.hasAbility("Ripen")) {
            finalMods.push(1024);
        }
        else {
            finalMods.push(2048);
        }
        desc.defenderItem = defender.item;
    }
    return finalMods;
}
exports.calculateFinalModsSMSSSV = calculateFinalModsSMSSSV;
function hasTerrainSeed(pokemon) {
    return pokemon.hasItem("Electric Seed", "Misty Seed", "Grassy Seed", "Psychic Seed");
}
function remixHasTrifecta(p) {
    return p.gen.num === 7 && (p.hasAbility("Trifecta") || p.remixItemFx().trifecta);
}
exports.remixHasTrifecta = remixHasTrifecta;
var REMIX_TRIFECTA_PROBES = [["Fire", "Flamethrower"], ["Ice", "Ice Beam"], ["Electric", "Thunderbolt"]];
function remixTrifectaPick(gen, attacker, foes, field) {
    var e_7, _a, e_8, _b;
    var best = "Fire", bestSum = -1;
    var typeless = function (p) {
        var c = p.clone();
        c.species = Object.assign({}, c.species, { types: ["???", "???"] });
        c.types = ["???", "???"];
        return c;
    };
    try {
        for (var REMIX_TRIFECTA_PROBES_1 = __values(REMIX_TRIFECTA_PROBES), REMIX_TRIFECTA_PROBES_1_1 = REMIX_TRIFECTA_PROBES_1.next(); !REMIX_TRIFECTA_PROBES_1_1.done; REMIX_TRIFECTA_PROBES_1_1 = REMIX_TRIFECTA_PROBES_1.next()) {
            var _c = __read(REMIX_TRIFECTA_PROBES_1_1.value, 2), type = _c[0], probe = _c[1];
            var sum = 0;
            try {
                for (var foes_1 = (e_8 = void 0, __values(foes)), foes_1_1 = foes_1.next(); !foes_1_1.done; foes_1_1 = foes_1.next()) {
                    var foe = foes_1_1.value;
                    if (!foe)
                        continue;
                    try {
                        var r = calculateSMSSSV(gen, typeless(attacker), foe.clone(), new move_1.Move(gen, probe), field.clone());
                        var range = r.range();
                        sum += (range[0] + range[1]) / 2;
                    }
                    catch (e) { }
                }
            }
            catch (e_8_1) { e_8 = { error: e_8_1 }; }
            finally {
                try {
                    if (foes_1_1 && !foes_1_1.done && (_b = foes_1["return"])) _b.call(foes_1);
                }
                finally { if (e_8) throw e_8.error; }
            }
            if (sum > bestSum) {
                best = type;
                bestSum = sum;
            }
        }
    }
    catch (e_7_1) { e_7 = { error: e_7_1 }; }
    finally {
        try {
            if (REMIX_TRIFECTA_PROBES_1_1 && !REMIX_TRIFECTA_PROBES_1_1.done && (_a = REMIX_TRIFECTA_PROBES_1["return"])) _a.call(REMIX_TRIFECTA_PROBES_1);
        }
        finally { if (e_7) throw e_7.error; }
    }
    return best;
}
exports.remixTrifectaPick = remixTrifectaPick;
//# sourceMappingURL=gen789.js.map