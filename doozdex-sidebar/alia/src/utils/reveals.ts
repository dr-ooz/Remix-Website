// Public view / dev view in the sidebar. The rules live in src/js/remix_view.js (RemixView), loaded by index.html before
// this; without it everything counts as unrevealed. maskPokedex runs where the dex is loaded (DataContext), so every
// search, filter, count and sort in the sidebar only ever sees the hidden version.
const V = (globalThis as any).RemixView as
  | { pub: boolean; state: (n: string) => string; masked: (n: string) => boolean; secret: (n: string) => boolean; itemMasked: (i: string) => boolean; itemTotal: (i: string) => number; itemIconHidden: (i: string) => boolean; itemText: (i: string, t: string) => string }
  | undefined;
export const PUBLIC_VIEW = V ? V.pub : true;
export const masked = (n: string) => (V ? V.masked(n) : true);
export const isSecret = (n: string) => !!V?.secret(n);
export const inProgress = (p: PokemonData) => V?.state(p.name) === "progress";
export const isUnrevealed = (p: any): boolean => !!p?.unrevealed;

// public view: the abilities / moves some unrevealed Pokemon will have (so a search can say so instead of coming up empty)
const hidAbilities = new Set<string>(), hidMoves = new Set<string>();
export const hiddenAbilities = () => [...hidAbilities];
export const hiddenMoves = () => [...hidMoves];
export const hiddenLearns = (move: string) => { const id = nameToId(move); return hiddenMoves().some((m) => nameToId(m) === id); };

export const maskPokedex = (pd: Record<string, PokemonData>): Record<string, PokemonData> => {
  if (!PUBLIC_VIEW) return pd;
  // secret Pokemon: "???" with nothing to recognise them by; links from their family point at the new name
  const secret = new Map<string, string>();
  for (const p of Object.values(pd)) if (V?.secret(p.name)) secret.set(p.name, "???-" + (secret.size + 1));
  const link = (n?: string) => (n && secret.get(n)) || n;
  hidAbilities.clear(); hidMoves.clear();
  const out: Record<string, PokemonData> = {};
  for (const [id, p] of Object.entries(pd)) {
    const x: any = { ...p };
    if (x.prevo) x.prevo = link(x.prevo);
    if (x.evos) x.evos = x.evos.map(link);
    // only THAT something unrevealed has it is kept, never which Pokemon (secret ones don't count at all)
    if (masked(p.name) && !secret.has(p.name) && !p.unusable) {
      for (const a of p.abilities) if (a) hidAbilities.add(a);
      for (const m of p.learntMoves) hidMoves.add(m[0]);
    }
    if (masked(p.name)) Object.assign(x, { unrevealed: true, baseStats: [0, 0, 0, 0, 0, 0], abilities: [], learntMoves: [], critItems: [], typeItems: [] });
    const s = secret.get(p.name);
    if (s) {
      out["secret" + s.slice(4)] = {
        num: 0, weight: 0, name: s, baseSpecies: "???", types: ["???"], baseStats: x.baseStats, abilities: [], learntMoves: [],
        prevo: x.prevo, evos: x.evos, family: x.family, dexOrder: x.dexOrder, unrevealed: true, secret: true,
      } as any;
    } else out[id] = x;
  }
  return out;
};

// signature items: hidden parts and names read "???" until their Pokemon are revealed
export const itemMasked = (item: string) => (V ? V.itemMasked(item) : true);
export const itemText = (item: string, text: string) => (V ? V.itemText(item, text) : "Unrevealed");
export const itemIconHidden = (item: string) => !!V?.itemIconHidden(item);
// splits an item's text so hidden Pokemon names ("???" after the invisible mark) can be bold, unlike hidden effects
export const hiddenNameParts = (text: string) => text.split(/(\u2063\?\?\?)/).map((t) => (t[0] === "\u2063" ? { name: true, t: "???" } : { name: false, t }));
// how many Pokemon hold it once everything is revealed ("2/4"); 0 in the dev view
export const itemTotal = (item: string) => V?.itemTotal(item) ?? 0;
// "143 of 900 Pokemon revealed"
export const revealCount = (pd: Record<string, PokemonData> | null) => {
  const all = Object.values(pd ?? {}).filter((p) => !p.unusable);
  return { shown: all.filter((p) => !isUnrevealed(p)).length, all: all.length };
};
// a Pokemon's minisprite (secret ones get a "?")
export const spriteFile = (p: PokemonData) => ((p as any).secret ? "../icons/secret" : nameToId(p.name));
