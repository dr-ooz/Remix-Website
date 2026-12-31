export const STORAGE_KEYS = {
  datasetId: "local:datasetId",
  pokedex: "local:pokedex",
  moves: "local:moves",
  sheetId: "local:sheetId",
  pinnedMoves: "session:pinnedMoves",
  pinnedPokemon: "session:pinnedPokemon",
} as const satisfies Record<string, StorageItemKey>;

type TYPE =
  | "Normal"
  | "Fire"
  | "Water"
  | "Electric"
  | "Grass"
  | "Ice"
  | "Fighting"
  | "Poison"
  | "Ground"
  | "Flying"
  | "Psychic"
  | "Bug"
  | "Rock"
  | "Ghost"
  | "Dragon"
  | "Dark"
  | "Steel"
  | "Fairy";

type TypeChart = Partial<Record<TYPE | "Super Effective", 0 | 0.5 | 0.75 | 1 | 1.25 | 2>>;

interface DatasetData {
  value: string;
  label: string;
  sheetId: string;
  dexitedPokemon: Set<string>;
  unusable: Set<string>;
  magicItems: Record<string, { abilities: string[] }>;
  signatureItems: Record<string, string>;
  typeChart: Record<string, TypeChart>;
  tcAbilities: string[];
  tcItems: string[];
  tciOnlyIf: Record<string, string[]>;
}

const VANILLA_ABILITIES: Record<string, TypeChart> = {
  "Dry Skin": { Fire: 1.25, Water: 0 },
  "Sap Sipper": { Grass: 0 },
  "Motor Drive": { Electric: 0 },
  "Earth Eater": { Ground: 0 },
  "Well-Baked Body": { Fire: 0 },
  "Water Bubble": { Fire: 0.5 },
  "Purifying Salt": { Ghost: 0.5 },
  "Prism Armor": { "Super Effective": 0.75 },
  Filter: { "Super Effective": 0.75 },
  "Flash Fire": { Fire: 0 },
  Fluffy: { Fire: 2 },
  "Guarding Gale": { Electric: 0.5, Ice: 0.5, Rock: 0.5 },
  Heatproof: { Fire: 0.5 },
  Levitate: { Ground: 0 },
  "Lightning Rod": { Electric: 0 },
  "Liquid Veil": { Fire: 0.5 },
  Resilient: { "Super Effective": 0.75 },
  "Solid Rock": { "Super Effective": 0.75 },
  "Storm Drain": { Water: 0 },
  "Thick Fat": { Fire: 0.5, Ice: 0.5 },
  "Volt Absorb": { Electric: 0 },
  "Water Absorb": { Water: 0 },
};

const VANILLA_TYPE_CHART: Record<string, TypeChart> = {
  Normal: { Fighting: 2, Ghost: 0 },
  Fire: {
    Fire: 0.5,
    Water: 2,
    Grass: 0.5,
    Ice: 0.5,
    Ground: 2,
    Bug: 0.5,
    Rock: 2,
    Steel: 0.5,
    Fairy: 0.5,
  },
  Water: { Fire: 0.5, Water: 0.5, Electric: 2, Grass: 2, Ice: 0.5, Steel: 0.5 },
  Electric: { Electric: 0.5, Ground: 2, Flying: 0.5, Steel: 0.5 },
  Grass: {
    Fire: 2,
    Water: 0.5,
    Electric: 0.5,
    Grass: 0.5,
    Ice: 2,
    Poison: 2,
    Ground: 0.5,
    Flying: 2,
    Bug: 2,
  },
  Ice: { Fire: 2, Ice: 0.5, Fighting: 2, Rock: 2, Steel: 2 },
  Fighting: { Flying: 2, Psychic: 2, Bug: 0.5, Rock: 0.5, Dark: 0.5, Fairy: 2 },
  Poison: { Grass: 0.5, Fighting: 0.5, Poison: 0.5, Ground: 2, Psychic: 2, Bug: 0.5, Fairy: 0.5 },
  Ground: { Water: 2, Electric: 0, Grass: 2, Ice: 2, Poison: 0.5, Rock: 0.5 },
  Flying: { Electric: 2, Grass: 0.5, Ice: 2, Fighting: 0.5, Ground: 0, Bug: 0.5, Rock: 2 },
  Psychic: { Fighting: 0.5, Psychic: 0.5, Bug: 2, Ghost: 2, Dark: 2 },
  Bug: { Fire: 2, Grass: 0.5, Fighting: 0.5, Ground: 0.5, Flying: 2, Rock: 2 },
  Rock: {
    Normal: 0.5,
    Fire: 0.5,
    Water: 2,
    Grass: 2,
    Fighting: 2,
    Poison: 0.5,
    Ground: 2,
    Flying: 0.5,
    Steel: 2,
  },
  Ghost: { Normal: 0, Fighting: 0, Poison: 0.5, Bug: 0.5, Ghost: 2, Dark: 2 },
  Dragon: { Fire: 0.5, Water: 0.5, Electric: 0.5, Grass: 0.5, Ice: 2, Dragon: 2, Fairy: 2 },
  Dark: { Fighting: 2, Psychic: 0, Bug: 2, Ghost: 0.5, Dark: 0.5, Fairy: 2 },
  Steel: {
    Normal: 0.5,
    Fire: 2,
    Grass: 0.5,
    Ice: 0.5,
    Fighting: 2,
    Poison: 0,
    Ground: 2,
    Flying: 0.5,
    Psychic: 0.5,
    Bug: 0.5,
    Rock: 0.5,
    Dragon: 0.5,
    Steel: 0.5,
    Fairy: 0.5,
  },
  Fairy: { Fighting: 0.5, Poison: 2, Bug: 0.5, Dragon: 0, Dark: 0.5, Steel: 2 },

  ...VANILLA_ABILITIES,
};
const TCA = Object.keys(VANILLA_ABILITIES);

// Remix abilities that change type matchups (same as the calc's gen 7 immunities)
const REMIX_ABILITIES: Record<string, TypeChart> = {
  Ethereal: { Dark: 0 },
  Unmeltable: { Fire: 0 },
  Hydration: { Water: 0 },
  Trifecta: { Fire: 0, Ice: 0, Electric: 0 },
  Purification: { Poison: 0 },
  Sinister: { Fairy: 0 },
};

// Abilities that cut damage from certain moves rather than types: no type chart change, but the sidebar lists them
// (with a *) and says what they do
export const ABILITY_NOTES: Record<string, string> = {
  "Wind Rider": "Immune to wind moves",
  Bulletproof: "Ball, bomb and similar moves are at most not very effective",
  Soundproof: "Immune to sound moves",
  "Punk Rock": "Takes half damage from sound moves",
  "Queenly Majesty": "Immune to priority moves",
  Dazzling: "Immune to priority moves",
  "Armor Tail": "Immune to priority moves",
  Swiftness: "Immune to priority moves",
  Elegance: "Immune to priority moves",
  "Ice Scales": "Takes half damage from special moves",
  "Fur Coat": "Takes half damage from physical moves",
  Multiscale: "Takes half damage at full HP",
  "Shadow Shield": "Takes half damage at full HP",
  Fluffy: "Takes half damage from contact moves (double from Fire)",
  "Wonder Guard": "Only super effective moves hit it",
};

// Signature items from the calc's item effects: which Pokemon hold one, and the abilities it gives.
// A Pokemon with several signature items gets one combined entry ("Metal Coat / Hard Stone").
// public view: holders that are not revealed yet are left out, unless the item shows them anyway (remix_view.js). Not imported from reveals.ts: that file uses this one,
// and this runs while both are still loading.
const listed = (item: string, n: string): boolean => (globalThis as any).RemixView?.itemLists(item, n) ?? false;
import sigItemsJson from "../../../../remix-data/signature_items.json";
import onlyEffectsJson from "../../../../remix-data/item_only_effects.json";
import newEvoJson from "../../../../remix-data/new_evo_lines.json";
import doozianJson from "../../../../remix-data/doozian_forms.json";
import animatedJson from "../../../../remix-data/animated_textures.json";
// designs whose textures move in the game (remix-data/animated_textures.json)
export const ANIMATED_TEXTURES = new Set((animatedJson as { names: string[] }).names);
// Doozian filter sections (remix-data/doozian_forms.json): the New Pokemon section in order (names can repeat from the
// main list), the Renamed section, and names that only show in the New section
export const DOOZIAN_ORDER = doozianJson as unknown as { newOrder?: string[]; renamed?: string[]; mainExclude?: string[]; alsoMain?: string[]; notInGrid?: string[] };
// New Evo Lines filter: sections of lines (a dex-board group, or exactly these Pokemon)
export const NEW_EVO_SECTIONS = (newEvoJson as unknown as { sections: { label: string; sub?: string; lines: { title: string; fullTitle?: string; split?: boolean; note: string; names?: string[]; detail?: string; also?: string[]; group?: string; mons?: string[]; needs?: string; newPreEvo?: string[]; newEvo?: string[] }[] }[] }).sections;
// how many Pokemon gained a pre-evolution, or were single-stage in vanilla and evolve now
const newPreEvo = new Set(NEW_EVO_SECTIONS.flatMap((s) => s.lines.flatMap((l) => [...(l.newPreEvo ?? []), ...(l.newEvo ?? [])])));
// brand new Pokemon (bold in the cards' notes)
export const NEW_SPECIES = (newEvoJson as unknown as { newSpecies: string[] }).newSpecies;
export const NEW_EVO_COUNT = newPreEvo.size;
// single-stage Pokemon whose Megas / forms show under them in the "leaves only X" list
export const SINGLE_FORMS = (newEvoJson as unknown as { singleForms: string[] }).singleForms;
// single-stage Pokemon that still have no pre-evolution
export const STILL_SINGLE = (newEvoJson as unknown as { stillSingle: string[] }).stillSingle.filter((n) => !newPreEvo.has(n));
// effects items give under a name that isn't an ability in the game (Seed Sower, Petrify...): searchable like abilities
export const ITEM_ONLY_EFFECTS = Object.fromEntries(Object.entries(onlyEffectsJson).filter(([k]) => k[0] !== "_")) as unknown as
  Record<string, { desc: string; what?: string; items: Record<string, string[]>; abilities?: Record<string, string[]> }>;

const SIG = (() => {
  const id = (n: string) => n.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
  const byMon: Record<string, string[]> = {};
  const data = sigItemsJson as unknown as Record<string, { holders: string[]; abilities: string[]; byHolder?: Record<string, string[]>; anyHolder?: string[] }>;
  const given: Record<string, Record<string, string[]>> = {}; // Pokemon -> item -> the abilities that item gives this Pokemon
  for (const [item, info] of Object.entries(data)) for (const h of info.holders) if (listed(item, h)) {
    (byMon[id(h)] ??= []).push(item);
    (given[id(h)] ??= {})[item] = [...(info.byHolder?.[h] ?? info.abilities), ...(info.anyHolder ?? [])];
  }
  for (const [name, e] of Object.entries(ITEM_ONLY_EFFECTS)) for (const [item, hs] of Object.entries(e.items)) for (const h of hs)
    if (given[id(h)]?.[item]) given[id(h)]![item] = [...given[id(h)]![item]!, name];
  const signatureItems: Record<string, string> = {};
  const magicItems: Record<string, { abilities: string[] }> = {};
  for (const [mon, items] of Object.entries(byMon)) {
    const name = items.join(" / ");
    signatureItems[mon] = name;
    magicItems[name] = { abilities: [...new Set(items.flatMap((i) => data[i]!.abilities))] };
  }
  return { signatureItems, magicItems, given };
})();
// what each signature item gives a Pokemon: id -> item -> abilities (Hard Stone gives only Torterra Headstrong, not every holder)
export const ITEM_ABILITIES: Record<string, Record<string, string[]>> = SIG.given;

// ability -> the items that give it to ANY holder (Infected -> Spoiled Milk)
export const ANY_HOLDER_ITEMS: Record<string, string[]> = {};
for (const [item, info] of Object.entries(sigItemsJson as unknown as Record<string, { anyHolder?: string[] }>)) for (const a of info.anyHolder ?? []) (ANY_HOLDER_ITEMS[a] ??= []).push(item);

export const DATASET_IDS: DatasetData[] = [
  {
    value: "remix",
    label: "Sweltering Sun",
    sheetId: "1qXyNhB8KGqqCExq-dYXUIm1FGgHfpjvuvps1V6npFnU",
    dexitedPokemon: new Set(["mimikyubusted", "mimikyubustedtotem", "magearnaoriginal"]),
    unusable: new Set(),
    // every Remix signature item (remix-data/signature_items.json, from the calc's item effects)
    magicItems: SIG.magicItems,
    signatureItems: SIG.signatureItems,
    typeChart: {
      ...VANILLA_TYPE_CHART,
      Ice: { ...VANILLA_TYPE_CHART.Ice, Ice: 0 },
      Fighting: { ...VANILLA_TYPE_CHART.Fighting, Bug: 1 },
      Water: { ...VANILLA_TYPE_CHART.Water, Poison: 2 }, // Poison is super effective on Water
      Rock: { ...VANILLA_TYPE_CHART.Rock, Bug: 0.5 },
      Ghost: { ...VANILLA_TYPE_CHART.Ghost, Bug: 1 },
      Fairy: { ...VANILLA_TYPE_CHART.Fairy, Bug: 1 },

      "Shiny Scale": { Dragon: 0.5 },
      ...REMIX_ABILITIES,
    },
    tcAbilities: [...TCA, ...Object.keys(REMIX_ABILITIES)],
    tcItems: ["Shiny Scale"],
    tciOnlyIf: { "Shiny Scale": ["Ariados", "Spinarak"] },
  },
  {
    value: "scrambled",
    label: "Scrambled Scarlet",
    sheetId: "1aSg996CVQ6RZwi9LPXVST73kV5lkznPd50rvDNqndqs",
    dexitedPokemon: new Set([
      "caterpie",
      "weedle",
      "pidgey",
      "rattata",
      "spearow",
      "nidoranf",
      "nidoranm",
      "zubat",
      "paras",
      "abra",
      "machop",
      "ponyta",
      "farfetchd",
      "onix",
      "krabby",
      "cubone",
      "lickitung",
      "tangela",
      "kangakhan",
      "goldeen",
      "staryu",
      "mimejr",
      "mrmime",
      "smoochum",
      "pinsir",
      "omanyte",
      "kabuto",
      "aerodactyl",

      "ledyba",
      "togepi",
      "natu",
      "unown",
      "wynaut",
      "shuckle",
      "corsola",
      "remoraid",
      "mantyke",
      "miltank",
      "celebi",

      "zigzagoon",
      "wurmple",
      "taillow",
      "nincada",
      "shedinja",
      "whismur",
      "skitty",
      "mawile",
      "aron",
      "electrike",
      "budew",
      "carvanha",
      "wailmer",
      "spinda",
      "lunatone",
      "solrock",
      "baltoy",
      "lileep",
      "anorith",
      "castform",
      "kecleon",
      "absol",
      "spheal",
      "clamperl",
      "relicanth",

      "bidoof",
      "burmy",
      "cherubi",
      "buneary",
      "glameow",
      "chatot",
      "skorupi",
      "carnivine",

      "victini",
      "patrat",
      "lillipup",
      "purrloin",
      "pansage",
      "pansear",
      "panpour",
      "munna",
      "pidove",
      "roggenrola",
      "woobat",
      "audino",
      "tympole",
      "palpitoad",
      "throh",
      "sawk",
      "venipede",
      "darumaka",
      "maractus",
      "dwebble",
      "sigilyph",
      "yamask",
      "tirtouga",
      "archen",
      "trubbish",
      "vanillite",
      "emolga",
      "karrablast",
      "frillish",
      "ferroseed",
      "kling",
      "elgyem",
      "shelmet",
      "stunfisk",
      "druddigon",
      "bouffalant",
      "heatmor",
      "durant",
      "genesect",

      "bunnelby",
      "pancham",
      "furfrou",
      "honedge",
      "spritzee",
      "swirlix",
      "binacle",
      "helioptile",
      "tyrunt",
      "amaura",
      "pumpkaboo",
      "xerneas",
      "yveltal",
      "zygarde",

      "wishiwashi",
      "morelull",
      "stufful",
      "wimpod",
      "pyukumuku",
      "typenull",
      "turtonator",
      "togedemaru",
      "drampa",
      "dhelmise",
      "tapukoko",
      "tapulele",
      "tapubulu",
      "tapufini",
      "nihilego",
      "buzzwole",
      "pheromosa",
      "xurkitree",
      "celesteela",
      "kartana",
      "guzzlord",
      "marshadow",
      "poipole",
      "stakataka",
      "blacephalon",
      "meltan",

      "blipbug",
      "nickit",
      "gossifleur",
      "wooloo",
      "yamper",
      "sizzlipede",
      "clobbopus",
      "dracozolt",
      "arctizolt",
      "dracovish",
      "arctivish",

      "lugia",
      "ho-oh",
      "kyogre",
      "groudon",
      "dialga",
      "palkia",
      "zekrom",
      "reshiram",
      "kyuremblack",
      "kyuremwhite",
      "solgaleo",
      "lunala",
      "necrozmadusk",
      "necrozmadawn",
      "necrozmaultra",
      "zacian",
      "zamazenta",
      "calyrex",

      "mimikyubusted",
      "mimikyubustedtotem",
      "magearnaoriginal",
    ]),
    unusable: new Set(["koraidon", "miraidon"]),
    magicItems: {},
    signatureItems: {},
    typeChart: { ...VANILLA_TYPE_CHART, "Earth Eater": { Ground: 0 } },
    tcAbilities: [...TCA, "Earth Eater"],
    tcItems: [],
    tciOnlyIf: {},
  },
];

export const SCREENS: Option[] = [
  { value: "pokedex", label: "Pokémon" },
  { value: "moves", label: "Moves & Type Chart" },
];

export const STAT_KEYS = ["hp", "atk", "def", "spa", "spd", "spe"] as const;
// Calc sidebar edit: the site-wide stat palette (calc repo src/js/remix_stat_colors.js),
// read at build time so the sidebar, boss guide and site all use the same colors.
// Index = floor(stat / 10); the last entry covers 250 and up.
import statColorsJs from "../../../../src/js/remix_stat_colors.js?raw";
export const STAT_COLOURS: string[] = JSON.parse(
  statColorsJs.slice(statColorsJs.indexOf("[", statColorsJs.indexOf("REMIX_STAT_COLORS")), statColorsJs.indexOf("]", statColorsJs.indexOf("REMIX_STAT_COLORS")) + 1),
);
export const statColour = (v: number) => STAT_COLOURS[Math.max(0, Math.min(STAT_COLOURS.length - 1, Math.floor(v / 10)))];

// Type colors: the site's one palette (src/js/remix_type_colors.js), read at build time.
import typeColorsJs from "../../../../src/js/remix_type_colors.js?raw";
export const TYPE_COLOURS: Record<string, string> = JSON.parse(
  typeColorsJs.slice(typeColorsJs.indexOf("{", typeColorsJs.indexOf("var REMIX_TYPE_COLORS")), typeColorsJs.indexOf("}", typeColorsJs.indexOf("var REMIX_TYPE_COLORS")) + 1),
);

// Local color editor preview (localhost only): colors picked but not saved yet, this browser only.
if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
  try {
    const p = JSON.parse(localStorage.getItem("remixColorPreview") || "null");
    if (p?.types) for (const t in p.types) if (t in TYPE_COLOURS && /^#[0-9a-f]{6}$/i.test(p.types[t])) TYPE_COLOURS[t] = p.types[t];
    if (Array.isArray(p?.stats) && p.stats.length === STAT_COLOURS.length) STAT_COLOURS.splice(0, p.stats.length, ...p.stats);
  } catch {}
}

export const TYPES: Option[] = [
  { label: "(Type)", value: "" },
  { label: "Normal", value: "Normal" },
  { label: "Fire", value: "Fire" },
  { label: "Water", value: "Water" },
  { label: "Grass", value: "Grass" },
  { label: "Electric", value: "Electric" },
  { label: "Ice", value: "Ice" },
  { label: "Fighting", value: "Fighting" },
  { label: "Poison", value: "Poison" },
  { label: "Ground", value: "Ground" },
  { label: "Flying", value: "Flying" },
  { label: "Psychic", value: "Psychic" },
  { label: "Bug", value: "Bug" },
  { label: "Rock", value: "Rock" },
  { label: "Ghost", value: "Ghost" },
  { label: "Dragon", value: "Dragon" },
  { label: "Dark", value: "Dark" },
  { label: "Steel", value: "Steel" },
  { label: "Fairy", value: "Fairy" },
];
export const CATEGORIES: Option[] = [
  { label: "(Category)", value: "" },
  { label: "Physical", value: "Physical" },
  { label: "Special", value: "Special" },
  { label: "Status", value: "Status" },
];

// TODO: move SPECIES_NAMES, FORM_NAMES, RENAME, and UNUSED to DatasetData
export const SPECIES_NAMES: Record<string, string> = {
  porygonz: "Porygon-Z",
  nidoranf: "Nidoran F",
  nidoranm: "Nidoran M",
  typenull: "Type: Null",
};
export const FORM_NAMES: Record<string, string> = {
  venusaur1: "Mega",
  charizard1: "Mega X",
  charizard2: "Mega Y",
  blastoise1: "Mega",
  beedrill1: "Mega",
  pidgeot1: "Mega",
  rattata1: "Alola",
  raticate1: "Alola",
  raticate2: "Alola Totem",
  raichu1: "Alola",
  sandshrew1: "Alola",
  sandslash1: "Alola",
  vulpix1: "Alola",
  ninetales1: "Alola",
  diglett1: "Alola",
  dugtrio1: "Alola",
  meowth1: "Alola",
  meowth2: "Galar",
  persian1: "Alola",
  growlithe1: "Hisui",
  arcanine1: "Hisui",
  alakazam1: "Mega",
  geodude1: "Alola",
  graveler1: "Alola",
  golem1: "Alola",
  ponyta1: "Galar",
  rapidash1: "Galar",
  slowpoke1: "Galar",
  slowbro1: "Mega",
  slowbro2: "Galar",
  farfetchd1: "Galar",
  grimer1: "Alola",
  muk1: "Alola",
  gengar1: "Mega",
  voltorb1: "Hisui",
  electrode1: "Hisui",
  exeggutor1: "Alola",
  marowak1: "Alola",
  marowak2: "Alola Totem",
  weezing1: "Galar",
  kangaskhan1: "Mega",
  mrmime1: "Galar",
  pinsir1: "Mega",
  tauros1: "Paldea",
  tauros2: "Paldea Blaze",
  tauros3: "Paldea Aqua",
  gyarados1: "Mega",
  aerodactyl1: "Mega",
  articuno1: "Galar",
  zapdos1: "Galar",
  moltres1: "Galar",
  mewtwo1: "Mega X",
  mewtwo2: "Mega Y",
  typhlosion1: "Hisui",
  ampharos1: "Mega",
  wooper1: "Paldea",
  slowking1: "Galar",
  steelix1: "Mega",
  qwilfish1: "Hisui",
  scizor1: "Mega",
  heracross1: "Mega",
  sneasel1: "Hisui",
  corsola1: "Galar",
  houndoom1: "Mega",
  tyranitar1: "Mega",
  sceptile1: "Mega",
  blaziken1: "Mega",
  swampert1: "Mega",
  zigzagoon1: "Galar",
  linoone1: "Galar",
  gardevoir1: "Mega",
  sableye1: "Mega",
  mawile1: "Mega",
  aggron1: "Mega",
  medicham1: "Mega",
  manectric1: "Mega",
  sharpedo1: "Mega",
  camerupt1: "Mega",
  altaria1: "Mega",
  castform1: "Sunny",
  castform2: "Rainy",
  castform3: "Snowy",
  banette1: "Mega",
  absol1: "Mega",
  glalie1: "Mega",
  salamence1: "Mega",
  metagross1: "Mega",
  latias1: "Mega",
  latios1: "Mega",
  kyogre1: "Primal",
  groudon1: "Primal",
  rayquaza1: "Mega",
  deoxys1: "Attack",
  deoxys2: "Defense",
  deoxys3: "Speed",
  wormadam1: "Sandy",
  wormadam2: "Trash",
  cherrim1: "Sunshine",
  shellos1: "East",
  gastrodon1: "East",
  lopunny1: "Mega",
  garchomp1: "Mega",
  lucario1: "Mega",
  abomasnow1: "Mega",
  gallade1: "Mega",
  rotom1: "Heat",
  rotom2: "Wash",
  rotom3: "Frost",
  rotom4: "Fan",
  rotom5: "Mow",
  dialga1: "Origin",
  palkia1: "Origin",
  giratina1: "Origin",
  shaymin1: "Sky",
  samurott1: "Hisui",
  audino1: "Mega",
  lilligant1: "Hisui",
  basculin1: "Blue Striped",
  basculin2: "White Striped",
  darumaka1: "Galar",
  darmanitan1: "Zen",
  darmanitan2: "Galar",
  darmanitan3: "Galar Zen",
  yamask1: "Galar",
  zorua1: "Hisui",
  zoroark1: "Hisui",
  deerling3: "",
  sawsbuck3: "",
  stunfisk1: "Galar",
  braviary1: "Hisui",
  tornadus1: "Therian",
  thundurus1: "Therian",
  landorus1: "Therian",
  kyurem1: "White",
  kyurem2: "Black",
  keldeo1: "Resolute",
  meloetta1: "Pirouette",
  greninja2: "Ash",
  vivillon8: "Rainy",
  vivillon2: "Snowy",
  vivillon11: "Sandy",
  vivillon15: "",
  floette5: "Eternal",
  meowstic1: "F",
  aegislash1: "Blade",
  sliggoo1: "Hisui",
  goodra1: "Hisui",
  gourgeist1: "Small",
  gourgeist3: "Super",
  avalugg1: "Hisui",
  zygarde2: "10%",
  zygarde4: "Complete",
  diancie1: "Mega",
  hoopa1: "Unbound",
  decidueye1: "Hisui",
  gumshoos1: "Totem",
  vikavolt1: "Totem",
  oricorio1: "Pom Pom",
  oricorio2: "Pa'u",
  oricorio3: "Sensu",
  ribombee1: "Totem",
  lycanroc1: "Midnight",
  lycanroc2: "Dusk",
  wishiwashi1: "School",
  araquanid1: "Totem",
  lurantis1: "Totem",
  salazzle1: "Totem",
  minior0: "",
  minior7: "Red",
  minior8: "Orange",
  minior9: "Yellow",
  minior10: "Green",
  minior11: "Blue",
  minior12: "Indigo",
  minior13: "Violet",
  togedemaru1: "Totem",
  mimikyu2: "Totem",
  kommoo1: "Totem",
  necrozma1: "Dusk",
  necrozma2: "Dawn",
  necrozma3: "Ultra",
  magearna1: "Original",
  cramorant1: "Gulping",
  cramorant2: "Gorging",
  toxtricity1: "Low-key",
  eiscue1: "Noice",
  indeedee1: "F",
  morpeko1: "Hangry",
  zacian1: "Crowned",
  zamazenta1: "Crowned",
  eternatus: "Eternamax",
  urshifu1: "Rapid Strike",
  calyrex1: "Ice Rider",
  calyrex2: "Shadow Rider",
  ursaluna1: "Bloodmoon",
  basculegion1: "F",
  enamorus1: "Therian",
  oinkologne1: "F",
  palafin1: "Hero",
  gimmigoul1: "Roaming",
  ogerpon1: "Wellspring",
  ogerpon2: "Hearthflame",
  ogerpon3: "Cornerstone",
};

// Her extension renamed some ids to match her own sprite files (deerling ->
// deerlingwinter...). The calc sidebar uses the calc's data and sprites, whose
// ids are the plain names, so nothing is renamed here.
export const RENAME: Record<string, string> = {};
