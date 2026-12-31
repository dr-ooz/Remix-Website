import { wantedAbility, setWantedAbility, wantedSearch, setWantedSearch } from "@/utils/wantedMove";
import { Portal } from "solid-js/web";
import { statBars, ROW_H_BARS, SPRITE_SIZE, SPRITE_FILL } from "../components/Pokemon";
import { createVirtualizer } from "@tanstack/solid-virtual";
import clsx from "clsx";
import type { JSX } from "solid-js/jsx-runtime";
import { hiddenAbilities, hiddenLearns, revealCount, speciesKey, isSecret, PUBLIC_VIEW, isUnrevealed, spriteFile, itemMasked, itemTotal, hiddenNameParts } from "@/utils/reveals";
import { useItemInfo, cutAny, itemIconUrl, useCalcData, useAbilityDescs, useAbilityMoves, useMoveGroups, useEffectCats, useAbilityGroups, useOtherItems, useItemLocations } from "@/utils/calcData";
import { ITEM_ABILITIES, ANY_HOLDER_ITEMS, ITEM_ONLY_EFFECTS, DOOZIAN_ORDER, ANIMATED_TEXTURES, NEW_EVO_SECTIONS, NEW_EVO_COUNT, NEW_SPECIES, STILL_SINGLE, SINGLE_FORMS } from "@/utils/constants";
import itemSummonsJson from "../../../../remix-data/item_summons.json";
// weather / terrain abilities -> the signature items that summon the same thing (and which holders, and how)
const ITEM_SUMMONS = {
  ...itemSummonsJson,
  // Seed Sower / Sand Spit: only the abilities that do the same (their items are listed as "via a signature item")
  ...Object.fromEntries(Object.entries(ITEM_ONLY_EFFECTS).filter(([, e]) => e.what).map(([k, e]) => [k, { what: e.what, items: {}, abilities: e.abilities }])),
} as unknown as Record<string, { what: string; items: Record<string, { holders: string[]; how: string; desc?: string }>; abilities?: Record<string, string[]> }>;

type Order = "num" | "a-z" | "hp" | "atk" | "def" | "spa" | "spd" | "spe" | "bst";

// the look of the site's top tabs: purple to teal, left to right (Dooz 12-27)
const tint = (k: number) => ({ "--c": [[146, 34], [84, 201], [232, 176]].map(([a, b]) => Math.round(a + (b - a) * k)).join(",") });
const FICONS: Record<string, string> = {
  fresh: "M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z",
  item: "M5 9h14l-1 11H6zM9 9V7a3 3 0 0 1 6 0v2",
  swap: "M4 8h13l-3-3M20 16H7l3 3",
  evo: "M8.300 11l7.400-4M8.300 13l7.400 4M3.500 12a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M15.500 6a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M15.500 18a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0",
  type: "M12 3c4 5 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2-6 6-11z",
  ability: "M13 3L5 14h6l-1 7 8-11h-6z",
  move: "M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
};
const FIcon = (props: { k: string }) => (
  <svg class="dz-fi" viewBox="0 0 24 24" aria-hidden="true"><path d={FICONS[props.k]} /></svg>
);

const ORDERS: Option<Order>[] = [
  { label: "#", value: "num" },
  { label: "A-Z", value: "a-z" },
  { label: "HP", value: "hp" },
  { label: "Atk", value: "atk" },
  { label: "Def", value: "def" },
  { label: "SpA", value: "spa" },
  { label: "SpD", value: "spd" },
  { label: "Spe", value: "spe" },
  { label: "BST", value: "bst" },
];

type Mark = { name: string; fresh: boolean }; // a name marked in a card's note. fresh: a brand new Pokemon, else one that had no evolution line before
type PokemonRowItem =
  | { type: "item"; data: PokemonData; famStart?: boolean; extra?: boolean } // extra: shown under an opened evolution note
  | { type: "header"; label: string; sub?: string; expand?: boolean; fold?: { open: boolean; mons: PokemonData[]; key?: string } }
  | { type: "itemhead"; name: string; icon: string; desc: string; open: boolean; n: number; total?: number; loc?: string; pick?: boolean } // loc: where it is found; pick: the arrow lists its holders
  | { type: "abhead"; name: string; desc: string; note: string; count: string } // a row of the Ability list
  | { type: "forms"; key: string; species: string; n: number; open: boolean; mons: PokemonData[] }
  | { type: "seasons" }
  | { type: "evonote"; note: number }
  | { type: "evocard"; key: string; title: string; split: boolean; note: string; marks: Mark[]; family: PokemonData[]; mons: PokemonData[]; open: boolean; famStart?: boolean }; // mons: the ones that match the other filters
const ITEM_HEAD_H = 80; // an item's row: its icon (72px) + its name and up to 4 lines of its in-game description
const ITEM_LOC_H = 14; // px: "Location: ..." under an item's text
const ITEM_HOW_H = 14; // px: the extra line under the name ("Summons Grassy Terrain when hit")
const CARD_H = 31; // a compact evolution line: its title (+ 13px per line of its note, + its rows of minisprites)
const CARD_SPRITE_H = 62;
const CARD_PER_ROW = 6; // longer lines (Pikachu, Mew, Minior...) split into even rows
const cardRows = <T,>(list: T[]): T[][] => {
  const n = Math.ceil(list.length / Math.ceil(list.length / CARD_PER_ROW));
  return Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
};
const FORMS_H = 26; // the "show / hide forms" row under Furfrou / Minior (open: just the label)
const FORMS_STRIP_H = 40; // folded: the hidden forms' minisprites side by side under the label
// Seasonal Spirit box under Sawsbuck (looks like a folded forms row, but doesn't open): the seasons the rows don't show
const SEASONS = ["spring", "winter", "autumn"];
const SEASONS_TEXT = "Seasonal Spirit changes effects based on your form!";
// the text wraps to a 2nd line when the sidebar is narrow (it used to be cut off)
const SEASONS_TEXT_H = 34, SEASONS_STRIP_H = 60;
// evolution notes: a box like the Seasonal Spirit one under a line that can also evolve into other Pokemon
// (after: the line, by any member; mons: the minisprites shown)
const NOTE_ONE_H = 40; // a note with one Pokemon: one line, its minisprite (smaller) then the text
const EVO_NOTES = [
  { after: "Mew", text: "Mew's unstable DNA allows you to choose to evolve into various Pokémon!",
    mons: ["celebi", "jirachi", "uxie", "mesprit", "azelf", "victini", "marshadow"] },
  { after: "Mime Jr.", text: "Mime Jr. can also choose to evolve into Blacephalon!", mons: ["blacephalon"] },
  { after: "Unown", text: "Unown can also choose to evolve into Stakataka!", mons: ["stakataka"] },
  // the other way round: under the Pokemon they can evolve into
  { after: "Celebi", text: "Celebi can also evolve from Mew!", mons: ["mew"] },
  { after: "Jirachi", text: "Jirachi can also evolve from Mew!", mons: ["mew"] },
  { after: "Uxie", text: "Uxie, Mesprit and Azelf can also evolve from Mew!", mons: ["mew"] },
  { after: "Victini", text: "Victini can also evolve from Mew!", mons: ["mew"] },
  { after: "Marshadow", text: "Marshadow can also evolve from Mew!", mons: ["mew"] },
  { after: "Blacephalon", text: "Blacephalon can also evolve from Mime Jr.!", mons: ["mimejr"] },
  { after: "Stakataka", text: "Stakataka can also evolve from Unown!", mons: ["unown"] },
];
// a note's arrow opens the shown Pokemon's own rows under it // one line of text, then the sprites (same scale as the rows: 56px = 30px sprite)
// species with many look-alike forms: folded under the first one (folded by default in the item groups)
const FOLD_SPECIES = ["Furfrou", "Minior", "Silvally", "Rotom", "Deoxys", "Castform"];
// folded forms shown as a grid (columns) instead of one strip: Silvally's 17 Memory forms = 9 on top, 8 below
const FORM_GRID: Record<string, number> = { Silvally: 9 };
const FORM_GRID_ROW_H = 30;
// folded label instead of "Show N more forms"
const FORMS_LABEL: Record<string, string> = { Silvally: "Every Silvally form is part Steel!" };
// folded forms rows whose whole text is replaced (no "(Click to show all)" after it)
const FORMS_TEXT: Record<string, string> = { Furfrou: "Show all forms - each with different types!", Minior: "Show all forms - each with different types!" };
// between two evolution lines: a black gap this tall (the line above keeps its gray bottom border, the next starts with one)
const FAM_GAP = 7; // inside the next line's first row: 1px white + 5px black + 1px white (the row above drops its gray line)
// "New Additions": official Pokémon and Megas that weren't in USUM. Dooz's own Megas (Persian, Kingler, Snorlax) are not in it yet: ask Dooz.
const NEW_ADDITIONS = new Set(["Meltan", "Melmetal", ...["Dragonite", "Froslass", "Scolipede", "Eelektross", "Chesnaught", "Delphox", "Greninja", "Barbaracle", "Dragalge", "Malamar", "Drampa"].map((n) => n + "-Mega")]);
// "New Pokémon Species" (New Pokemon filter): folded by default into a grid of its minisprites, this many per row
const NEW_GRID_COLS = 9;
const newGridH = (n: number) => Math.ceil(n / NEW_GRID_COLS) * FORM_GRID_ROW_H + 6;
// the single-stage Pokemon a row belongs to (Sableye-Mega -> Sableye, Oricorio-Sensu -> Oricorio)
const singleOf = (p: PokemonData) => {
  const base = (p as any).baseSpecies as string | undefined;
  return base && SINGLE_FORMS.includes(base) ? base : p.name;
};
const stripH = (species: string, n: number) =>
  FORM_GRID[species] ? Math.ceil(n / FORM_GRID[species]!) * FORM_GRID_ROW_H + 4 : FORMS_STRIP_H;
// minisprite grids (folded forms, New Species, crit immunity groups...): each sprite drawn at a share of its cell
// that follows its size in the main list (its visible height x its SPRITE_SIZE), softened so small ones stay
// readable: Cacnea smaller than Cacturne, Kabuto not giant beside a wide Mega Kingler. Feet on the cell bottom.
const miniScale = (p: PokemonData) => {
  const [top, bottom] = (p as any).spriteY ?? [0, 30];
  const size = (bottom - top) * (SPRITE_SIZE[nameToId(p.name)] ?? 1) / 30;
  return Math.min(1, Math.max(0.55, Math.pow(size, 0.6)));
};
// one minisprite cut to its drawing, standing on the bottom of its cell
const MiniSprite = (props: { p: PokemonData }) => {
  const [top, bottom] = (props.p as any).spriteY ?? [0, 30];
  const w = (props.p as any).spriteW ?? 40, h = bottom - top;
  return (
    <div class="flex h-full w-full items-end justify-center [container-type:size]">
      <div
        class="-scale-x-100"
        style={{
          width: `min(100cqw, ${(miniScale(props.p) * 100 * w) / h}cqh)`,
          "aspect-ratio": `${w} / ${h}`,
          "background-image": `url(/calcsprites/${spriteFile(props.p)}.png)`,
          "background-size": `100% ${(3000 / h).toFixed(3)}%`,
          "background-position": `0 ${h < 30 ? ((100 * top) / (30 - h)).toFixed(3) : 0}%`,
          "background-repeat": "no-repeat",
          "image-rendering": "pixelated",
        }}
      />
    </div>
  );
};
// A card's evolution stages. Many icons of a family are drawn about equally big in the game (Burmy ~ Wormadam), so an
// earlier stage is shown at most STAGE_SIZE as big as the biggest of the next stage, and always a bit smaller than its smallest.
const STAGE_SIZE = 0.8, STAGE_SMALLEST = 0.85;
// Stages the (partly vanilla) evolution data doesn't give. Everyone else without a pre-evolution in the card: the first
// member is stage 0, the others stage 1; a form of the first member (Rotom, Deoxys...) is stage 0 too.
const CARD_STAGE: Record<string, number> = {
  Bounsour: 0, Chimpower: 0, Beautifly: 2, "Wormadam-Sand": 1, Mothim: 2, "Wormadam-Snow": 1, Vivillon: 2, Venomoth: 2, Clefable: 2,
  Carnivoid: 2, "Graveler-Alola": 1, Nidorina: 1, "Raticate-Plague": 1, "Floette-Eternal": 1, Necrozma: 2, Umbreon: 0, Espeon: 0, Leafeon: 0,
};
// really bigger than (some of) what they evolve into
const STAGE_FREE = ["Cosmog", "Wishiwashi-School"];
const isMega = (n: string) => /-Mega(-[XY])?$/.test(n);
const cardStages = (family: PokemonData[]) => {
  const byName = new Map(family.map((p) => [p.name, p])), first = family[0]?.name.split("-")[0];
  const stage = (p: PokemonData, guard = 0): number => {
    if (CARD_STAGE[p.name] !== undefined) return CARD_STAGE[p.name]!;
    const prevo = byName.get((p as any).prevo);
    if (prevo && guard < 6) return stage(prevo, guard + 1) + 1;
    return p.name.split("-")[0] === first ? 0 : 1;
  };
  return new Map(family.filter((p) => !isMega(p.name)).map((p) => [p.name, stage(p)]));
};
// a compact card's minisprites: every member at its size in the main list relative to the others (earlier
// stages smaller, see STAGE_SIZE), the whole family
// enlarged together until it fills the card's height or width
const CardSprites = (props: { family: PokemonData[]; mons: PokemonData[]; width: number }) => {
  const own = (p: PokemonData) => {
    const id = nameToId(p.name), [top, bottom] = ((p as any).spriteY ?? [0, 30]) as [number, number], h = bottom - top;
    const s = SPRITE_FILL[id] !== undefined ? 27 / h : SPRITE_SIZE[id] ?? 1;
    return { top, h, s, w: ((p as any).spriteW ?? 40) as number };
  };
  // last stage first, so each one is measured against the already adjusted next stage
  const sizes = createMemo(() => {
    const out = new Map(props.family.map((p) => [p.name, own(p)])), stages = cardStages(props.family);
    const big = (n: string) => { const z = out.get(n)!; return z.s * Math.sqrt(z.w * z.h); };
    for (let st = Math.max(0, ...stages.values()) - 1; st >= 0; st--) {
      const next = [...stages].filter(([, x]) => x === st + 1).map(([n]) => big(n));
      if (!next.length) continue;
      const most = Math.min(STAGE_SIZE * Math.max(...next), STAGE_SMALLEST * Math.min(...next));
      for (const [n, x] of stages) if (x === st && !STAGE_FREE.includes(n) && big(n) > most) out.get(n)!.s *= most / big(n);
    }
    return out;
  });
  const size = (p: PokemonData) => sizes().get(p.name)!;
  const rows = () => cardRows(props.family);
  const rowW = (r: PokemonData[]) => r.reduce((a, p) => a + size(p).w * size(p).s, 0);
  const room = () => props.width - 20;
  const k = () => Math.min(3, (CARD_SPRITE_H - 5) / Math.max(...props.family.map((p) => size(p).h * size(p).s)),
    ...rows().map((r) => (room() - 8 * (r.length - 1)) / rowW(r)));
  return (
    <For each={rows()}>
      {(r) => (
        <div class="flex w-full items-end justify-center" style={{ height: `${CARD_SPRITE_H}px`, gap: `${Math.min(30, (room() - rowW(r) * k()) / Math.max(1, r.length - 1))}px` }}>
          <For each={r}>
            {(p) => (
              <div
                class="flex-none -scale-x-100"
                title={p.name}
                style={{
                  opacity: props.mons.some((m) => m.name === p.name) ? 1 : 0.3,
                  width: `${size(p).w * size(p).s * k()}px`,
                  height: `${size(p).h * size(p).s * k()}px`,
                  "background-image": `url(/calcsprites/${spriteFile(p)}.png)`,
                  "background-size": `100% ${(3000 / size(p).h).toFixed(3)}%`,
                  "background-position": `0 ${size(p).h < 30 ? ((100 * size(p).top) / (30 - size(p).h)).toFixed(3) : 0}%`,
                  "background-repeat": "no-repeat",
                  "image-rendering": "pixelated",
                }}
              />
            )}
          </For>
        </div>
      )}
    </For>
  );
};
const MARK_NEW = "font-bold text-white", MARK_JOINED = "italic underline decoration-white/50 underline-offset-2 text-white";
// a card's note with its new Pokemon and the ones that had no evolution line before marked (bold / italic + underlined)
// In a note, _text_ is italic and *text* is bold + underlined.
const markNote = (note: string, marks: Mark[]): { t: string; c: string }[] => note.split(/(_[^_]+_|\*[^*]+\*)/).filter(Boolean).flatMap((part) => {
  if (/^_.+_$/.test(part)) return [{ t: part.slice(1, -1), c: "italic" }];
  if (/^\*.+\*$/.test(part)) return [{ t: part.slice(1, -1), c: "font-bold text-white underline underline-offset-2" }];
  if (!marks.length) return [{ t: part, c: "" }];
  const names = [...new Set(marks.map((m) => m.name))].sort((a, b) => b.length - a.length);
  return part.split(new RegExp(`\\b(${names.join("|")})\\b`)).map((t) => {
    const m = marks.find((x) => x.name === t);
    return { t, c: m ? (m.fresh ? MARK_NEW : MARK_JOINED) : "" };
  });
});
// Battle Armor and Oblivious are the same ability in Remix (crit immunity): each search lists the other too
const CRIT_TWIN: Record<string, string> = { "Battle Armor": "Oblivious", Oblivious: "Battle Armor" };
// abilities that are variants of each other: searching one shows the other's card under it (click: its Pokemon below)
const ABILITY_VARIANT: Record<string, string> = { Intimidate: "Unnerve", Unnerve: "Intimidate" };
// the same weather, used differently (Dooz: neither is the stronger one): Sweltering Sun / Stormy Seas last while their user
// stays in and give an immunity; Drought / Drizzle stay up for the team. Searching one lists the other's Pokemon at the bottom
// (Hibernation / Estivation: the winter and summer sleep, signature abilities of Slaking and Mega Snorlax, Dooz 12-28)
const ABILITY_COUNTERPART: Record<string, string> = { Drought: "Sweltering Sun", "Sweltering Sun": "Drought", Drizzle: "Stormy Seas", "Stormy Seas": "Drizzle", Hibernation: "Estivation", Estivation: "Hibernation" };
const CRIT_ABILITIES = ["Battle Armor", "Oblivious", "Good Fortune", "Shell Armor"];
// same effect under another name: searching one lists the others' Pokemon after it
const ABILITY_CLONES: string[][] = [["Adaptability", "Titan's Core"], ["Huge Power", "Pure Power"],
  ["Mold Breaker", "Turboblaze", "Teravolt"], ["Clear Body", "Full Metal Body"], ["Multiscale", "Energy Shield"],
  ["Plus", "Minus"]];
// an ability and its clones: an item / ability that gives one of them counts for all of them
const sameAbility = (a: string) => ABILITY_CLONES.find((g) => g.includes(a)) ?? [a];
// the names in the small rows under an ability's card (Same effect, Has its effects, Includes), and the tiny hint at their right end
const REL_LINK = "cursor-pointer font-bold underline decoration-white/40 underline-offset-2 hover:decoration-white";
const RelHint = (props: { short?: boolean }) => <span class="dz-relhint float-right text-[9px] leading-[16px] font-normal tracking-tighter text-white/50 italic">{props.short ? "click" : "click to view"}</span>;
// old names people still search for (Energy Shield is in Shadow Shield's slot in game)
const ABILITY_OLD_NAMES: Record<string, string> = { "Shadow Shield": "Energy Shield", "Prism Armor": "Resilient", "Rock Head": "Headstrong", "Shell Armor": "Oblivious", "Defeatist": "Infected" };
// the names signature items use for an ability (or a clone of it): Resilient -> Prism Armor
// the little X in a filter card's top right corner (shows on hover, always on phones)
const CardX = (props: { what: string; drop: () => void; inside?: boolean }) => (
  <button type="button" class={cn("dz-card-x", props.inside && "dz-card-x-in")} title={`Take ${props.what} out of the filters`} aria-label={`Remove ${props.what}`}
    onClick={(e) => { e.stopPropagation(); props.drop(); }} onDblClick={(e) => e.stopPropagation()}>✕</button>
);
const itemNamesFor = (a: string) => Object.entries(ABILITY_OLD_NAMES).filter(([, now]) => sameAbility(a).includes(now) || CRIT_TWIN[a] === now).map(([old]) => old);
// signature items that also work as the Mega's Mega Stone, so that Mega does show under them
const MEGA_STONE_ITEMS: Record<string, string> = { "Persian-Mega": "Treasure Chest", "Alakazam-Mega": "Frosty Spoon",
  "Dragonite-Mega": "Dragon Scale", "Kingler-Mega": "Chipped Tooth" };
const cycle = (v: number) => (v === 0 ? 1 : v === 1 ? -1 : 0); // a main filter: off -> on -> reversed -> off

export const ScreenPokedex = (props: { datasetId: string; toolsSlot?: HTMLElement }) => {
  onMount(() => useOPT()![1](null));

  const datasetId = useDatasetId();
  const pokedex = usePokedex();
  const moves = useMoves();
  const sheetId = useSheetId();

  // the search box: what's typed filters by Pokemon name; picking a type / ability / move / item / filter from its
  // suggestions drops it into its cell below
  const [searchText, setSearchText] = createSignal("");
  const searchFilter = () => nameToId(searchText());
  const [typesFilter, setTypesFilter] = createSignal(["", ""]);

  const [order, setOrder] = createSignal<Order>("num");
  const [reversed, setReversed] = createSignal(false);

  const [abilityFilter, setAbilityFilter] = createSignal(["", "", ""]);

  // the three main filters: 0 off, 1 only those, -1 only those without (click: on -> reversed -> off),
  // and a picked item (shows the Pokemon that hold it)
  const [sigState, setSigState] = createSignal(0);
  const [doozState, setDoozState] = createSignal(0);
  const [tcState, setTcState] = createSignal(0);
  const itemView = () => sigState() === 1 || !!itemPick(); // the item groups
  // the item groups' order: featured (semi-signature first, then dex order), most / fewest holders, A-Z
  const [itemSort, setItemSort] = createSignal<"featured" | "most" | "fewest" | "az">("featured");
  // Furfrou / Minior forms: folded in the item groups (Minior also in the unfiltered dex), open elsewhere, unless the viewer flips one
  const [formsFlip, setFormsFlip] = createSignal<Record<string, boolean>>({});
  // item groups: "Show only items" folds every group; each item's arrow folds / opens just that one
  const [itemsOnly, setItemsOnly] = createSignal(false);
  // Doozian filter: which section comes first (remembered)
  const [dzFirst, setDzFirstRaw] = createSignal<string>((() => { try { const v = localStorage.getItem("dzDoozianFirst"); return v === "main" ? "main" : "new"; } catch { return "new"; } })());
  const setDzFirst = (v: string) => { setDzFirstRaw(v); try { localStorage.setItem("dzDoozianFirst", v); } catch { /* private mode */ } };
  const [itemFlip, setItemFlip] = createSignal<Record<string, boolean>>({});
  const [noteOpen, setNoteOpen] = createSignal<Record<number, boolean>>({}); // evolution notes opened with their arrow
  const [openRel, setOpenRel] = createSignal<Record<string, boolean>>({}); // related abilities whose Pokemon are shown below
  const [critOpen, setCritOpen] = createSignal<Record<string, boolean>>({}); // "crit immunity" search: its opened groups
  const [newOpen, setNewOpen] = createSignal(false); // New Pokémon Species section: folded until opened
  const [itemPick, setItemPick] = createSignal("");
  // Mega: only Mega Evolutions, each under its base form (the base forms can be hidden)
  const [megaOnly, setMegaOnly] = createSignal(false);
  const [addOnly, setAddOnly] = createSignal(false); // New Additions: official Pokémon and Megas that weren't in USUM (Dooz's own ones are under New Pokémon)
  const [animOnly, setAnimOnly] = createSignal(false); // designs with animated textures (type "animated" in the search box)
  // New Evo Lines: whole families (dex-order lines) that hold a new Pokemon (Dooz's "new" list)
  const [evoLines, setEvoLinesRaw] = createSignal(false);
  // New Evo Lines: clicking the "leaves only X" line lists those Pokemon instead of the lines
  const [singles, setSingles] = createSignal(false);
  // New Evo Lines: one small card per line; a click opens its full rows, "expand all" opens every one
  const [allOpen, setAllOpen] = createSignal(false);
  const [cardOpen, setCardOpen] = createSignal<Record<string, boolean>>({});
  const setEvoLines = (v: boolean) => { setEvoLinesRaw(v); setSingles(false); };
  // New Evo Lines: each section's lines as lists of Pokemon names (remix-data/new_evo_lines.json)
  const evoSections = createMemo(() => {
    const all = Object.values(pokedex() ?? {});
    const byName = new Map(all.map((p) => [p.name, p]));
    return NEW_EVO_SECTIONS.map((s) => ({
      ...s,
      lines: s.lines.filter((l) => !l.needs || byName.has(l.needs)).map((l) => {
        const also = (l.also ?? []).filter((n) => byName.has(n));
        const line = (names: string[]) => {
          const mons = [...names, ...also];
          // a secret Pokemon in the line: neither the title nor the note may name it
          const hidden = also.length < (l.also?.length ?? 0) || (l.names ?? []).some(isSecret) || (l.mons ?? []).some((n) => !byName.has(n)) || mons.some((n) => (byName.get(n) as any).secret);
          const told = !!l.detail && !mons.some((n) => (byName.get(n) as any).unrevealed);
          return { mons, title: hidden ? "The ??? Family" : l.fullTitle ?? `The ${l.title} Family`, split: !hidden && !!l.split,
            marks: [...mons, ...(l.names ?? [])].flatMap((n): Mark[] => {
              const fresh = NEW_SPECIES.includes(n);
              if (n === "Floette-Eternal" || !fresh && !l.newPreEvo?.includes(n) && !l.newEvo?.includes(n)) return [];
              return [{ name: n.split("-")[0]!, fresh }, ...(n === "Dedenne" ? [{ name: "Pikaclones", fresh }] : [])];
            }), note: hidden ? "Not revealed yet!" : l.note + (told ? ` ${l.detail}` : "") };
        };
        if (l.mons) return line(l.mons.filter((n) => byName.has(n)));
        const fam = (byName.get(l.group!) as any)?.family;
        return line(fam == null ? [] : all.filter((p) => (p as any).family === fam).sort((a, b) => (a as any).dexOrder - (b as any).dexOrder).map((p) => p.name));
      }).filter((l) => l.mons.length),
    }));
  });
  const evoNames = createMemo(() => new Set(evoSections().flatMap((s) => s.lines.flatMap((l) => l.mons))));
  const [hideBase, setHideBase] = createSignal(false);
  const itemInfo = useItemInfo();
  const abilityDescs = useAbilityDescs();
  const abilityMoves = useAbilityMoves();
  const [movesOpen, setMovesOpen] = createSignal<Record<string, boolean>>({}); // ability cards: opened "moves it affects" lists
  const allOtherItems = useOtherItems(), itemLocations = useItemLocations();
  // the items that aren't signature items (public view: without the ones whose new text names a Pokemon)
  const otherItems = createMemo(() => Object.fromEntries(Object.entries(allOtherItems() ?? {}).filter(([, i]) => !PUBLIC_VIEW || (!i.mon && i.g !== "Not sure yet"))));
  const itemLoc = (n: string) => !itemLocations()?.[n] ? "TBD" : itemInfo()?.[n] && itemMasked(n) ? "???" : itemLocations()![n]!;
  // All Items / Buffed Items: a plain list of items, no Pokemon; what's typed searches their names and effects
  const [itemMode, setItemMode] = createSignal<"" | "all" | "buffed" | "abilities">("");
  // abilities that include other abilities' effects, per Pokemon (from the calc: Star Power -> Levitate...)
  const calcData = useCalcData();
  // the filter block can fold away (remembered)
  const [filtersOpen, setFiltersOpenRaw] = createSignal((() => { try { return localStorage.getItem("dzFiltersOpen") !== "0"; } catch { return true; } })());
  const setFiltersOpen = (v: boolean) => { setFiltersOpenRaw(v); try { localStorage.setItem("dzFiltersOpen", v ? "1" : "0"); } catch { /* private mode */ } };
  const activeCount = () =>
    typesFilter().filter(Boolean).length + abilityFilter().filter(Boolean).length + movesFilter().filter((m) => m[0]).length +
    (sigState() ? 1 : 0) + (doozState() ? 1 : 0) + (tcState() ? 1 : 0) + (itemPick() ? 1 : 0) + (megaOnly() ? 1 : 0) + (animOnly() ? 1 : 0) + (addOnly() ? 1 : 0) + (evoLines() ? 1 : 0);
  const clearFilters = () => {
    setTypesFilter(["", ""]); setAbilityFilter(["", "", ""]); setMovesFilter([]);
    setItemMode(""); setSigState(0); setDoozState(0); setTcState(0); setItemPick(""); setMegaOnly(false); setAnimOnly(false); setAddOnly(false); setEvoLines(false);
  };

  // moves: any number, each [move, learns it?]
  const [movesFilter, setMovesFilter] = createSignal<[string, boolean][]>([]);
  // types / abilities keep their fixed slots ("" = empty; the same type twice = pure)
  const packTwo = (l: string[]) => [l[0] ?? "", l[1] ?? ""];
  const packThree = (l: string[]) => [l[0] ?? "", l[1] ?? "", l[2] ?? ""];
  // the category boxes always show their label ("Type (Up to 2)"...): the option list changes after a pick, which
  // would otherwise leave the box on whatever option took the picked one's place
  const boxes = new Set<HTMLSelectElement>();
  const resetBoxes = () => setTimeout(() => boxes.forEach((b) => { if (b.isConnected) b.selectedIndex = 0; else boxes.delete(b); }));

  let parentRef: HTMLDivElement;

  const abilityOptions = createMemo(() => {
    const pd = pokedex();
    if (!pd) return [{ value: "", label: "—" }];

    const abilities = new Set<string>();

    for (const d of Object.values(pd)) {
      const list = d.abilities;
      for (let j = 0; j < list.length; j++) {
        abilities.add(list[j]!);
      }
    }

    const sorted = Array.from(abilities).sort((a, b) => a.localeCompare(b));

    const options = Array.from<Option>({ length: sorted.length + 1 });
    options[0] = { value: "", label: "(Ability)" };

    for (let i = 0; i < sorted.length; i++) {
      const value = sorted[i]!;
      options[i + 1] = { value, label: value };
    }

    return options;
  });

  const moveOptions = createMemo(() => {
    const pd = pokedex();
    const ms = moves();
    if (!pd) return [{ value: "", label: "—" }];

    const aMoves = new Set<string>();

    for (const d of Object.values(pd)) {
      const list = Object.values(d.learntMoves);
      for (let i = 0; i < list.length; i++) aMoves.add(list[i]![0]);
    }

    const sorted = Array.from(aMoves).sort((a, b) => a.localeCompare(b));

    const options = Array.from<Option>({ length: sorted.length + 1 });
    options[0] = { value: "", label: "(Move)" };

    for (let i = 0; i < sorted.length; i++) {
      const value = sorted[i]!;
      options[i + 1] = { value, label: (ms && ms[nameToId(value)]?.name) || value };
    }

    return options;
  });

  // abilities / moves no listed Pokemon has (only unrevealed ones do in the public view, or nothing does yet): searches and
  // autofill know them too, and a note under their card says so
  const soonDescs = useAbilityDescs();
  const soonAbilities = createMemo(() => {
    pokedex();
    const have = new Set(abilityOptions().map((o) => o.value));
    return [...new Set([...hiddenAbilities(), ...Object.keys(soonDescs() ?? {})])].filter((a) => a && !have.has(a)).sort((a, b) => a.localeCompare(b));
  });
  const soonMoves = createMemo(() => {
    pokedex();
    const have = new Set(moveOptions().map((o) => nameToId(o.value)));
    // not the generic Z-Moves (622-657), Struggle, or slots that aren't a move anymore
    return Object.values(moves() ?? {})
      .filter((m) => !(m.num >= 622 && m.num <= 657) && m.num !== 165 && m.desc !== "Doesn't exist." && !have.has(nameToId(m.name)))
      .map((m) => ({ value: nameToId(m.name), label: m.name }));
  });
  const withSoon = (o: Option[], soon: Option[]) => [o[0]!, ...[...o.slice(1), ...soon].sort((a, b) => a.label.localeCompare(b.label))];
  const allAbilityOptions = createMemo(() => withSoon(abilityOptions(), soonAbilities().map((a) => ({ value: a, label: a }))));
  const allMoveOptions = createMemo(() => withSoon(moveOptions(), soonMoves()));

  // What the typed text means, in this order: a type ("fir" -> Fire: lists that type, as if picked in the Type box;
  // "steelix" isn't the start of a type, so it stays a name), then a Pokemon name, then an ability (lists the Pokemon
  // with it + its description card)
  const previewType = createMemo(() => {
    const sf = searchFilter();
    if (sf.length < 2) return "";
    return TYPES.find((t) => t.value && nameToId(t.value).startsWith(sf))?.value ?? "";
  });
  // "crit immunity", "crit immune", "no crits", "anti crit", "crit proof"...: lists every way to avoid crits
  const critKeyword = createMemo(() => {
    const sf = searchFilter();
    return /^(crits?|critical(hits?)?)$|^crit\w*(immun|proof|block|protect|shield|safe|guard)|^(no|anti|immun\w*|block|prevent)\w*crit/.test(sf);
  });
  const previewAbility = createMemo(() => {
    const sf = searchFilter();
    const pd = pokedex();
    if (sf.length < 2 || !pd || previewType() || critKeyword()) return "";
    if (Object.values(pd).some((p) => nameToId(p.name).includes(sf) || ((p as any).oldNames ?? []).some((o: string) => nameToId(o).includes(sf)))) return "";
    const ids = [...abilityOptions().filter((o) => o.value).map((o) => o.value), ...soonAbilities()].map((v) => [v, nameToId(v)] as [string, string]);
    for (const [old, now] of Object.entries(ABILITY_OLD_NAMES)) if (ids.some(([v]) => v === now)) ids.push([now, nameToId(old)]);
    return (ids.find(([, i]) => i === sf) ?? ids.find(([, i]) => i.startsWith(sf)) ?? ids.find(([, i]) => i.includes(sf)))?.[0] ?? "";
  });
  // then a move (when no type / Pokemon / ability matches): lists the Pokemon that learn it, with the move's card on top
  const previewMove = createMemo(() => {
    const sf = searchFilter();
    const pd = pokedex();
    if (sf.length < 2 || !pd || previewType() || previewAbility() || critKeyword()) return "";
    if (Object.values(pd).some((p) => nameToId(p.name).includes(sf) || ((p as any).oldNames ?? []).some((o: string) => nameToId(o).includes(sf)))) return "";
    if (abilityOptions().some((o) => o.value && nameToId(o.value).includes(sf)) || soonAbilities().some((a) => nameToId(a).includes(sf))) return "";
    const ids = [...moveOptions(), ...soonMoves()].filter((o) => o.value).map((o) => [o.value, nameToId(o.label)] as const);
    return (ids.find(([, i]) => i === sf) ?? ids.find(([, i]) => i.startsWith(sf)) ?? ids.find(([, i]) => i.includes(sf)))?.[0] ?? "";
  });
  // then an item: the start of its name (or any part of it, once nothing else matches)
  const previewItem = createMemo(() => {
    const sf = searchFilter();
    if (itemMode() || sf.length < 3 || previewType() || previewAbility() || previewMove() || critKeyword()) return false;
    if (Object.values(pokedex() ?? {}).some((p) => nameToId(p.name).includes(sf) || ((p as any).oldNames ?? []).some((o: string) => nameToId(o).includes(sf)))) return false;
    return [...Object.keys(itemInfo() ?? {}), ...Object.keys(otherItems())].some((n) => nameToId(n).includes(sf));
  });
  // the Ability list: Dooz's groups, the Abilities most families have first, the signature ones at the end of each group
  const abilityGroups = useAbilityGroups();
  const abilityRows = (): PokemonRowItem[] => {
    const groups = abilityGroups() ?? {}, descs = abilityDescs() ?? {}, text = searchText().trim().toLowerCase();
    const fams: Record<string, Set<unknown>> = {}, mons: Record<string, string[]> = {};
    for (const p of Object.values(pokedex() ?? {})) for (const a of new Set(p.abilities)) {
      if (!a) continue;
      (fams[a] ??= new Set()).add(p.family); (mons[a] ??= []).push(p.name);
    }
    const n = (a: string) => fams[a]?.size ?? 0;
    const names = Object.keys(groups).filter((a) => !text || nameToId(a).includes(nameToId(text) || text) || `${descs[a] ?? ""} ${groups[a]!.was ?? ""}`.toLowerCase().includes(text));
    const row = (a: string): PokemonRowItem => {
      const { was, before } = groups[a]!, k = mons[a]?.length ?? 0;
      return { type: "abhead", name: a, desc: descs[a] ?? "", note: was ? `Was called ${was}` : before ? `Before: ${before}` : "",
        count: n(a) > 1 ? `${n(a)} families` : k > 1 || mons[a]?.[0]?.startsWith("???") ? "1 family" : mons[a]?.[0] ?? "" };
    };
    if (itemSort() === "az") return names.sort((a, b) => a.localeCompare(b)).map(row);
    return ([["New", ""], ["Buffed", "Same idea, but stronger"], ["Reworked", "An old name that does something else now"],
      ["New name, same effect", "They only got a new name"], ["Unchanged", "Just like in the original games"]] as const).flatMap(([g, sub]) => {
      const l = names.filter((a) => groups[a]!.g === g).sort((a, b) => n(b) - n(a) || a.localeCompare(b)).map(row);
      return l.length ? [{ type: "header", label: g === "New name, same effect" ? g : `${g} Abilities`, sub } as PokemonRowItem, ...l] : [];
    });
  };
  const itemList = () => !!itemMode() || previewItem() || (!!itemPick() && !!otherItems()[itemPick()]);
  const itemRows = createMemo<PokemonRowItem[]>(() => {
    if (!itemList()) return [];
    if (itemMode() === "abilities") return abilityRows();
    const info = itemInfo() ?? {}, other = otherItems(), sf = searchFilter(), mode = itemMode();
    const text = searchText().trim().toLowerCase();
    // typing a kind of item (berry, orbs, z crystal...): only the items of that kind, not every text that mentions it
    const kindText = text.replace(/[^a-z0-9 ]+/g, " ").trim().replace(/ies$/, "y").replace(/s$/, "");
    const kindOnly = !!mode && /^(berry|gem|(poke )?ball|orb|choice|herb|memory|drive|seed|nectar|fossil|scale|mega|mega stone|z|z crystal|crystal)$/.test(kindText);
    const isKind = (n: string, g = "") =>
      /^mega/.test(kindText) ? /^Mega (Shard|Prism|Ring)$/.test(n)
      : /ball$/.test(kindText) ? / Ball$/.test(n)
      : /^z/.test(kindText) ? g === "Z-Crystals"
      : (" " + n.toLowerCase() + " ").includes(" " + kindText + " ") || (kindText === "crystal" && g === "Z-Crystals");
    const fits = (n: string, desc: string) => {
      if (kindOnly) return isKind(n, other[n]?.g);
      if (!mode) return previewItem() ? nameToId(n).includes(sf) : n === itemPick();
      return !text || nameToId(n).includes(sf || text) || desc.toLowerCase().includes(text);
    };
    const row = (n: string, icon: any, desc: string, pick: boolean): PokemonRowItem => ({ type: "itemhead", name: n, icon: itemIconUrl(icon), desc, open: false, n: 0, loc: itemLoc(n), pick });
    const semi = (g: number) => Object.keys(info).filter((n) => (info[n]!.group === 1) === (g === 1) && fits(n, info[n]!.desc)).sort((a, b) => (info[a]!.order ?? 1e3) - (info[b]!.order ?? 1e3));
    // Z-Crystals stay out of the full list until they are searched for
    const rest = Object.keys(other).filter((n) => (mode !== "buffed" || other[n]!.buffed) && (text || !mode || other[n]!.g !== "Z-Crystals") && fits(n, other[n]!.desc));
    const sigRow = (n: string) => row(n, info[n]!.icon, info[n]!.desc, true), restRow = (n: string) => row(n, other[n]!.icon, other[n]!.desc, false);
    if (itemSort() === "az" || !mode) return [...semi(1), ...semi(2)].map((n) => [n, sigRow(n)] as const).concat(rest.map((n) => [n, restRow(n)] as const)).sort((a, b) => a[0].localeCompare(b[0])).map((x) => x[1]);
    const out: PokemonRowItem[] = [];
    const part = (label: string, sub: string, rows: PokemonRowItem[]) => { if (rows.length) out.push({ type: "header", label, sub }, ...rows); };
    const others = (g: string, label: string, sub: string) => part(label, sub, rest.filter((n) => other[n]!.g === g).map(restRow));
    others("Battle items", "Battle items", "Work for any Pokémon");
    others("Battle Berries", "Battle Berries", "Eaten once, at the right moment");
    part("Semi-signature items", "Work for any holder; certain Pokémon unlock more effects", semi(1).map(sigRow));
    part("Signature items", "Only do something for their own Pokémon", semi(2).map(sigRow));
    others("Forms and types", "Items for forms and types", "Change what a Pokémon turns into");
    others("Useful items", "Useful items", "Healing, leveling, natures, moves and more");
    others("Poké Balls", "Poké Balls", "In Remix, every Ball always catches");
    others("Z-Crystals", "Z-Crystals", "One for each type, and a few for certain Pokémon");
    others("Not sure yet", "Not sure yet", "Only on this PC: sort them at localhost:8765/item-list");
    return out;
  });
  // the moves whose cards show above the list: the picked "learns it" moves + the typed one
  const cardMoves = () => {
    const l = movesFilter().filter((m) => m[0] && m[1]).map((m) => m[0]);
    const pm = previewMove();
    return pm && !l.includes(pm) ? [...l, pm] : l;
  };
  // the X in a card's corner: takes out that one filter (picked, typed or both), also while the filter boxes are hidden
  const dropAbility = (a: string) => {
    if (critKeyword() || previewAbility() === a) setSearchText("");
    setAbilityFilter((l) => packThree(l.filter((x) => x && x !== a)));
  };
  const dropMove = (id: string) => {
    if (previewMove() === id) setSearchText("");
    setMovesFilter((l) => l.filter((m) => m[0] !== id));
  };
  // right-click a move card: who learns it and when (same panel as the Moves tab)
  const [openMove, setOpenMove] = createSignal("");
  const [pinnedMoves, setPinnedMoves] = usePinnedMoves();
  const togglePin = (name: string) => setPinnedMoves((s) => { const n = new Set(s); if (n.has(name)) n.delete(name); else n.add(name); return n; });
  const jumpToMoveDex = (name: string) => {
    let top: any = window;
    try { top = window.top ?? window; void top.location.href; } catch { top = window; }
    if (typeof top.remixMoveGuideJump === "function") { top.remixMoveGuideJump(name); return; }
    top.location.href = new URL("moveguide.html#move=" + encodeURIComponent(name), top.location.href).href;
  };
  // the abilities whose cards show above the list: the picked ones + the typed one
  const cardAbilities = () => {
    const l = abilityFilter().filter(Boolean);
    if (critKeyword()) return [...new Set([...l, "Oblivious", "Battle Armor", "Good Fortune"])].slice(0, 3);
    const pa = previewAbility();
    return pa && !l.includes(pa) ? [...l, pa] : l;
  };
  // one ability searched: its clones, its variant, the abilities that include its effects, and the ones it includes
  // (includes come from the calc's own rules: calcData grants). auto = their Pokemon are listed without a click
  const relatedAbilities = createMemo(() => {
    const picked = cardAbilities();
    const out: { name: string; tag: "Same effect" | "Variant" | "Counterpart" | "Has its effects" | "Sets it when hit" | "Includes"; auto: boolean }[] = [];
    if (picked.length !== 1) return out;
    const a = picked[0]!;
    const includes: Record<string, Set<string>> = {};
    for (const [id, mon] of Object.entries(calcData()?.grants ?? {}) as [string, Record<string, string[]>][])
      if (!PUBLIC_VIEW || (pokedex()?.[id] && !isUnrevealed(pokedex()![id])))
      for (const [ab, list] of Object.entries(mon)) for (const g of list) (includes[ab] ??= new Set()).add(g);
    const add = (name: string, tag: (typeof out)[number]["tag"], auto = false) => {
      if (name !== a && !out.some((r) => r.name === name)) out.push({ name, tag, auto });
    };
    for (const g of ABILITY_CLONES) if (g.includes(a)) g.forEach((n) => add(n, "Same effect", true));
    if (CRIT_TWIN[a]) add(CRIT_TWIN[a]!, "Same effect", true);
    if (ABILITY_VARIANT[a]) add(ABILITY_VARIANT[a]!, "Variant");
    for (const [ab, set] of Object.entries(includes)) if (sameAbility(a).some((x) => set.has(x))) add(ab, "Has its effects", true);
    for (const n of Object.keys(ITEM_SUMMONS[a]?.abilities ?? {})) add(n, "Sets it when hit", true);
    for (const n of includes[a] ?? []) add(n, "Includes");
    // (left out while no Pokemon has it)
    const twin = ABILITY_COUNTERPART[a];
    if (twin && abilityOptions().some((o) => o.value === twin)) add(twin, "Counterpart", true);
    return out;
  });

  // how many Pokemon are listed, and how many separate evolution lines they come from (= the dex order board's families)
  const countRows = (rows: PokemonRowItem[]) => {
    // folded forms (Minior / Furfrou) still count
    const shown = [...new Set(rows.flatMap((r) =>
      r.type === "item" ? ((r as any).extra ? [] : [(r as any).data as PokemonData]) : r.type === "forms" && !r.open ? r.mons
        : r.type === "evocard" ? r.mons : r.type === "header" && r.fold && !r.fold.open ? r.fold.mons : []))];
    // species = by name: a species' forms, Megas and alt forms count once (Rotom, Silvally, Meowth Lucky/Dune...)
    const species = new Set(shown.map(speciesKey)).size;
    return { mons: shown.length, species, lines: new Set(shown.map((p) => (p as any).family ?? p.name)).size };
  };
  const countText = (c: { mons: number; species: number; lines: number }) =>
    `${c.mons === c.species ? `${c.mons} Pokémon` : `${c.mons} ${c.mons === 1 ? "entry" : "entries"} · ${c.species} species`} · ${c.lines} evolution line${c.lines === 1 ? "" : "s"}`;
  // an ability search counts each section on its own: the top only has the Pokemon with the ability itself, and every
  // section below (items, counterparts, clones...) says its own count under its label
  const countsBySection = () => !!cardAbilities().length && !critKeyword() && doozState() !== 1 && !itemView();

  const groupedAndSorted = createMemo<PokemonRowItem[]>(() => {
    const data = pokedex();
    if (!data) return [];
    if (itemList()) return itemRows();

    const di = datasetId();
    const datasetData = DATASET_IDS.find((i) => i.value === di);

    const pa = previewAbility();
    const pt = previewType();
    const pm = previewMove();
    const sf = pa || pt || pm || critKeyword() ? "" : nameToId(searchFilter()); // a typed type / ability / move filters by it, not by name
    const tf0 = typesFilter();
    // the typed type goes in a free Type slot (both full: it's ignored)
    const tf = pt && !tf0.includes(pt) && tf0.includes("") ? (() => { const x = [...tf0]; x[x.indexOf("")] = pt; return x; })() : tf0;
    // a typed type still lists the Pokemon whose own name starts with the text first ("ste" -> Steelix, Steenee, then
    // every Steel type);
    // form names don't count ("fire" doesn't bring Silvally-Fire)
    const typedId = nameToId(searchFilter());
    const typeNameHit = (p: PokemonData) => !!pt && nameToId((p as any).baseSpecies || p.name.split("-")[0]).startsWith(typedId);
    const af = cardAbilities();
    const mf = pm && !movesFilter().some((m) => m[0] === pm) ? [...movesFilter(), [pm, true] as [string, boolean]] : movesFilter();

    const standardMons: any[] = [];
    const signatureItemMons: any[] = [];
    // searching abilities: Pokemon with every one first, then (2+ abilities) the ones with only some of them, then
    // the ones whose own ability includes the effects (Star Power -> Levitate), then signature items
    const someMons: any[] = [];
    const someItemMons: any[] = []; // only some of the abilities, at least one of them from a signature item
    const grantedMons: any[] = [];
    const grants = calcData()?.grants ?? {};
    // Battle Armor and Oblivious do the same thing (crit immunity): searching one also lists the other's Pokemon
    const critClone = af.length === 1 ? CRIT_TWIN[af[0]!] ?? "" : "";
    const rel = relatedAbilities().filter((r) => r.tag !== "Has its effects" && r.tag !== "Sets it when hit" && r.name !== critClone); // those are in grantedMons / setterMons
    const relMons: Record<string, any[]> = {};
    // typing "crit immunity" (or similar): every way to avoid crits, grouped
    const critKw = critKeyword();
    const kw = { obl: [] as any[], oblItems: [] as any[], ba: [] as any[], baItems: [] as any[], gf: [] as any[], gfItems: [] as any[] };
    const critExplicitMons: any[] = [];
    const critAllusionMons: any[] = [];
    const critCloneMons: any[] = [];

    const summons = af.length === 1 ? ITEM_SUMMONS[af[0]!] : undefined;
    const summonMons: Record<string, any[]> = {};
    const setterMons: any[] = []; // their own ability sets the same weather / terrain when they are hit

    const ip = itemPick();

    const or = order();

    // also match the game's original name (Dugtrio -> Drugtrio + Drumtrio, Audino -> Kangakid + Vitabeat)
    const searchHit = (p: PokemonData) =>
      nameToId(p.name).includes(sf) || ((p as any).oldNames ?? []).some((o: string) => nameToId(o).includes(sf));
    // a search shows each match's whole family / group too (the matches first, see below)
    const hitFamilies = new Set<number>();
    if (sf) for (const p of Object.values(data)) if (searchHit(p) && (p as any).family != null) hitFamilies.add((p as any).family);

    for (const p of Object.values(data)) {
      const id = nameToId(p.name);
      // an ability / move search can only answer for the revealed Pokemon ("doesn't learn it" too)
      if (isUnrevealed(p) && (critKw || af.length || mf.some((m) => m[0]))) continue;
      if (sf && !searchHit(p) && !hitFamilies.has((p as any).family)) continue;

      let typesMatch = true;
      const tfp = typeNameHit(p) ? tf0 : tf; // a name hit only needs the Type box's own picks
      for (let i = 0; i < tfp.length; i++) {
        const t = tfp[i]!;
        if (t && (!p.types.includes(t) || (new Set(tfp).size === 1 && p.types.length !== 1))) {
          typesMatch = false;
          break;
        }
      }
      if (!typesMatch) continue;

      let movesMatch = true;
      for (let i = 0; i < mf.length; i++) {
        const [moveName, shouldInclude] = mf[i]!;
        if (!moveName) continue;
        const hasMove = p.learntMoves.find((i) => i[0] === moveName);
        if (shouldInclude ? !hasMove : hasMove) {
          movesMatch = false;
          break;
        }
      }
      if (!movesMatch) continue;

      if (isUnrevealed(p) && sigState() === -1) continue; // "no signature item" isn't known for it yet
      const sig = datasetData?.signatureItems[id];
      if (sigState() === 1 && !sig) continue;
      if (sigState() === -1 && sig) continue;
      if (ip && !(sig ?? "").split(" / ").includes(ip)) continue;
      if (doozState() === 1 && !(p as any).doozian) continue;
      if (doozState() === -1 && (p as any).doozian) continue;
      if (doozState() === 2 && ((p as any).doozian || (p as any).redesigned)) continue;
      if (tcState() !== 0 && !!(p as any).typeChanged !== (tcState() === 1)) continue;
      // a Mega has to hold its Mega Stone, so it never shows with a signature item
      // (except items that ARE its Mega Stone: Treasure Chest on Persian)
      if ((sigState() === 1 || ip) && /-Mega(-[XY])?$/.test(p.name) &&
          !(MEGA_STONE_ITEMS[p.name] && (!ip || MEGA_STONE_ITEMS[p.name] === ip))) continue;
      if (addOnly() && !NEW_ADDITIONS.has(p.name)) continue;
      if (animOnly() && !ANIMATED_TEXTURES.has(p.name)) continue;
      if (megaOnly() && !/-Mega(-[XY])?$/.test(p.name)) continue;
      if (evoLines() && !(singles() ? STILL_SINGLE.includes(singleOf(p)) : evoNames().has(p.name))) continue;

      if (critKw) {
        // a Pokemon goes in every group it belongs to
        const ci: { name: string; kind: string }[] = (p as any).critItems ?? [];
        if (p.abilities.includes("Oblivious")) kw.obl.push(p);
        if (ci.some((c) => c.kind === "Oblivious")) kw.oblItems.push(p);
        if (p.abilities.includes("Battle Armor") || p.abilities.includes("Shell Armor")) kw.ba.push(p);
        if (ci.some((c) => c.kind === "Battle Armor" || c.kind === "crit")) kw.baItems.push(p);
        if (p.abilities.includes("Good Fortune")) kw.gf.push(p);
        if (ci.some((c) => c.kind === "fortune")) kw.gfItems.push(p);
        continue;
      }
      if (af.length > 0) {
        const ownsPicked = p.abilities.includes(af[0]!);
        if (summons && !ownsPicked)
          for (const [it, s] of Object.entries(summons.items)) if (s.holders.includes(p.name)) (summonMons[it] ??= []).push(p);
        if (summons && !ownsPicked && Object.entries(summons.abilities ?? {}).some(([ab, l]) => l.includes(p.name) && p.abilities.includes(ab))) setterMons.push(p);
        let inClones = false;
        for (const r of rel) {
          if (!p.abilities.includes(r.name) || (r.tag === "Same effect" && (ownsPicked || inClones))) continue;
          (relMons[r.name] ??= []).push(p);
          if (r.tag === "Same effect") inClones = true;
        }
        if (inClones) continue; // listed in the clone's own section
        const sigAbilities = Object.values(ITEM_ABILITIES[id] ?? {}).flat(); // only what its items give this Pokemon
        const granted = Object.values(grants[id] ?? {}).flat();
        const own = af.filter((a) => p.abilities.includes(a));
        const viaGrant = af.filter((a) => !own.includes(a) && sameAbility(a).some((x) => granted.includes(x)));
        const viaItem = af.filter((a) => !own.includes(a) && !viaGrant.includes(a) && sameAbility(a).some((x) => sigAbilities.includes(x)));
        const covered = own.length + viaGrant.length + viaItem.length;

        if (own.length === af.length) standardMons.push(p);
        else if (critClone) {
          // Battle Armor / Oblivious (same effect): items that name it, items that just say crit immunity, then the twin
          const ci: { name: string; kind: string }[] = ((p as any).critItems ?? []).filter((c: any) => c.kind !== "fortune");
          if (covered === af.length) grantedMons.push(p);
          else if (ci.some((c) => c.kind === "Oblivious" || c.kind === "Battle Armor")) critExplicitMons.push(p);
          else if (ci.length) critAllusionMons.push(p);
          else if (p.abilities.includes(critClone)) critCloneMons.push(p);
          else continue;
        } else if (covered === af.length && viaItem.length) signatureItemMons.push(p);
        else if (covered === af.length) grantedMons.push(p);
        else if (af.length > 1 && covered > 0) (viaItem.length ? someItemMons : someMons).push(p);
        else continue;      } else {
        standardMons.push(p);
      }
    }

    const sortFn = (a: any, b: any) => {
      let i = 0;
      // sorting by a stat: the unrevealed Pokemon always go last, whichever way it's sorted
      if (or !== "a-z" && or !== "num" && isUnrevealed(a) !== isUnrevealed(b)) return isUnrevealed(a) ? 1 : -1;
      switch (or) {
        case "a-z":
          i = a.name.localeCompare(b.name);
          break;
        case "num":
          // Remix dex order (from the dex order board), not the game's numbers
          i = (a.dexOrder ?? 10000 + a.num) - (b.dexOrder ?? 10000 + b.num);
          break;
        case "hp":
          i = b.baseStats[0] - a.baseStats[0];
          break;
        case "atk":
          i = b.baseStats[1] - a.baseStats[1];
          break;
        case "def":
          i = b.baseStats[2] - a.baseStats[2];
          break;
        case "spa":
          i = b.baseStats[3] - a.baseStats[3];
          break;
        case "spd":
          i = b.baseStats[4] - a.baseStats[4];
          break;
        case "spe":
          i = b.baseStats[5] - a.baseStats[5];
          break;
        case "bst":
          i =
            b.baseStats.reduce((acc: number, cum: number) => acc + cum, 0) -
            a.baseStats.reduce((acc: number, cum: number) => acc + cum, 0);
          break;
      }
      return i * (reversed() ? -1 : 1);
    };

    standardMons.sort(sortFn);
    if (pt) { // the name hits first, then the rest of the type (stable)
      const hits = standardMons.filter(typeNameHit);
      if (hits.length) standardMons.splice(0, standardMons.length, ...hits, ...standardMons.filter((p) => !typeNameHit(p)));
    }
    // searching: each family together, the Pokemon that match the search first, then the rest of their family
    if (sf) {
      const groups = new Map<any, { hits: any[]; rest: any[] }>();
      for (const p of standardMons) {
        const key = p.family ?? "name:" + p.name;
        if (!groups.has(key)) groups.set(key, { hits: [], rest: [] });
        groups.get(key)![searchHit(p) ? "hits" : "rest"].push(p);
      }
      const order = [...groups.values()].filter((g) => g.hits.length); // families in the order of their first match
      order.sort((a, b) => standardMons.indexOf(a.hits[0]) - standardMons.indexOf(b.hits[0]));
      standardMons.splice(0, standardMons.length, ...order.flatMap((g) => [...g.hits, ...g.rest]));
    }
    signatureItemMons.sort(sortFn);
    someMons.sort(sortFn);
    someItemMons.sort(sortFn);
    grantedMons.sort(sortFn);

    const result: PokemonRowItem[] = standardMons.map((p, i) => ({
      type: "item",
      data: p,
      famStart: or === "num" && i > 0 && p.family !== standardMons[i - 1].family,
    }));

    const summonVerb = summons?.what.includes("Terrain") ? "summon" : "set";
    const section = (list: any[], label: string, sub?: string) => {
      if (!list.length) return;
      result.push({ type: "header", label, sub });
      list.forEach((p, i) => result.push({ type: "item", data: p, famStart: or === "num" && i > 0 && p.family !== list[i - 1].family }));
    };
    // signature items: each item's row (icon + in-game description) above the Pokemon it gives the ability to
    const byItemSection = (list: any[], label?: string, forAnyone: string[] = []) => {
      if (!list.length && !forAnyone.length) return;
      if (label) result.push({ type: "header", label });
      const info = itemInfo() ?? {};
      const byItem = new Map<string, any[]>();
      for (const p of list) {
        const items = (datasetData?.signatureItems[nameToId(p.name)] ?? "").split(" / ").filter(Boolean);
        const missing = af.filter((a) => !p.abilities.includes(a)).flatMap(sameAbility);
        const it = items.find((i) => (ITEM_ABILITIES[nameToId(p.name)]?.[i] ?? []).some((a) => missing.includes(a))) ?? items[0] ?? "";
        if (!byItem.has(it)) byItem.set(it, []);
        byItem.get(it)!.push(p);
      }
      for (const it of forAnyone) if (!byItem.has(it)) byItem.set(it, []);
      for (const [it, mons] of byItem) {
        if (it) result.push({ type: "itemhead", name: it, icon: itemIconUrl(info[it]?.icon), desc: info[it]?.desc ?? "", open: true, n: mons.length, how: forAnyone.includes(it) ? "Works on any Pokémon that holds it" : undefined } as any);
        mons.forEach((p) => result.push({ type: "item", data: p }));
      }
    };
    // only some of the abilities: the ones that have them themselves, then the ones that get some from their item
    // (under that item's row, in the same group)
    if (!someMons.length && someItemMons.length) result.push({ type: "header", label: `Has some of these abilities (${af.join(" / ")})` });
    section(someMons, `Has some of these abilities (${af.join(" / ")})`);
    byItemSection(someItemMons);
    section(grantedMons, `Abilities that include the effects of ${af.join(" / ")}`);
    if (summons) section(setterMons.sort(sortFn), `Abilities that ${summonVerb} ${summons.what} when hit`);
    // items that summon the same weather / terrain (Grassy Surge -> Grassy Seed), with how they do it
    if (summons && Object.keys(summonMons).length) {
      const info = itemInfo() ?? {};
      result.push({ type: "header", label: `Signature items that ${summonVerb} ${summons.what}` });
      for (const [it, s] of Object.entries(summons.items)) {
        const mons = summonMons[it];
        if (!mons) continue;
        mons.sort(sortFn);
        result.push({ type: "itemhead", name: it, icon: itemIconUrl(info[it]?.icon), desc: s.desc ?? (info[it]?.desc ?? "").replace(` ${s.how}.`, ""), open: true, n: mons.length, total: PUBLIC_VIEW ? s.holders.length : 0, how: s.how } as any);
        mons.forEach((p) => result.push({ type: "item", data: p }));
      }
    }
    byItemSection(signatureItemMons, `Gains the effects of ${af.length === 1 ? [af[0]!, ...itemNamesFor(af[0]!)].join(" or ") : af.join(" / ")} via a signature item`,
      af.length === 1 ? sameAbility(af[0]!).flatMap((a) => ANY_HOLDER_ITEMS[a] ?? []).filter((it) => !itemMasked(it)) : []);
    {
      // each crit item's row above its holders (a Pokemon with 2 such items goes under the first)
      const critItemSection = (list: any[], label: string, kinds: string[]) => {
        if (!list.length) return;
        result.push({ type: "header", label });
        const info = itemInfo() ?? {};
        const byItem = new Map<string, any[]>();
        for (const p of list) {
          const ci: { name: string; kind: string }[] = p.critItems ?? [];
          const it = (ci.find((c) => kinds.includes(c.kind)) ?? ci[0])?.name ?? "";
          if (!byItem.has(it)) byItem.set(it, []);
          byItem.get(it)!.push(p);
        }
        for (const [it, mons] of byItem) {
          if (it) result.push({ type: "itemhead", name: it, icon: itemIconUrl(info[it]?.icon), desc: info[it]?.desc ?? "", open: true, n: mons.length });
          mons.forEach((p) => result.push({ type: "item", data: p }));
        }
      };
      if (critClone) {
        critExplicitMons.sort(sortFn); critAllusionMons.sort(sortFn); critCloneMons.sort(sortFn);
        // one section: the items that name the ability first, then the ones that just say crit immunity
        critItemSection([...critExplicitMons, ...critAllusionMons], "Signature items that grant crit immunity", ["Oblivious", "Battle Armor", "crit"]);
        section(critCloneMons, `${critClone} (same effect as ${af[0]})`);
      }
      if (critKw) {
        for (const l of Object.values(kw)) l.sort(sortFn);
        // each group folds to a grid of its minisprites (click: its Pokemon in full; item groups under each item's row)
        const group = (key: string, list: any[], label: string, sub: string, kinds?: string[]) => {
          if (!list.length) return;
          const open = !!critOpen()[key];
          // (the grid shows Minior once, as its Meteor form, not every core)
          const meteor = Object.values(data).find((p) => p.name === "Minior");
          const grid = list.flatMap((p, i) => !p.name.startsWith("Minior") ? [p]
            : list.findIndex((q) => q.name.startsWith("Minior")) === i ? [meteor ?? p] : []);
          result.push({ type: "header", label, sub, fold: { open, mons: grid, key } });
          if (!open) return;
          if (!kinds) { list.forEach((p, i) => result.push({ type: "item", data: p, famStart: or === "num" && i > 0 && p.family !== list[i - 1].family })); return; }
          const info = itemInfo() ?? {};
          const byItem = new Map<string, any[]>();
          for (const p of list) {
            const it = ((p.critItems ?? []) as { name: string; kind: string }[]).find((c) => kinds.includes(c.kind))?.name ?? "";
            if (!byItem.has(it)) byItem.set(it, []);
            byItem.get(it)!.push(p);
          }
          for (const [it, mons] of byItem) {
            if (it) result.push({ type: "itemhead", name: it, icon: itemIconUrl(info[it]?.icon), desc: info[it]?.desc ?? "", open: true, n: mons.length });
            mons.forEach((p) => result.push({ type: "item", data: p }));
          }
        };
        group("obl", kw.obl, "Oblivious via ability", "Immune to critical hits");
        group("ba", kw.ba, "Battle Armor via ability", "Immune to critical hits");
        group("critItems", [...kw.oblItems, ...kw.baItems.filter((p) => !kw.oblItems.includes(p))], "Crit immunity via item",
          "Oblivious, Battle Armor or crit immunity from their item", ["Oblivious", "Battle Armor", "crit"]);
        group("gf", kw.gf, "Good Fortune via ability", "Shields its whole side from critical hits");
        group("gfItems", kw.gfItems, "Good Fortune via item", "Items that grant Good Fortune / Lucky Chant", ["fortune"]);
      }
    }

    // related abilities: clones are always listed, variants / included ones once their card is clicked
    for (const r of rel) {
      const list = relMons[r.name];
      if (!list?.length || (!r.auto && !openRel()[r.name])) continue;
      list.sort(sortFn);
      section(list, `${r.name} (${r.tag === "Same effect" ? "same effect as" : r.tag === "Variant" ? "a variant of" : r.tag === "Counterpart" ? "counterpart of" : "part of"} ${af[0]})`);
    }
    let rows = result;

    // Doozian forms: the main list (in its sort), then "New Pokemon" (Dooz's order; the Pupulse line, Miltick and Wackitt
    // show again there; Kangakid only there), then "Renamed" (also in the main list). Family lines are worked out again
    // after the moves (Scnypper leaving the main list used to take Mega Scizor's line with it).
    if (doozState() === 1) {
      const byName = new Map<string, PokemonData>();
      rows.forEach((r) => { if (r.type === "item") byName.set(r.data.name, r.data); });
      const alsoMain = new Set(DOOZIAN_ORDER.alsoMain ?? []);
      const onlyNew = new Set([...(DOOZIAN_ORDER.mainExclude ?? []), ...Object.values(data).filter((p) => (p as any).doozianNew && !alsoMain.has(p.name)).map((p) => p.name)]);
      const lines = (list: PokemonData[], dividers: boolean): PokemonRowItem[] =>
        list.map((p, i) => ({ type: "item", data: p, famStart: dividers && i > 0 && (p as any).family !== (list[i - 1] as any).family }));
      const main = rows.filter((r) => r.type === "item" && !onlyNew.has(r.data.name)).map((r) => (r as any).data as PokemonData);
      const pick = (names?: string[]) => (names ?? []).map((n) => byName.get(n)).filter(Boolean) as PokemonData[];
      const news = pick(DOOZIAN_ORDER.newOrder), renamed = pick(DOOZIAN_ORDER.renamed);
      // the folded grid: the new species themselves (not Lucky Meowth beside Mewlong, not the renamed ones)
      const notInGrid = new Set(DOOZIAN_ORDER.notInGrid ?? []);
      const grid = news.filter((p) => !notInGrid.has(p.name));
      // New Species (open): the new species, then the renamed Pokemon under their own label (all also in Doozian Forms)
      const sections: Record<string, PokemonRowItem[]> = {
        main: main.length ? [{ type: "header", label: "Doozian Forms" } as PokemonRowItem, ...lines(main, or === "num")] : [],
        new: news.length || renamed.length ? [{ type: "header", label: "New Species", sub: "Doozian pre-evolutions & evolutions", fold: { open: newOpen(), mons: grid } } as PokemonRowItem,
          ...(newOpen() ? [...lines(news, true), ...(renamed.length ? [{ type: "header", label: "Renamed" } as PokemonRowItem, ...lines(renamed, true)] : [])] : [])] : [],
      };
      // the chosen section first, the other after it
      const first = dzFirst();
      rows = [first, ...["new", "main"].filter((k) => k !== first)].flatMap((k) => sections[k] ?? []);
    }

    // New Evo Lines: Dooz's sections and order (another sort than # lists them all in that sort instead)
    if (evoLines() && singles()) {
      if (or === "num") {
        const mons = rows.filter((r) => r.type === "item").map((r) => (r as any).data as PokemonData)
          .sort((a, b) => STILL_SINGLE.indexOf(singleOf(a)) - STILL_SINGLE.indexOf(singleOf(b)) || (a as any).dexOrder - (b as any).dexOrder);
        rows = mons.map((p, i) => ({ type: "item", data: p, famStart: i > 0 && singleOf(p) !== singleOf(mons[i - 1]!) }));
      }
    } else if (evoLines() && or === "num" && rows.every((r) => r.type === "item")) {
      const byName = new Map(rows.map((r) => [(r as any).data.name as string, (r as any).data as PokemonData]));
      rows = evoSections().flatMap((s, si) => {
        const lines = s.lines.map((l) => ({ ...l, mons: l.mons.map((n) => byName.get(n)).filter(Boolean) as PokemonData[], names: l.mons })).filter((l) => l.mons.length);
        if (!lines.length) return [];
        const count = `${lines.length} famil${lines.length === 1 ? "y" : "ies"}`;
        return [{ type: "header", label: s.label, sub: s.sub ?? count, expand: si === 0 } as PokemonRowItem,
          ...lines.flatMap((l, k) => {
            const items = l.mons.map((p) => ({ type: "item", data: p, famStart: false }) as PokemonRowItem);
            const key = `${s.label}|${l.names[0]}`, open = cardOpen()[key] ?? allOpen();
            const card = { type: "evocard", key, title: l.title, split: l.split, note: l.note, marks: l.marks, mons: l.mons, open, famStart: k > 0,
              family: l.names.map((n) => data[nameToId(n)] ?? byName.get(n)).filter(Boolean) } as PokemonRowItem;
            return open ? [card, ...items] : [card];
          })];
      });
    }

    // Mega: each Mega under its base form (once per base: Charizard over both Megas), unless base forms are hidden
    if (megaOnly() && !hideBase()) {
      const seen = new Set<string>(), out: PokemonRowItem[] = [];
      for (const r of rows) {
        if (r.type === "item") {
          const base = data[nameToId((r.data as any).baseSpecies || r.data.name.replace(/-Mega(-[XY])?$/, ""))];
          if (base && !seen.has(base.name)) {
            seen.add(base.name);
            out.push({ type: "item", data: base, famStart: out.length > 0 });
          }
          out.push({ ...r, famStart: false });
        } else out.push(r);
      }
      rows = out;
    }

    // Signature Item / a picked item: the Pokemon grouped by item, each group under a row with the item's icon and
    // in-game description. Semi-signature items (type boosters, weather rocks, seeds...) first, the rest by dex order.
    if (sigState() === 1 || ip) {
      const info = itemInfo() ?? {};
      const mons = [...rows.filter((r) => r.type === "item").map((r) => (r as any).data as PokemonData), ...signatureItemMons];
      const groups = new Map<string, PokemonData[]>();
      // with an ability picked too: a Pokemon that only has it thanks to one of its items shows under that item, not its others
      const wanted = af.flatMap(sameAbility);
      const gives = (p: PokemonData, it: string) => (ITEM_ABILITIES[nameToId(p.name)]?.[it] ?? []).some((a) => wanted.includes(a));
      mons.forEach((p) => {
        const its = (datasetData?.signatureItems[nameToId(p.name)] ?? "").split(" / ");
        const fromItem = !p.abilities.some((a) => wanted.includes(a)) && its.some((it) => gives(p, it));
        for (const it of its) {
          if (!it || (ip && it !== ip)) continue;
          if (fromItem && !gives(p, it)) continue;
          if (!groups.has(it)) groups.set(it, []);
          if (!groups.get(it)!.includes(p)) groups.get(it)!.push(p);
        }
      });
      // public view: items none of whose Pokemon can be listed yet still show, with no rows under them
      if (PUBLIC_VIEW && !sf && !tf.some(Boolean) && !doozState() && !tcState() && !megaOnly() && !animOnly() && !addOnly() && !evoLines())
        for (const it of Object.keys(info)) if (!groups.has(it) && itemMasked(it) && (!ip || it === ip)) groups.set(it, []);
      const firstAt = (it: string) => mons.indexOf(groups.get(it)![0]!);
      // how many separate evolution lines hold it (Megas count as their base)
      const lineOf = (n: string) => {
        const bs = (data[nameToId(n)] as any)?.baseSpecies;
        let x = bs && data[nameToId(bs)] ? bs : n.replace(/-(Mega|Primal)(-[XY])?$/, "");
        if (!data[nameToId(x)]) x = n;
        let g = 0;
        while ((data[nameToId(x)] as any)?.prevo && data[nameToId((data[nameToId(x)] as any).prevo)] && g++ < 6) x = (data[nameToId(x)] as any).prevo;
        return x;
      };
      const lines = (it: string) => new Set(groups.get(it)!.map((p) => lineOf(p.name))).size;
      const featured = (a: string, b: string) => (info[a]?.order ?? 1e3) - (info[b]?.order ?? 1e3) || firstAt(a) - firstAt(b);
      const isort = itemSort();
      const none = (it: string) => (groups.get(it)!.length ? 0 : 1);
      const items = [...groups.keys()].sort((a, b) =>
        (isort === "most" || isort === "fewest") && none(a) !== none(b) ? none(a) - none(b)
        : isort === "az" ? a.localeCompare(b)
        : isort === "most" ? lines(b) - lines(a) || groups.get(b)!.length - groups.get(a)!.length || featured(a, b)
        : isort === "fewest" ? lines(a) - lines(b) || groups.get(a)!.length - groups.get(b)!.length || featured(a, b)
        : featured(a, b));
      rows = [];
      const split = isort === "featured" && items.some((i) => info[i]?.group === 1) && items.some((i) => info[i]?.group !== 1);
      let lastGroup = 0;
      for (const it of items) {
        const g = info[it]?.group === 1 ? 1 : 2;
        if (split && g !== lastGroup) {
          rows.push(g === 1
            ? { type: "header", label: "Semi-signature items", sub: "Work for any holder; certain Pokémon unlock more effects" }
            : { type: "header", label: "Signature items", sub: "Only do something for their own Pokémon" });
          lastGroup = g;
        }
        const open = itemFlip()[it] ?? !itemsOnly();
        rows.push({ type: "itemhead", name: it, icon: itemIconUrl(info[it]?.icon), desc: info[it]?.desc ?? "", open, n: new Set(groups.get(it)!.map((p) => FOLD_SPECIES.find((f) => p.name.startsWith(f + "-")) ?? p.name)).size, total: itemTotal(it), loc: ip ? itemLoc(it) : undefined });
        if (open)
          groups.get(it)!.forEach((p) => rows.push({ type: "item", data: p, famStart: false }));
      }
    }

    // Furfrou / Minior: the first form, a "show / hide forms" row, then the rest only while open
    const speciesOf = (p: PokemonData) => FOLD_SPECIES.find((f) => p.name === f || p.name.startsWith(f + "-"));
    if (rows.some((r) => r.type === "item" && speciesOf((r as any).data))) {
      const blockKey: string[] = [], counts: Record<string, number> = {};
      let block = 0;
      rows.forEach((r, i) => {
        if (r.type === "itemhead") block++;
        const sp = r.type === "item" ? speciesOf((r as any).data) : undefined;
        blockKey[i] = sp ? block + ":" + sp : "";
        if (sp) counts[blockKey[i]!] = (counts[blockKey[i]!] ?? 0) + 1;
      });
      // the normal form always leads its block (a reversed # sort used to put Silvally (Fairy) on top)
      const blocks = new Map<string, number[]>();
      rows.forEach((_, i) => { if (blockKey[i]) blocks.set(blockKey[i]!, [...(blocks.get(blockKey[i]!) ?? []), i]); });
      rows = [...rows];
      for (const [k, at] of blocks) {
        let list = at.map((i) => (rows[i] as any).data as PokemonData);
        if (or === "num") list.sort((a, b) => (a as any).dexOrder - (b as any).dexOrder);
        const base = list.find((p) => p.name === k.split(":")[1]);
        if (base) list = [base, ...list.filter((p) => p !== base)];
        at.forEach((i, n) => { rows[i] = { ...(rows[i] as any), data: list[n] }; });
      }
      // each block's forms after the first (their minisprites show on the folded row)
      const rest: Record<string, PokemonData[]> = {}, firstSeen = new Set<string>();
      rows.forEach((r, i) => {
        const k = blockKey[i]!;
        if (!k) return;
        if (firstSeen.has(k)) (rest[k] ??= []).push((r as any).data);
        else firstSeen.add(k);
      });
      const out: PokemonRowItem[] = [], seen = new Set<string>();
      const defOpen = !(sigState() === 1 || ip);
      // Minior colors + Furfrou trims stay folded until the viewer opens them, as long as every form is listed (plain
      // dex, a name search, Fur Coat...); a filter only some forms pass (one trim's ability) shows those forms in full
      const FOLD_ALWAYS = ["Minior", "Furfrou", "Silvally", "Rotom", "Deoxys", "Castform"];
      const allForms: Record<string, number> = {};
      Object.values(data).forEach((p) => { const sp = speciesOf(p as PokemonData); if (sp) allForms[sp] = (allForms[sp] ?? 0) + 1; });
      rows.forEach((r, i) => {
        const k = blockKey[i]!;
        if (!k || counts[k]! < 2) { out.push(r); return; }
        const sp = k.split(":")[1]!;
        const open = formsFlip()[sp] ?? (defOpen && (counts[k]! < (allForms[sp] ?? 0) || !FOLD_ALWAYS.includes(sp)));
        if (!seen.has(k)) {
          seen.add(k);
          out.push(r);
          out.push({ type: "forms", key: k, species: k.split(":")[1]!, n: counts[k]! - 1, open, mons: rest[k] ?? [] });
          return;
        }
        if (open) out.push({ ...(r as any), famStart: false });
      });
      rows = out;
    }

    // Seasonal Spirit box: under the Deerling line (whichever of Deerling / Sawsbuck is listed last)
    {
      const at = (n: string) => rows.findIndex((r) => r.type === "item" && (r as any).data.name === n);
      const i = Math.max(at("Sawsbuck"), at("Deerling"));
      if (i >= 0) rows = [...rows.slice(0, i + 1), { type: "seasons" }, ...rows.slice(i + 1)];
    }
    // evolution notes: under the last listed member of their line (New Evo Lines says it on each line's card and lists them in the line itself)
    if (!(evoLines() && !singles() && or === "num")) EVO_NOTES.forEach((n, k) => {
      if (n.mons.some((m) => !data[m])) return; // it would name a secret Pokemon
      const fam = (Object.values(data).find((p) => p.name === n.after) as any)?.family;
      if (fam == null) return;
      let i = -1;
      rows.forEach((r, j) => { if (r.type === "item" && !(r as any).extra && (r as any).data.family === fam) i = j; });
      if (i < 0) return;
      // only when the WHOLE line is listed (a search that only finds Stantler, or only Unown, shows no Stakataka note);
      // Megas don't count
      const listed = new Set<string>();
      rows.forEach((r) => {
        if (r.type === "item" && !(r as any).extra) listed.add((r as any).data.name);
        else if (r.type === "forms") r.mons.forEach((m) => listed.add(m.name));
      });
      const line = Object.values(data).filter((p) => (p as any).family === fam && !/-Mega(-[XY])?$/.test(p.name));
      if (!line.every((p) => listed.has(p.name))) return;
      const kids = noteOpen()[k] ? n.mons.map((m) => data[m]).filter(Boolean).map((p) => ({ type: "item", data: p, extra: true }) as PokemonRowItem) : [];
      rows = [...rows.slice(0, i + 1), { type: "evonote", note: k }, ...kids, ...rows.slice(i + 1)];
    });

    if (countsBySection())
      rows.forEach((r, i) => {
        if (r.type !== "header" || r.fold) return;
        const next = rows.findIndex((x, n) => n > i && x.type === "header");
        const text = countText(countRows(rows.slice(i + 1, next < 0 ? undefined : next)));
        r.sub = r.sub ? `${r.sub} · ${text}` : text;
      });
    return rows;
  });

  const counts = createMemo(() => {
    const rows = groupedAndSorted();
    const end = countsBySection() ? rows.findIndex((r) => r.type === "header") : -1;
    return countRows(end < 0 ? rows : rows.slice(0, end));
  });

  // the last Pokemon of each evolution line (the next row starts a new line): no gray line under it
  // each evolution line is a white box: sides on every row of the line (Pokemon + "show forms" rows), a white top
  // where a line starts right under a section label, a white bottom where one ends before a label / the end
  // (a signature item's row + the Pokemon that hold it make one box too)
  const inLine = (r?: PokemonRowItem) => r?.type === "item" || r?.type === "forms" || r?.type === "seasons" || r?.type === "evonote" || r?.type === "itemhead" || r?.type === "evocard";
  // rows that start a new box right under another one: the black gap + white lines go at their top
  const gapStarts = createMemo(() => {
    const rows = groupedAndSorted(), out = new Set<PokemonRowItem>();
    rows.forEach((r, i) => { if (i > 0 && ((r as any).famStart || (r.type === "itemhead" && inLine(rows[i - 1])))) out.add(r); });
    return out;
  });
  const lineBox = createMemo(() => {
    const rows = groupedAndSorted(), top = new Set<PokemonRowItem>(), bottom = new Set<PokemonRowItem>();
    rows.forEach((r, i) => {
      if (!inLine(r)) return;
      if (!inLine(rows[i - 1]) && !gapStarts().has(r)) top.add(r);
      if (!inLine(rows[i + 1])) bottom.add(r);
    });
    return { top, bottom };
  });
  const LineSides = (p: { d: PokemonRowItem; gap?: boolean }) => (
    <div
      class="dz-line-sides pointer-events-none absolute right-0 bottom-0 left-0"
      classList={{ "dz-line-top": lineBox().top.has(p.d), "dz-line-bottom": lineBox().bottom.has(p.d) }}
      style={{ top: p.gap ? `${FAM_GAP}px` : "0", "z-index": 46 }}
    />
  );
  const lineEnds = createMemo(() => {
    const rows = groupedAndSorted(), out = new Set<PokemonRowItem>();
    rows.forEach((r, i) => { if (gapStarts().has(r)) out.add(rows[i - 1]!); });
    return out;
  });

  // an item's row fits 4 lines of description; a longer one makes its row taller (measured at the list's real width)
  const [listW, setListW] = createSignal(0);
  onMount(() => {
    setListW(parentRef.clientWidth);
    const ro = new ResizeObserver(() => setListW(parentRef.clientWidth));
    ro.observe(parentRef);
    onCleanup(() => ro.disconnect());
  });
  let descProbe: HTMLDivElement | undefined;
  const descHeights = new Map<string, number>();
  // how many lines a text takes at the list's real width, minus what stands beside it
  const textLines = (text: string, less: number, marks: Mark[] = []) => {
    const w = listW();
    if (!text) return 0;
    if (!w) return 1;
    const key = `${w}|${less}|${text}`;
    if (!descHeights.has(key)) {
      if (!descProbe) {
        descProbe = document.createElement("div");
        descProbe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;font-size:11px;line-height:1.2";
        parentRef.appendChild(descProbe);
      }
      descProbe.style.width = `${w - less}px`;
      descProbe.replaceChildren(...markNote(text, marks).map((x) => Object.assign(document.createElement("span"), { textContent: x.t, className: x.c })));
      descHeights.set(key, Math.round(descProbe.offsetHeight / 13.2));
      descProbe.textContent = "";
    }
    return descHeights.get(key)!;
  };
  const descExtra = (text: string, fling?: string) => Math.ceil(Math.max(0, textLines(text, 116) + (fling ? textLines("Fling: " + fling, 116) : 0) - 4) * 13.2); // 116: the arrow, the icon and the gaps

  // where a related ability's Pokemon start in the list (-1: none are listed)
  const relSectionAt = (r: { name: string; tag: string }) => {
    const head = r.tag === "Has its effects" ? "Abilities that include" : r.tag === "Sets it when hit" ? "Abilities that s" : r.name + " (";
    return groupedAndSorted().findIndex((x) => x.type === "header" && x.label.startsWith(head));
  };
  // where an ability search's signature item section starts (-1: it has none)
  const itemSectionAt = () => groupedAndSorted().findIndex((x) => x.type === "header" && /^(Gains the effects of|Signature items that)/.test(x.label));
  // a related ability clicked: its Pokemon show (or hide) below, and the list goes to them
  const toggleRel = (r: { name: string; tag: string; auto: boolean }) => {
    const open = r.auto || !openRel()[r.name];
    if (!r.auto) setOpenRel((o) => ({ ...o, [r.name]: open }));
    if (open) requestAnimationFrame(() => {
      const i = relSectionAt(r);
      if (i >= 0) virtualizer.scrollToIndex(i, { align: "start" });
    });
  };
  // the "Same effect" row: the ability's clones, then its signature items (with the name they use: Resilient -> Prism Armor)
  const sameEffects = () => {
    const picked = cardAbilities();
    if (picked.length !== 1) return [];
    const out: { name: string; item?: boolean; note: string; title: string; at: () => number }[] = relatedAbilities().filter((r) => r.tag === "Same effect")
      .map((r) => ({ name: r.name, note: "", title: abilityDescs()?.[r.name] ?? "", at: () => relSectionAt(r) }));
    const names = itemNamesFor(picked[0]!);
    // every item that gives it (or a clone), also the ones whose holders already have the ability (Dragon Fang: Mold Breaker
    // Haxorus), which the list below leaves out; the same number for all clones
    const same = sameAbility(picked[0]!), items = new Set(same.flatMap((a) => ANY_HOLDER_ITEMS[a] ?? []).filter((it) => !itemMasked(it)));
    for (const [id, p] of Object.entries(pokedex() ?? {})) {
      if (isUnrevealed(p)) continue;
      if (CRIT_TWIN[picked[0]!]) for (const c of ((p as any).critItems ?? []) as { name: string; kind: string }[]) { if (c.kind !== "fortune") items.add(c.name); }
      else for (const [it, abs] of Object.entries(ITEM_ABILITIES[id] ?? {})) if (abs.some((a) => same.includes(a))) items.add(it);
    }
    const n = items.size;
    if ((out.length || names.length) && n)
      out.push({ name: `${n} signature item${n === 1 ? "" : "s"}`, item: true, note: names.join(" / "), title: [...items].sort().join(", ") + (names.length ? `\n(some of them call it ${names.join(" / ")})` : ""), at: itemSectionAt });
    return out;
  };

  const virtualizer = createVirtualizer({
    get count() {
      return groupedAndSorted()?.length ?? 0;
    },
    getScrollElement: () => parentRef,
    estimateSize: (i) => {
      const t = groupedAndSorted()[i]?.type;
      const r = groupedAndSorted()[i] as any;
      // text-only section rows: just their text plus a few px above and below
      // (a long folded label wraps its "(click to view them all)" onto a 2nd line: "Signature items that grant crit immunity")
      if (t === "header") return (r.sub ? 36 : 22) + (r.fold ? 4 + (r.fold.open ? 0 : newGridH(r.fold.mons.length)) + (!r.fold.open && r.label.length > 30 ? 16 : 0) : 0);
      if (t === "evocard") return CARD_H + Math.ceil(textLines(r.note, 24, r.marks) * 13.2) + cardRows(r.family).length * CARD_SPRITE_H + (r.famStart ? FAM_GAP : 0);
      return t === "abhead" ? 26 + Math.ceil((textLines(r.desc, 18) + textLines(r.note, 18)) * 13.2) : t === "itemhead" ? ITEM_HEAD_H + descExtra(r.desc, itemInfo()?.[r.name]?.fling) + (r.loc ? ITEM_LOC_H : 0) + (r.how ? ITEM_HOW_H : 0) + (gapStarts().has(r) ? FAM_GAP : 0) : t === "forms" ? FORMS_H + (r.open ? 0 : stripH(r.species, r.mons.length)) : t === "evonote" && EVO_NOTES[r.note]!.mons.length === 1 ? NOTE_ONE_H : t === "seasons" || t === "evonote" ? SEASONS_TEXT_H + SEASONS_STRIP_H : (statBars() ? ROW_H_BARS : 58) + (r?.famStart ? FAM_GAP : 0);
    },
  });

  // row height changes with the stat display: re-measure the list when it's switched
  createEffect(on([statBars, groupedAndSorted, listW], () => virtualizer.measure(), { defer: true }));

  // the note under an ability / move search in the public view
  const soonNote = () => {
    const ab = cardAbilities(), mv = cardMoves(), n = ab.length + mv.length;
    const what = n !== 1 || critKeyword() ? "" : ab.length ? "ability" : "move";
    const verb = what === "ability" ? "have" : "learn";
    const word = ITEM_ONLY_EFFECTS[ab[0] ?? ""] ? "effect" : what;
    if (word === "effect" && !counts().mons) return `No ability has this name in game, only ${["signature items", ...Object.keys(ITEM_ONLY_EFFECTS[ab[0]!]!.abilities ?? {})].join(" and ")} give this effect.` + (PUBLIC_VIEW ? " Only revealed Pokémon show up here." : "");
    if (counts().mons) return what
      ? `This isn't the full list! Only revealed Pokémon show up here, and more may ${verb} this ${word} as Pokémon Changes are finished.`
      : "This isn't the full list! Ability and move searches only show revealed Pokémon, and more may match as Pokémon Changes are finished.";
    if (!what) return "Nothing matches this right now. Keep in mind that ability and move searches only show revealed Pokémon.";
    if (!PUBLIC_VIEW) return `No Pokémon ${what === "ability" ? "has" : "learns"} this ${word} yet.`;
    const soon = what === "ability" ? hiddenAbilities().includes(ab[0]!) : hiddenLearns(mv[0]!);
    return soon
      ? <>Pokémon <b>will</b> {verb} this {what}, but none of the Pokémon revealed so far {what === "ability" ? "have" : "know"} it.</>
      : `None of the Pokémon revealed so far ${verb} this ${word}.`;
  };

  // a kind of move ("two-turn", "sharp") typed on this tab: the Moves tab lists them
  const moveGroups = useMoveGroups(), effectCats = useEffectCats();
  const moveKinds = createMemo(() => [
    ...(moveGroups()?.groups ?? []).map((g) => ({ name: g.name, words: g.words, n: g.moves.length })),
    ...(effectCats() ?? []).map((c) => ({ name: c.name, words: moveGroups()?.words[c.name] ?? [], n: c.moves.length })),
  ]);
  const typedKinds = createMemo(() => {
    const flat = (t: string) => t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join(" ");
    const q = flat(searchText());
    if (q.length < 3) return [];
    const hit = (t: string) => ` ${flat(t)}`.includes(` ${q}`) || (q.length > 3 && flat(t).replace(/ /g, "").startsWith(q.replace(/ /g, "")));
    return moveKinds().filter((k) => hit(k.name) || k.words.some(hit)).slice(0, 3);
  });
  const openKind = (name: string) => { setSearchText(""); (window as any).dzOpenMove?.(name); };

  const autoCompleteList = createMemo(() => Object.keys({ ...pokedex() }).toSorted());

  // everything the search box can suggest, Pokemon first (like the Showdown dex)
  const FILTERS = [
    { label: "Signature Item", tag: "Filter", kind: "filter", value: "sig" },
    { label: "All Items", tag: "Items", kind: "filter", value: "itemsall" },
    { label: "Buffed Items", tag: "Items", kind: "filter", value: "itemsbuffed" },
    { label: "All Abilities", tag: "Abilities", kind: "filter", value: "abilitiesall" },
    { label: "New Pokémon", tag: "Filter", kind: "filter", value: "doozian" },
    { label: "New Evo Families", tag: "Filter", kind: "filter", value: "evolines" },
    { label: "Type Changed", tag: "Filter", kind: "filter", value: "typeChanged" },
    { label: "Mega", tag: "Filter", kind: "filter", value: "mega" },
    { label: "New Additions", tag: "Filter", kind: "filter", value: "additions" },
    { label: "Animated Textures", tag: "Filter", kind: "filter", value: "animated" },
  ];
  const suggestions = createMemo(() => {
    const pd = pokedex();
    if (!pd) return [];
    const ds = DATASET_IDS.find((i) => i.value === datasetId());
    const items = new Set<string>();
    for (const v of Object.values(ds?.signatureItems ?? {})) for (const i of v.split(" / ")) items.add(i);
    for (const i of Object.keys(itemInfo() ?? {})) items.add(i);
    for (const i of Object.keys(otherItems())) items.add(i);
    return [
      ...Object.values(pd).map((p) => ({ label: p.name, tag: "Pokémon", kind: "pokemon", value: p.name, rank: 0 })),
      ...TYPES.filter((t) => t.value).map((t) => ({ label: t.label, tag: "Type", kind: "type", value: t.value, rank: 1 })),
      ...abilityOptions().filter((o) => o.value).map((o) => ({ label: o.label, tag: "Ability", kind: "ability", value: o.value, rank: 2 })),
      ...soonAbilities().map((a) => ({ label: a, tag: ITEM_ONLY_EFFECTS[a] ? "Item effect" : "Ability", kind: "ability", value: a, rank: 2 })),
      ...Object.entries(ABILITY_OLD_NAMES).filter(([, now]) => abilityOptions().some((o) => o.value === now) || soonAbilities().includes(now))
        .map(([old, now]) => ({ label: old, tag: "Ability", kind: "ability", value: now, rank: 2 })),
      ...[...moveOptions(), ...soonMoves()].filter((o) => o.value).map((o) => ({ label: o.label, tag: "Move", kind: "move", value: o.value, rank: 3 })),
      ...[...items].map((i) => ({ label: i, tag: "Item", kind: "item", value: i, rank: 4 })),
      ...FILTERS.map((f) => ({ ...f, rank: 5 })),
      ...moveKinds().map((k) => ({ label: k.name, tag: "Moves", kind: "movekind", value: k.name, rank: 3, words: k.words })),
      // every way to avoid crits (Oblivious, Battle Armor, Good Fortune + their items)
      { label: "Crit immunity", tag: "Search", kind: "search", value: "crit immunity", rank: 2, keys: " critical hits crits immune no crits anti crit lucky chant" },
    ];
  });
  // a picked suggestion goes into the first free cell of its kind (a full row: the last cell is replaced)
  const put = <T,>(list: T[], v: T, empty: (x: T) => boolean, same: (x: T) => boolean) => {
    if (list.some(same)) return list;
    const next = [...list];
    const i = next.findIndex(empty);
    next[i < 0 ? next.length - 1 : i] = v;
    return next;
  };
  createEffect(on([typesFilter, abilityFilter, movesFilter], resetBoxes));
  createEffect(on(() => cardAbilities().join("|"), () => setOpenRel({}), { defer: true }));
  // an ability opened from the page around the sidebar: its card and who has it, with nothing else filtering
  createEffect(() => {
    const w = wantedAbility();
    if (!w) return;
    setWantedAbility(""); setSearchText(""); setTypesFilter(["", ""]); setMovesFilter([]); setAbilityFilter([w, "", ""]);
  });
  // a word from "How to use": typed into the search, with nothing else filtering
  createEffect(() => {
    const w = wantedSearch();
    if (!w) return;
    setWantedSearch(""); clearFilters(); setItemMode(""); setSearchText(w); parentRef?.scrollTo({ top: 0 });
  });
  // the item list has no Pokemon to filter: opening it clears the filters, and picking any filter closes it
  const openItems = (m: "all" | "buffed" | "abilities") => {
    const next = itemMode() === m ? "" : m;
    clearFilters(); setItemMode(next); parentRef?.scrollTo({ top: 0 });
  };
  createEffect(on(activeCount, (n) => { if (n) setItemMode(""); }, { defer: true }));
  const pickSuggestion = (s: any) => {
    if (s.kind === "pokemon" || s.kind === "search") { setSearchText(s.value); return; }
    if (s.kind === "movekind") { openKind(s.value); return; }
    setSearchText("");
    if (s.kind === "type") setTypesFilter((l) => put(l, s.value, (x) => !x, (x) => x === s.value));
    else if (s.kind === "ability") setAbilityFilter((l) => put(l, s.value, (x) => !x, (x) => x === s.value));
    else if (s.kind === "move") setMovesFilter((l) => (l.some((x) => x[0] === s.value) ? l : [...l, [s.value, true] as [string, boolean]]));
    else if (s.kind === "item") setItemPick(s.value);
    else if (s.value === "itemsall") openItems("all");
    else if (s.value === "itemsbuffed") openItems("buffed");
    else if (s.value === "abilitiesall") openItems("abilities");
    else if (s.value === "sig") setSigState(1);
    else if (s.value === "doozian") setDoozState(1);
    else if (s.value === "evolines") setEvoLines(true);
    else if (s.value === "typeChanged") setTcState(1);
    else if (s.value === "mega") setMegaOnly(true);
    else if (s.value === "animated") setAnimOnly(true);
    else if (s.value === "additions") setAddOnly(true);
    setFiltersOpen(true);
  };

  return (
    <>
      <div class="flex flex-col gap-1 p-1 pt-0">
        <div class="relative flex items-center gap-1">
          {/* the hint is drawn over the empty box (a placeholder can't mix sizes): big "Search anything...", small italic note */}
          <Show when={!searchText()}>
            <span class="pointer-events-none absolute top-1/2 left-1 z-10 -translate-y-1/2 whitespace-nowrap text-white/50">
              Search anything... <i class="text-[10px] text-white/40">({document.documentElement.classList.contains("dz-m") ? "tap" : "click"} the tabs above to switch)</i>
            </span>
          </Show>
          <Input
            value={searchText()}
            oninput={(e) => setSearchText(e.currentTarget.value)}
            suggest={suggestions()}
            onPick={pickSuggestion}
            max={10}
            title="Pokémon, types, abilities, moves, items, or a filter (New Pokémon, Signature Item, Type Changed, New Evo Families)"
          />
        </div>

        {/* Clear / Hide Filters live in the header's side column (App.tsx), under "How to use" */}
        <Show when={props.toolsSlot}>
          {(slot) => (
            <Portal mount={slot()}>
              {/* no filters on: one wide "Hide filters ▲"; with filters: Hide filters (n) + Clear Filters side by side */}
              <Button
                class={cn("dz-hide-filters min-w-0 px-0.5 py-0 text-[12px] leading-[1.05]", activeCount() && "dz-filter-on")}
                title={filtersOpen() ? "Hide all the filter buttons, from New Pokémon to Moves" : "Show the filter buttons again"}
                onclick={() => setFiltersOpen(!filtersOpen())}
              >
                {activeCount()
                  ? `${filtersOpen() ? "Hide" : "Show"} filters (${activeCount()})`
                  : `${filtersOpen() ? "Hide" : "Show"} filters`}{" "}
                <span class="text-[9px]">{filtersOpen() ? "▲" : "▼"}</span>
              </Button>
              <Show when={activeCount()}>
                <Button class="min-w-0 px-0.5 py-0 text-[10px] leading-[1.05]" title="Clear every filter" onclick={clearFilters}>
                  Clear Filters
                </Button>
              </Show>
            </Portal>
          )}
        </Show>

        <Show when={filtersOpen()}>
        <div class="dz-cats grid grid-cols-2 gap-1">
          <For each={[
            { icon: "fresh", k: 0, on: "New Pokémon", off: "Not New / Doozian", third: "Unchanged", v: doozState, set: setDoozState },
            { icon: "evo", k: 0.45, on: "New Evo Families", toggle: true, v: () => (evoLines() ? 1 : 0), set: (v: number) => setEvoLines(!!v) },
            { icon: "swap", k: 0.1, on: "Type Changed", off: "Type Unchanged", v: tcState, set: setTcState },
            { icon: "item", k: 0.33, on: "Signature Item", off: "No Signature Item", v: sigState, set: setSigState },
          ]}>
            {(f) => (
              <Button
                style={tint(f.k)}
                class={cn("dz-tint flex-1 py-1 text-[13px] leading-tight", f.v() === 1 && "dz-filter-on font-bold", f.v() === -1 && "dz-filter-not font-bold", f.v() === 2 && "dz-filter-third font-bold")}
                title={(f as any).toggle ? "Whole evolution lines that gained a new Pokémon (click again: off)" : (f as any).third ? "Click: new Pokémon + Doozian forms · again: the rest · again: unchanged designs · again: off" : "Click: only these · again: only the ones without · again: off"}
                onclick={() => (f as any).set((f as any).toggle ? (f.v() ? 0 : 1) : (f as any).third ? (f.v() === 0 ? 1 : f.v() === 1 ? -1 : f.v() === -1 ? 2 : 0) : cycle(f.v()))}
              >
                <FIcon k={f.icon} />
                {f.v() === 2 ? (f as any).third : f.v() === -1 ? (f as any).off : f.on}
              </Button>
            )}
          </For>
          <For each={[["all", "All Items", 0.62, "Every item worth knowing: search names, effects, or a kind like berry, gem or Z crystal"], ["buffed", "Buffed Items", 0.8, "Signature items, and every other item Remix made better"], ["abilities", "View All Abilities", 0.2, "New, buffed and reworked Abilities: click one for its Pokémon and moves"]] as const}>
            {([m, label, k, tip]) => (
              <Button style={tint(k)} class={cn("dz-tint flex-1 py-1 text-[13px] leading-tight", m === "abilities" && "col-span-2", itemMode() === m && "dz-filter-on font-bold")} title={tip + " (click again: off)"} onclick={() => openItems(m)}>
                <FIcon k={m === "abilities" ? "ability" : "item"} />
                {label}
              </Button>
            )}
          </For>
          <Show when={addOnly()}>
            <Button class="dz-filter-on col-span-2 px-2 text-xs font-bold" title="Remove the New Additions filter" onclick={() => setAddOnly(false)}>
              New Additions (not in USUM) ✕
            </Button>
          </Show>
          <Show when={animOnly()}>
            <Button class="dz-filter-on col-span-2 px-2 text-xs font-bold" title="Remove the Animated Textures filter" onclick={() => setAnimOnly(false)}>
              Animated Textures ✕
            </Button>
          </Show>
          <Show when={megaOnly()}>
            <Button class="dz-filter-on col-span-2 px-2 text-xs font-bold" title="Remove the Mega filter" onclick={() => setMegaOnly(false)}>
              Mega ✕
            </Button>
          </Show>
        </div>

        {/* one box per category: pick from the dropdown, picks show as chips (✕ removes; a move chip toggles learns / doesn't) */}
        <div class="dz-pick">
        <div class="flex flex-wrap items-center gap-1">
          <For each={typesFilter().filter(Boolean).length === 2 && typesFilter()[0] === typesFilter()[1] ? [typesFilter()[0]!] : typesFilter().filter(Boolean)}>
            {(t) => (
              <span class="dz-chip dz-set">
                {typesFilter()[0] === typesFilter()[1] ? `Pure ${t}` : t}
                <button type="button" class="dz-x" title="Remove" onClick={() => setTypesFilter((prev) => prev[0] === prev[1] ? ["", ""] : packTwo(prev.filter((x) => x && x !== t)))}>✕</button>
              </span>
            )}
          </For>
          <Show when={typesFilter().filter(Boolean).length < 2}>
            <div class="dz-box dz-tint-box relative flex-1" style={tint(0.55)}>
              <Select
                ref={(el) => boxes.add(el)}
                class="dz-box dz-box-blank w-full"
                options={[{ value: "", label: `Type ${typesFilter().filter(Boolean).length ? `(${typesFilter().filter(Boolean).length}/2)` : "(Up to 2)"}` },
                  ...(typesFilter().filter(Boolean).length === 1 ? [{ value: "pure:" + typesFilter().find(Boolean), label: `Pure ${typesFilter().find(Boolean)} only` }] : []),
                  ...TYPES.toSorted((a, b) => a.label.localeCompare(b.label)).filter((o) => o.value && !typesFilter().includes(o.value))]}
                value=""
                oninput={(e) => {
                  const v = e.currentTarget.value;
                  resetBoxes();
                  if (!v) return;
                  setTypesFilter((prev) => v.startsWith("pure:") ? [v.slice(5), v.slice(5)] : packTwo([...prev.filter(Boolean), v]));
                }}
              />
              <span class="dz-box-label"><FIcon k="type" />Type <i>{typesFilter().filter(Boolean).length ? `(${typesFilter().filter(Boolean).length}/2)` : "(Up to 2)"}</i></span>
            </div>
          </Show>
        </div>

        <div class="flex flex-wrap items-center gap-1">
          <For each={abilityFilter().filter(Boolean)}>
            {(a) => (
              <span class="dz-chip dz-set dz-set-light">
                {abilityOptions().find((o) => o.value === a)?.label ?? a}
                <button type="button" class="dz-x" title="Remove" onClick={() => setAbilityFilter((prev) => packThree(prev.filter((x) => x && x !== a)))}>✕</button>
              </span>
            )}
          </For>
          <Show when={abilityFilter().filter(Boolean).length < 3}>
            <div class="dz-box dz-tint-box relative flex-1" style={tint(0.75)}>
              <Select
                ref={(el) => boxes.add(el)}
                class="dz-box dz-box-blank w-full"
                options={[{ value: "", label: `Abilities ${abilityFilter().filter(Boolean).length ? `(${abilityFilter().filter(Boolean).length}/3)` : "(Up to 3)"}` }, ...allAbilityOptions().filter((o) => o.value && !abilityFilter().includes(o.value))]}
                value=""
                oninput={(e) => {
                  const v = e.currentTarget.value;
                  resetBoxes();
                  if (v) setAbilityFilter((prev) => packThree([...prev.filter(Boolean), v]));
                }}
              />
              <span class="dz-box-label"><FIcon k="ability" />Abilities <i>{abilityFilter().filter(Boolean).length ? `(${abilityFilter().filter(Boolean).length}/3)` : "(Up to 3)"}</i></span>
            </div>
          </Show>
        </div>

        <div class="flex flex-wrap items-center gap-1">
          <For each={movesFilter().filter((m) => m[0])}>
            {(m) => (
              <span
                class={cn("dz-chip cursor-pointer", m[1] ? "dz-set" : "dz-set-not")}
                title="Click: learns it ↔ doesn't learn it"
                onClick={() => setMovesFilter((prev) => prev.map((x) => (x[0] === m[0] ? [x[0], !x[1]] as [string, boolean] : x)))}
              >
                {m[1] ? "" : "Not "}{allMoveOptions().find((o) => o.value === m[0])?.label ?? m[0]}
                <button type="button" class="dz-x" title="Remove" onClick={(e) => { e.stopPropagation(); setMovesFilter((prev) => prev.filter((x) => x[0] !== m[0])); }}>✕</button>
              </span>
            )}
          </For>
          <div class="dz-box dz-tint-box relative flex-1" style={tint(1)}>
            <Select
              ref={(el) => boxes.add(el)}
              class="dz-box dz-box-blank w-full"
              options={[{ value: "", label: "Moves (Unlimited)" }, ...allMoveOptions().filter((o) => o.value && !movesFilter().some((m) => m[0] === o.value))]}
              value=""
              oninput={(e) => {
                const v = e.currentTarget.value;
                resetBoxes();
                if (v) setMovesFilter((prev) => [...prev, [v, true] as [string, boolean]]);
              }}
            />
            <span class="dz-box-label"><FIcon k="move" />Moves <i>{"(Unlimited)"}</i></span>
          </div>
        </div>
        </div>

        <Show when={itemPick()}>
          <div class="flex items-center gap-1 text-xs">
            <button type="button" class="dz-x" title="Remove" onClick={() => setItemPick("")}>✕</button>
            <span class="flex-1 truncate">Holds: <b>{itemPick()}</b></span>
          </div>
        </Show>
        </Show>

        <div class="dz-sort flex gap-1">
          <For each={ORDERS}>
            {(o, i) => (
              <Button
                style={tint(i() / 8)}
                class={cn("dz-tint flex-1 text-sm", order() === o.value && "dz-filter-on font-bold")}
                onclick={() =>
                  order() === o.value ? setReversed((prev) => !prev) : setOrder(o.value)
                }
              >
                {o.label}
                {order() === o.value && <span class="text-[9px]">{reversed() ? "▼" : "▲"}</span>}
              </Button>
            )}
          </For>
        </div>

        {/* searching by ability: each picked ability's in-game description on top (up to 3) */}
        <Show when={cardAbilities().length}>
          <div class="flex flex-col gap-1">
            {/* Battle Armor / Oblivious / Good Fortune: a link to the full "crit immunity" list */}
            <Show when={!critKeyword() && cardAbilities().some((a) => CRIT_ABILITIES.includes(a))}>
              <button type="button" class="dz-crit-all cursor-pointer truncate rounded border border-sky-400/60 px-1 py-0.5 text-[12px] font-bold text-sky-300 hover:bg-white/5"
                onClick={() => { setAbilityFilter((l) => packThree(l.filter((x) => x && !CRIT_ABILITIES.includes(x)))); setSearchText("crit immunity"); parentRef?.scrollTo({ top: 0 }); }}>
                See EVERY Pokémon immune to critical hits!
              </button>
            </Show>
            <For each={cardAbilities()}>
              {(a) => (
                <>
                <div class="dz-has-x relative flex flex-col gap-1">
                <CardX what={abilityOptions().find((o) => o.value === a)?.label ?? a} drop={() => dropAbility(a)} />
                <div class="dz-abil-card rounded border px-2 py-1 text-[12px] leading-snug">
                  <b class="text-[13px]">{abilityOptions().find((o) => o.value === a)?.label ?? a}</b>{ITEM_ONLY_EFFECTS[a] ? <span class="text-[11px] text-white/60"> (item effect)</span> : null}
                  <span class="text-white/80"> - {abilityDescs()?.[abilityOptions().find((o) => o.value === a)?.label ?? a] ?? "..."}</span>
                </div>
                {/* the moves it affects: each rule with its number of moves, a click shows them */}
                <Show when={abilityMoves()?.[a]}>
                  <div class="dz-abil-card dz-has rounded border px-1.5 py-0.5 text-[11.5px] leading-[17px]">
                    <For each={abilityMoves()![a]!}>
                      {(e) => {
                        const key = a + e.rule;
                        return (
                          <div>
                            <span class="font-semibold text-sky-300">{e.does}: </span>{e.rule}
                            <Show when={e.moves} fallback={<i class="text-white/60"> (moves not decided yet, TBD)</i>}>
                              {" "}
                              <button type="button" class="cursor-pointer font-bold whitespace-nowrap text-sky-300 hover:underline" onClick={() => setMovesOpen((m) => ({ ...m, [key]: !m[key] }))}>
                                {movesOpen()[key] ? "▾ hide" : `▸ see all ${e.moves!.length} moves`}
                              </button>
                              <Show when={movesOpen()[key]}>
                                <div class="my-1 flex max-h-[168px] flex-wrap content-start gap-[3px] overflow-y-auto">
                                  <For each={e.moves!}>
                                    {(name) => {
                                      const m = () => moves()?.[nameToId(name)];
                                      return (
                                        <button type="button" class="cursor-pointer rounded border px-1 text-[11px] leading-[16px] hover:brightness-125"
                                          style={{ background: `color-mix(in srgb, ${TYPE_COLOURS[m()?.type ?? ""] ?? "#999"} var(--dz-info-mix), var(--dz-mix-base))` }}
                                          title={`${m()?.type ?? ""} · ${m()?.category ?? ""}${m()?.category === "Status" ? "" : ` · ${m()?.power || "varies"} power`}\n${m()?.desc ?? ""}\n(Click: who learns it)`}
                                          onClick={() => setOpenMove(m()?.name ?? name)}>{name}</button>
                                      );
                                    }}
                                  </For>
                                </div>
                              </Show>
                            </Show>
                          </div>
                        );
                      }}
                    </For>
                  </div>
                </Show>
                </div>
                {/* related abilities (clone / variant / includes): their cards right under, with their Pokemon below */}
                <Show when={cardAbilities().length === 1}>
                  {/* clones and signature items with the same effect: one row, each name jumps to its Pokemon */}
                  <Show when={sameEffects().length}>
                    <div class="dz-abil-card dz-same h-[22px] overflow-hidden rounded border border-sky-400/60 px-1 py-0.5 text-[11px] leading-[16px] tracking-tight">
                      <span class="text-[11px] font-semibold text-sky-300">Same effect: </span>
                      <For each={sameEffects()}>
                        {(s, i) => (
                          <>
                            {i() ? <span class="text-white/50"> · </span> : null}
                            <Show when={s.at() >= 0} fallback={<span class={cn("font-bold", s.item && "italic")} title={s.title}>{s.name}</span>}>
                              <button type="button" class={cn(REL_LINK, s.item && "italic")} title={s.title} onClick={() => virtualizer.scrollToIndex(s.at(), { align: "start" })}>{s.name}</button>
                            </Show>
                            {s.note ? <span class="text-[9.5px] tracking-tighter text-white/70"> ({s.note})</span> : null}
                          </>
                        )}
                      </For>
                      <Show when={sameEffects().some((s) => s.at() >= 0)}><RelHint short={sameEffects().map((s) => s.name + (s.note ? ` (${s.note})` : "")).join(" · ").length > 44} /></Show>
                    </div>
                  </Show>
                  {/* abilities that include it / set the same thing when hit: just their names, a click searches that ability (its card has the full text) */}
                  <For each={(["Has its effects", "Sets it when hit"] as const).filter((tag) => relatedAbilities().some((r) => r.tag === tag))}>
                    {(tag) => (
                      <div class="dz-abil-card dz-has rounded border border-sky-400/60 px-1 py-0.5 text-[11px] leading-[16px] tracking-tight">
                        <span class="text-[11px] font-semibold text-sky-300">{tag}: </span>
                        <For each={relatedAbilities().filter((r) => r.tag === tag)}>
                          {(r, i) => (
                            <>
                              {i() ? <span class="text-white/50"> · </span> : null}
                              <button type="button" class={REL_LINK} title={abilityDescs()?.[r.name]}
                                onClick={() => { setSearchText(""); setAbilityFilter(packThree([r.name])); parentRef?.scrollTo({ top: 0 }); }}>{r.name}</button>
                            </>
                          )}
                        </For>
                        <RelHint />
                      </div>
                    )}
                  </For>
                  {/* the abilities it includes: one row, a click shows / hides that ability's Pokemon below */}
                  <Show when={relatedAbilities().some((r) => r.tag === "Includes")}>
                    <div class="dz-abil-card dz-has rounded border border-sky-400/60 px-1 py-0.5 text-[11px] leading-[16px] tracking-tight">
                      <span class="text-[11px] font-semibold text-sky-300">Includes: </span>
                      <For each={relatedAbilities().filter((r) => r.tag === "Includes")}>
                        {(r, i) => (
                          <>
                            {i() ? <span class="text-white/50"> · </span> : null}
                            <button type="button" class={cn(REL_LINK, openRel()[r.name] && "text-sky-300")}
                              title={`${abilityDescs()?.[r.name] ?? ""}\n(Click to ${openRel()[r.name] ? "hide" : "show"} its Pokémon below)`} onClick={() => toggleRel(r)}>{r.name}</button>
                          </>
                        )}
                      </For>
                      <RelHint />
                    </div>
                  </Show>
                  <For each={relatedAbilities().filter((r) => !["Same effect", "Has its effects", "Sets it when hit", "Includes"].includes(r.tag))}>
                    {(r) => (
                      <button type="button" class="dz-abil-card cursor-pointer rounded border border-sky-400/60 px-2 py-1 text-left text-[12px] leading-snug hover:bg-white/5"
                        title={abilityDescs()?.[r.name]}
                        onClick={() => toggleRel(r)}>
                        <span class="text-[11px] font-semibold text-sky-300">{r.auto ? "" : openRel()[r.name] ? "▾ " : "▸ "}{r.tag}: </span>
                        <b class="text-[13px]">{r.name}</b>
                        <Show when={relatedAbilities().length <= 3}>
                          <span class="text-white/80"> - {abilityDescs()?.[r.name] ?? "..."}</span>
                        </Show>
                        <span class="text-[11px] font-semibold text-sky-300"> {r.auto ? (relSectionAt(r) >= 0 ? "(Pokémon listed below)" : "") : openRel()[r.name] ? "(Click to hide its Pokémon)" : "(Click to show its Pokémon below)"}</span>
                      </button>
                    )}
                  </For>
                </Show>
                </>
              )}
            </For>
          </div>
        </Show>

        {/* searching by move: the move's card on top (right-click: who learns it and when; double-click: MoveDex) */}
        <Show when={cardMoves().length && moves()}>
          <div class="flex flex-col border-x border-t" title="Right-click: who learns it and when · Double-click: open in the MoveDex">
            <For each={cardMoves()}>
              {(id) => (
                <Show when={moves()![id]}>
                  {(m) => (
                    <div class="dz-has-x relative">
                      <CardX what={m().name} drop={() => dropMove(id)} />
                      <Move
                        data={m()}
                        pinUnpin={() => togglePin(m().name)}
                        pinned={pinnedMoves().has(m().name)}
                        open={() => setOpenMove(m().name)}
                        jump={() => jumpToMoveDex(m().name)}
                      />
                    </div>
                  )}
                </Show>
              )}
            </For>
          </div>
        </Show>

        <div class="flex items-center gap-1 text-sm font-bold">
          <div class="flex flex-1 flex-col text-center">
            <div class="whitespace-nowrap">{itemList() ? (itemMode() ? "Type above to search names and effects!" : "Items") : document.documentElement.classList.contains("dz-m") ? "Tap a Pokémon to see its full changes!" : "Click a Pokémon to see its full changes!"}</div>
            <div class="text-xs font-normal text-white/70">
              {itemList() ? ((n) => itemMode() === "abilities" ? `${n} ${n === 1 ? "Ability" : "Abilities"}` : `${n} item${n === 1 ? "" : "s"}`)(itemRows().filter((r) => r.type === "itemhead" || r.type === "abhead").length) : evoLines() && order() === "num" ? countText(counts()).replace(/ · \d+ evolution lines?$/, "") : countText(counts())}
            </div>
            <Show when={itemMode()}>
              <div class="mt-0.5 flex items-center justify-center gap-1 text-[11px] font-normal">
                <For each={[["featured", "Grouped"], ["az", "A-Z"]] as const}>
                  {([v, l]) => (
                    <button type="button" class={cn("cursor-pointer rounded border px-1", (itemSort() === "az") === (v === "az") && "dz-filter-on font-bold")} onClick={() => { setItemSort(v); parentRef?.scrollTo({ top: 0 }); }}>{l}</button>
                  )}
                </For>
              </div>
            </Show>
            <Show when={evoLines()}>
              <div class="px-1 text-[13px] leading-tight font-normal text-[#c9a6ef] [text-wrap:balance]">
                <b class="text-[16px]">{NEW_EVO_COUNT}</b> Pokémon now have functional evolutions and pre-evolutions that didn't before!
                <div
                  class="cursor-pointer text-white hover:text-[#c9a6ef]"
                  onClick={() => { setSingles(!singles()); virtualizer.scrollToOffset(0); }}
                >
                  That leaves only <b class="text-[16px]">{STILL_SINGLE.length}</b> single-stage Pokémon without one!{" "}
                  <i class="text-[11px] whitespace-nowrap text-white/70 underline">{singles() ? "(click to go back)" : "(click to view them)"}</i>
                </div>
              </div>
            </Show>
            <Show when={evoLines() && !singles() && order() === "num"}>
                <div class="mt-0.5 text-[min(11px,2.8vw)] whitespace-nowrap leading-tight font-normal">
                  <span class="whitespace-nowrap text-white/80"><span class={MARK_NEW}>Bold</span> = new Pokémon</span> <span class="text-white/50">·</span> <span class="whitespace-nowrap text-white/80"><span class={MARK_JOINED}>Italics + underline</span> = had no family before</span>
                </div>
            </Show>
            <Show when={(!PUBLIC_VIEW && !counts().mons && cardAbilities().length + cardMoves().length === 1 && !critKeyword()) || PUBLIC_VIEW && revealCount(pokedex()).shown < revealCount(pokedex()).all && !itemList() && (cardAbilities().length || cardMoves().length || movesFilter().some((m) => m[0]) || critKeyword() || (!counts().mons && !sigState() && !itemPick()))}>
              {/* nothing revealed has it yet: say that it's coming; otherwise: say that the list isn't complete */}
              <div class="mx-1 mt-0.5 rounded border border-amber-200/40 bg-amber-200/10 px-1.5 py-1 text-[12px] leading-tight font-normal text-amber-200 [text-wrap:balance]">
                {soonNote()}
              </div>
            </Show>
            <Show when={!counts().mons && !itemList() && typedKinds().length > 0 && cardAbilities().length + cardMoves().length === 0}>
              <div class="mx-1 mt-1 flex flex-wrap justify-center gap-1">
                <For each={typedKinds()}>{(k) => (
                  <button type="button" class="cursor-pointer rounded border border-[#a878d8] bg-[#5a2e8c]/60 px-2 py-1 text-[12px] font-normal text-white hover:bg-[#5a2e8c]" onClick={() => openKind(k.name)}>See all {k.n} {k.name} ▸</button>
                )}</For>
              </div>
            </Show>
            <Show when={doozState() === 1}>
              <label class="mx-auto mt-0.5 flex items-center gap-1 text-[11px] font-normal">
                <span class="text-white/60">Show first:</span>
                <select
                  class="cursor-pointer rounded border bg-black px-1"
                  value={dzFirst()}
                  onChange={(e) => { setDzFirst(e.currentTarget.value); parentRef?.scrollTo({ top: 0 }); }}
                >
                  <option value="new">New Species</option>
                  <option value="main">Doozian Forms</option>
                </select>
                <button type="button" class="ml-1 cursor-pointer text-white/80 underline hover:text-white" title="Official Pokémon and Mega Evolutions that weren't in Ultra Sun & Ultra Moon" onClick={() => { setDoozState(0); setAddOnly(true); parentRef?.scrollTo({ top: 0 }); }}>
                  New Additions
                </button>
              </label>
            </Show>
            <Show when={megaOnly()}>
              <button type="button" class="mx-auto cursor-pointer text-xs font-normal text-white/80 underline hover:text-white" onClick={() => setHideBase(!hideBase())}>
                {hideBase() ? "Base forms hidden (click to show)" : "Base forms shown (click to hide)"}
              </button>
            </Show>
            <Show when={itemView()}>
              <div class="mt-0.5 flex items-center justify-center gap-1 text-[11px] font-normal">
                <button
                  type="button"
                  class={cn("cursor-pointer rounded border px-1", itemsOnly() && "dz-filter-on font-bold")}
                  title="Fold every item's Pokémon away (each item's arrow still opens it)"
                  onClick={() => { setItemsOnly(!itemsOnly()); setItemFlip({}); }}
                >
                  {itemsOnly() ? "Only items ✓" : "Show only items"}
                </button>
                <span class="text-white/60">Items:</span>
                <For each={[["featured", "Featured"], ["most", "Most holders"], ["fewest", "Fewest holders"], ["az", "A-Z"]] as const}>
                  {([v, l]) => (
                    <button
                      type="button"
                      class={cn("cursor-pointer rounded border px-1", itemSort() === v && "dz-filter-on font-bold")}
                      title={v === "featured" ? "Type boosters, weather rocks, seeds... first, then dex order" : v === "az" ? "By item name" : "By how many evolution lines hold it"}
                      onClick={() => setItemSort(v)}
                    >
                      {l}
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </div>
        </div>
      </div>

      <Show when={openMove()}>
        <div class="relative min-h-0 flex-auto">
          <LearnsMove move={openMove()} close={() => setOpenMove("")} datasetId={datasetId()!} />
        </div>
      </Show>
      <div
        ref={(el) => (parentRef = el)}
        class={cn("flex-auto overflow-auto", groupedAndSorted().length > 0 && "border-t", openMove() && "hidden")}
      >
        <RowVirtualizer virtualizer={virtualizer} items={groupedAndSorted()}>
          {(d) =>
            d.type === "item" ? (
              <div class="relative h-full" style={{ "padding-top": (d as any).famStart ? `${FAM_GAP}px` : undefined }}>
                <Show when={(d as any).famStart}>
                  <div
                    class="dz-family-gap pointer-events-none absolute top-0 right-0 left-0"
                    style={{ height: `${FAM_GAP}px`, "z-index": 45 }}
                  />
                </Show>
                <Pokemon data={d.data} datasetId={props.datasetId} sheetId={sheetId()!} noLine={lineEnds().has(d) || lineBox().bottom.has(d)}
                  onAbility={(a) => { setAbilityFilter((l) => put(l, a, (x) => !x, (x) => x === a)); parentRef?.scrollTo({ top: 0 }); }} />
                <LineSides d={d} gap={(d as any).famStart} />
              </div>
            ) : d.type === "evocard" ? (
              <div class="relative h-full" style={{ "padding-top": d.famStart ? `${FAM_GAP}px` : undefined }}>
                <Show when={d.famStart}>
                  <div class="dz-family-gap pointer-events-none absolute top-0 right-0 left-0" style={{ height: `${FAM_GAP}px`, "z-index": 45 }} />
                </Show>
                <LineSides d={d} gap={d.famStart} />
                <button
                  type="button"
                  class={cn("dz-evocard relative flex h-full w-full cursor-pointer flex-col items-center px-1 pt-1 text-center hover:bg-white/5", !lineEnds().has(d) && !lineBox().bottom.has(d) && "border-b")}
                  title={d.open ? "Fold this line away" : "Show this line in full"}
                  onClick={() => setCardOpen((m) => ({ ...m, [d.key]: !d.open }))}
                >
                  <div class="absolute top-1 right-2 text-[13px] text-sky-300">{d.open ? "▾" : "▸"}</div>
                  <div class="h-[17px] flex-none leading-[17px] font-bold whitespace-nowrap"
                    style={{ "font-size": `min(13px, ${((listW() || 340) - 40) / (d.title.length * 0.66 + (d.split ? 8.5 : 0))}px)` }}>{d.title}{d.split && <span class="text-[0.85em] font-normal text-white/60 italic"> (Split Evolution)</span>}</div>
                  <div class="w-full flex-none px-[7px] text-[11px] leading-[1.2] font-normal text-balance text-white/80">
                    <For each={markNote(d.note, d.marks)}>{(x) => <span class={x.c}>{x.t}</span>}</For>
                  </div>
                  <div class="mt-auto flex w-full flex-none flex-col pb-[3px]">
                    <CardSprites family={d.family} mons={d.mons} width={listW() || 340} />
                  </div>
                </button>
              </div>
            ) : d.type === "forms" ? (
              <button
                type="button"
                class={cn("relative flex h-full w-full cursor-pointer flex-col text-white/80 hover:bg-white/5 hover:text-white", !lineEnds().has(d) && !lineBox().bottom.has(d) && "border-b")}
                onClick={() => setFormsFlip((m) => ({ ...m, [d.species]: !d.open }))}
              >
                <LineSides d={d} />
                <div class="flex w-full flex-none items-center justify-center text-[13px] font-bold" style={{ height: `${FORMS_H}px` }}>
                  {d.open ? `▴ Hide the other ${d.species} forms`
                    : FORMS_TEXT[d.species] ? <span class="whitespace-nowrap">▾ {FORMS_TEXT[d.species]}</span>
                    : FORMS_LABEL[d.species] ? <span class="whitespace-nowrap">▾ {FORMS_LABEL[d.species]} <span class="text-[11px] font-semibold text-sky-300">(Click to show all)</span></span>
                    : `▾ Show ${d.n} more ${d.species} form${d.n === 1 ? "" : "s"}`}
                </div>
                {/* folded: every hidden form's minisprite, evenly spaced, each sized to fit its share of the row */}
                <Show when={!d.open}>
                  <div
                    class={cn("flex w-full min-h-0 flex-auto px-1 pb-1", FORM_GRID[d.species] && "flex-wrap content-start justify-center")}
                  >
                    <For each={d.mons}>
                      {(p) => {
                        const [top, bottom] = (p as any).spriteY ?? [0, 30];
                        const w = (p as any).spriteW ?? 40, h = bottom - top;
                        return (
                          <div
                            class={cn("flex min-w-0 flex-none items-end justify-center [container-type:size]", !FORM_GRID[d.species] && "h-full flex-[1_1_0]")}
                            style={FORM_GRID[d.species] ? { width: `${100 / FORM_GRID[d.species]!}%`, height: `${FORM_GRID_ROW_H}px` } : undefined}
                            title={p.name}
                          >
                            <div
                              class="-scale-x-100"
                              style={{
                                width: `min(100cqw, ${(miniScale(p) * 100 * w) / h}cqh)`,
                                "aspect-ratio": `${w} / ${h}`,
                                "background-image": `url(/calcsprites/${spriteFile(p)}.png)`,
                                "background-size": `100% ${(3000 / h).toFixed(3)}%`,
                                "background-position": `0 ${h < 30 ? ((100 * top) / (30 - h)).toFixed(3) : 0}%`,
                                "background-repeat": "no-repeat",
                                "image-rendering": "pixelated",
                              }}
                            />
                          </div>
                        );
                      }}
                    </For>
                  </div>
                </Show>
              </button>
            ) : d.type === "seasons" ? (
              <div
                class={cn("relative flex h-full w-full flex-col text-white/80", !lineEnds().has(d) && !lineBox().bottom.has(d) && "border-b")}
                title="Deerling / Sawsbuck: Spring, Winter, Autumn"
              >
                <LineSides d={d} />
                <div
                  class="flex w-full flex-none items-center justify-center overflow-hidden px-2 text-center text-[13px] leading-tight font-normal text-balance text-white"
                  style={{ height: `${SEASONS_TEXT_H}px` }}
                >
                  {SEASONS_TEXT}
                </div>
                <div class="flex w-full min-h-0 flex-auto items-end justify-evenly px-2 pb-1" style={{ height: `${SEASONS_STRIP_H}px` }}>
                  <For each={SEASONS}>
                    {(s) => (
                      <div class="flex h-full flex-none items-end" title={s[0]!.toUpperCase() + s.slice(1)}>
                        <For each={["deerling", "sawsbuck"]}>
                          {(sp) => (
                            <div
                              class="h-[56px] w-[58px] -scale-x-100"
                              style={{
                                "background-image": `url(/calcsprites/${sp}${s}.png)`,
                                "background-size": "contain",
                                "background-position": "center bottom",
                                "background-repeat": "no-repeat",
                                "image-rendering": "pixelated",
                              }}
                            />
                          )}
                        </For>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            ) : d.type === "evonote" && EVO_NOTES[d.note]!.mons.length === 1 ? (
              <div
                class={cn("relative flex h-full w-full cursor-pointer items-center justify-center gap-1 pr-4 pl-1", !lineEnds().has(d) && !lineBox().bottom.has(d) && "border-b")}
                style={{ "container-type": "inline-size" }}
                onClick={() => setNoteOpen((o) => ({ ...o, [d.note]: !o[d.note] }))}
                title="Click: show / hide its data"
              >
                <LineSides d={d} />
                <div class="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-[13px] text-sky-300">{noteOpen()[d.note] ? "▾" : "▸"}</div>
                <div
                  class="h-[32px] w-[32px] flex-none -scale-x-100"
                  title={(Object.values(pokedex() ?? {}).find((p) => nameToId(p.name) === EVO_NOTES[d.note]!.mons[0]) as any)?.name}
                  style={{
                    "background-image": `url(/calcsprites/${EVO_NOTES[d.note]!.mons[0]}.png)`,
                    "background-size": "contain",
                    "background-position": "center",
                    "background-repeat": "no-repeat",
                    "image-rendering": "pixelated",
                  }}
                />
                {/* shrinks just enough for the whole line to fit the sidebar's width */}
                <div
                  class="min-w-0 truncate leading-tight font-normal text-white"
                  style={{ "font-size": `min(12.5px, calc((100cqw - 40px) / ${(EVO_NOTES[d.note]!.text.length * 0.52).toFixed(1)}))` }}
                >{EVO_NOTES[d.note]!.text}</div>
              </div>
            ) : d.type === "evonote" ? (
              <div
                class={cn("relative flex h-full w-full cursor-pointer flex-col text-white/80", !lineEnds().has(d) && !lineBox().bottom.has(d) && "border-b")}
                onClick={() => setNoteOpen((o) => ({ ...o, [d.note]: !o[d.note] }))}
                title="Click: show / hide their data"
              >
                <LineSides d={d} />
                <div class="pointer-events-none absolute top-1.5 right-1.5 text-[13px] text-sky-300">{noteOpen()[d.note] ? "▾" : "▸"}</div>
                <div
                  class="flex w-full flex-none items-center justify-center overflow-hidden px-2 text-center text-[13px] leading-tight font-normal text-balance text-white"
                  style={{ height: `${SEASONS_TEXT_H}px` }}
                >
                  {EVO_NOTES[d.note]!.text}
                </div>
                <div class="flex w-full min-h-0 flex-auto items-end justify-evenly px-2 pb-1" style={{ height: `${SEASONS_STRIP_H}px` }}>
                  <For each={EVO_NOTES[d.note]!.mons}>
                    {(m) => (
                      <div
                        class="h-[56px] w-[58px] min-w-0 flex-shrink -scale-x-100"
                        title={(Object.values(pokedex() ?? {}).find((p) => nameToId(p.name) === m) as any)?.name ?? m}
                        style={{
                          "background-image": `url(/calcsprites/${m}.png)`,
                          "background-size": "contain",
                          "background-position": "center bottom",
                          "background-repeat": "no-repeat",
                          "image-rendering": "pixelated",
                        }}
                      />
                    )}
                  </For>
                </div>
              </div>
            ) : d.type === "abhead" ? (
              <button type="button" class="block h-full w-full cursor-pointer border-b px-2 pt-1 text-left hover:bg-white/10" title="See its Pokémon and the moves it affects"
                onClick={() => { setSearchText(""); setAbilityFilter([d.name, "", ""]); parentRef?.scrollTo({ top: 0 }); }}>
                <div class="flex items-baseline gap-2 text-[13px] leading-[16px]"><b class="min-w-0 flex-1 truncate">{d.name}</b><span class="flex-none text-[11px] text-white/70">{d.count}</span></div>
                <div class="text-[11px] leading-[1.2] text-white/80">{d.desc}</div>
                <Show when={d.note}><div class="text-[11px] leading-[1.2] text-white/60 italic">{d.note}</div></Show>
              </button>
            ) : d.type === "itemhead" ? (
              <div class="relative h-full" style={{ "padding-top": gapStarts().has(d) ? `${FAM_GAP}px` : undefined }}>
              <Show when={gapStarts().has(d)}>
                <div class="dz-family-gap pointer-events-none absolute top-0 right-0 left-0" style={{ height: `${FAM_GAP}px`, "z-index": 45 }} />
              </Show>
              <LineSides d={d} gap={gapStarts().has(d)} />
              <div class={cn("dz-itemhead dz-has-x relative flex h-full items-center gap-2 px-1", !lineEnds().has(d) && !lineBox().bottom.has(d) && "border-b")}>
                <Show when={itemPick() === d.name}><CardX inside what={d.name} drop={() => { setItemPick(""); parentRef?.scrollTo({ top: 0 }); }} /></Show>
                <button
                  type="button"
                  class="flex h-full w-5 flex-none cursor-pointer flex-col items-center justify-center text-[12px] text-white/70 hover:text-white"
                  title={d.pick ? "See the Pokémon it's made for" : d.open ? "Hide this item's Pokémon" : "Show this item's Pokémon"}
                  onClick={() => d.pick ? (setSearchText(""), setItemMode(""), setItemPick(d.name), setFiltersOpen(true), parentRef?.scrollTo({ top: 0 })) : setItemFlip((m) => ({ ...m, [d.name]: !d.open }))}
                >
                  <span>{d.pick ? "▸" : !d.n ? "" : d.open ? "▾" : "▸"}</span>
                  <span class={d.total && d.n > 9 && d.n !== d.total ? "text-[7.5px]" : "text-[9px]"}>{d.total && d.n !== d.total ? `${d.n}/${d.total}` : d.n || ""}</span>
                </button>
                <div
                  class="h-[72px] w-[72px] flex-none bg-contain bg-center bg-no-repeat"
                  style={{ "background-image": d.icon ? `url(${d.icon})` : undefined, "image-rendering": "pixelated" }}
                  title={d.name}
                />
                <div class="min-w-0 flex-auto">
                  <div class="text-[13px] leading-tight font-bold">
                    {d.name}
                  </div>
                  <Show when={(d as any).how}>
                    <div class="truncate text-[11px] leading-[1.2] italic">{(d as any).how}</div>
                  </Show>
                  <div class="dz-itemdesc text-[11px] leading-[1.2] text-white/80" style={{ "text-wrap": descExtra(d.desc) ? "balance" : undefined }}><span class="dz-any">{cutAny(d.name, d.desc)[0]}</span><For each={hiddenNameParts(cutAny(d.name, d.desc)[1])}>{(x) => (x.name ? <b class="font-extrabold text-white">{x.t}</b> : x.t)}</For></div>
                  <Show when={itemInfo()?.[d.name]?.fling}>
                    <div class="text-[11px] leading-[1.2] text-white/80"><b class="text-white">Fling:</b> {itemInfo()?.[d.name]?.fling}</div>
                  </Show>
                  <Show when={d.loc}>
                    <div class="truncate text-[11px] leading-[1.25] text-white/60"><b>Location:</b> {d.loc}</div>
                  </Show>
                </div>
              </div>
              </div>
            ) : (
              <Show when={(d as any).fold} fallback={
              <div class="flex h-full flex-col items-center justify-center border-b px-1 text-center leading-tight">
                <div class="text-xs font-bold">{d.label}</div>
                <Show when={d.sub}>
                  <div class="text-xs text-white/75">
                    {d.sub}
                    <Show when={d.expand}>
                      {" · "}
                      <button type="button" class="cursor-pointer font-semibold text-sky-300 hover:underline" onClick={() => { setAllOpen(!allOpen()); setCardOpen({}); }}>
                        {allOpen() ? "▾ collapse all" : "▸ expand all"}
                      </button>
                    </Show>
                  </div>
                </Show>
              </div>}>
                {(fold: () => { open: boolean; mons: PokemonData[]; key?: string }) => (
                  <button
                    type="button"
                    class="flex h-full w-full cursor-pointer flex-col items-center border-b px-1 pt-0.5 text-center leading-tight hover:bg-white/5"
                    title={fold().key ? (fold().open ? "Fold this group away" : "Show this group in full") : fold().open ? "Fold the new Pokémon away" : "Show the new Pokémon"}
                    onClick={() => { const k = fold().key; if (k) setCritOpen((m) => ({ ...m, [k]: !fold().open })); else setNewOpen(!fold().open); }}
                  >
                    <div class="text-xs font-bold">
                      {fold().open ? "▾" : "▸"} {d.label} <span class="font-normal text-white/60">({fold().mons.length})</span>
                      <Show when={!fold().open}>
                        {" "}<span class="text-[11px] font-semibold text-sky-300">(click to view them all)</span>
                      </Show>
                    </div>
                    <Show when={d.sub}>
                      <div class="text-xs text-white/75">{d.sub}</div>
                    </Show>
                    <Show when={!fold().open}>
                      <div class="mt-1 flex w-full flex-wrap content-start justify-center">
                        <For each={fold().mons}>
                          {(p) => (
                            <div class="min-w-0 flex-none" style={{ width: `${100 / NEW_GRID_COLS}%`, height: `${FORM_GRID_ROW_H}px` }} title={p.name}>
                              <MiniSprite p={p} />
                            </div>
                          )}
                        </For>
                      </div>
                    </Show>
                  </button>
                )}
              </Show>
            )
          }
        </RowVirtualizer>
      </div>
    </>
  );
};

function Checkbox(props: JSX.InputHTMLAttributes<HTMLInputElement>) {
  const [local, rest] = splitProps(props, ["class"]);

  return (
    <input
      type="checkbox"
      class={clsx(
        "h-4 w-4 flex-none cursor-pointer appearance-none self-center rounded-xs border border-white",
        "flex items-center justify-center",
        "bg-red-500 before:content-['✕']",
        "checked:bg-green-500 checked:text-black checked:before:content-['✓']",
        local.class,
      )}
      {...rest}
    />
  );
}
