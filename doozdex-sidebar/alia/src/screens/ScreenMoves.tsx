import { createVirtualizer } from "@tanstack/solid-virtual";
import clsx from "clsx";
import { PUBLIC_VIEW, isUnrevealed, revealCount } from "@/utils/reveals";
import { RARITY_TIERS, rarityTier, moveSpread, isExclusive } from "@/utils/rarity";
import { Star } from "@/components/Star";
import { wantedMove, setWantedMove } from "@/utils/wantedMove";
import { wantedType, setWantedType } from "@/utils/typeWindow";
import { useCalcData, useEffectCats, useMoveGroups } from "@/utils/calcData";

export type Order = "eff" | "a-z" | "num" | "pow" | "rare";

// Effect = the order moves first appear in the Move Guide's categories (Priority ... Misc. Status)
export const ORDERS: Option<Order>[] = [
  { label: "Effect", value: "eff" },
  { label: "A-Z", value: "a-z" },
  { label: "Index #", value: "num" },
  { label: "Power", value: "pow" },
  { label: "Rarity", value: "rare" },
];

export function ScreenMoves() {
  const datasetId = useDatasetId();
  const moves = useMoves();
  const pokedex = usePokedex();
  const [pinnedMoves, setPinnedMoves] = usePinnedMoves();
  const allowedMoves = createMemo(() => {
    const u = new Set<string>();
    const px = pokedex();
    if (!px) return u;

    for (const p of Object.values(px)) {
      for (const m of p.learntMoves) u.add(nameToId(m[0]));
    }
    // moves nobody learns right now (Steel Wingbeat, Thunder Wave, exclusive Z-Moves...) still show; only the generic
    // type Z-Moves (Breakneck Blitz ... Twinkle Tackle, 622-657) and Struggle don't
    const genericZ = (n: number) => n >= 622 && n <= 657;
    for (const m of Object.values(moves() ?? {})) if (!genericZ(m.num) && m.num !== 165) u.add(nameToId(m.name));

    return u;
  });

  const [searchFilter, setSearchFilter] = createSignal("");
  // the click menu on a move: {name, x, y} (in the list box's own coordinates)
  const [menu, setMenu] = createSignal<{ name: string; x: number; y: number } | null>(null);
  let listBox: HTMLDivElement | undefined;
  const togglePin = (name: string) =>
    setPinnedMoves((p) => {
      const next = new Set(p);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  // the MoveDex (move guide page): on that page, jump straight to the move; elsewhere, open the page at it
  const jumpToMoveDex = (name: string) => {
    setMenu(null);
    let top: any = window;
    try { top = window.top ?? window; void top.location.href; } catch { top = window; }
    if (typeof top.remixMoveGuideJump === "function") { top.remixMoveGuideJump(name); return; }
    top.location.href = new URL("moveguide.html#move=" + encodeURIComponent(name), top.location.href).href;
  };
  // Rarity: every move's tier (from the learnsets, live), most common first; tiers can be hidden (remembered)
  const spread = createMemo(() => { const pd = pokedex(); return pd ? moveSpread(pd) : null; });
  const tierOf = (name: string) => {
    const sp = spread();
    const o = sp?.byMove[nameToId(name)];
    return o && sp ? rarityTier(o.roots.size, o.mons, sp.all) : -1;
  };
  const [hiddenTiers, setHiddenTiersRaw] = createSignal<number[]>((() => { try { return JSON.parse(localStorage.getItem("dzHiddenTiers") || "[]"); } catch { return []; } })());
  const toggleTier = (i: number) => {
    const next = hiddenTiers().includes(i) ? hiddenTiers().filter((x) => x !== i) : [...hiddenTiers(), i];
    setHiddenTiersRaw(next);
    try { localStorage.setItem("dzHiddenTiers", JSON.stringify(next)); } catch { /* private mode */ }
  };
  // Power sorts by effective power, the way the AI sees it (fixed multi-hits x hits, 2-5 hits x3, always-crit x1.5)
  const calcData = useCalcData();
  const effPower = (m: MoveData) => calcData()?.movePower[nameToId(m.name)] ?? m.power;
  // Effect = a mini MoveDex: clicking Effect opens the directory of the guide's categories (click it again to come
  // back to it); picking one lists just that category's moves in guide order, "All moves" lists every move that way
  const effectCats = useEffectCats();
  // the groups the search knows on top of them: Two-Turn, Punching, Slicing... each with the words people type for it
  const moveGroups = useMoveGroups();
  const allGroups = createMemo(() => [
    ...(effectCats() ?? []).map((c) => ({ ...c, words: moveGroups()?.words[c.name] ?? [] })),
    ...(moveGroups()?.groups ?? []),
  ]);
  const [catsOpen, setCatsOpen] = createSignal(false);
  const [effectPick, setEffectPick] = createSignal("");
  const pickedCat = () => allGroups().find((c) => c.name === effectPick());
  const moveCatPos = createMemo(() => {
    const pos: Record<string, number> = {};
    let n = 0;
    const pc = pickedCat();
    for (const c of pc ? [pc] : effectCats() ?? []) for (const mid of c.moves) if (pos[mid] === undefined) pos[mid] = n++;
    return pos;
  });
  // Power, low to high: status moves can be hidden
  const [hideStatus, setHideStatus] = createSignal(true);
  const [typeFilter, setTypeFilter] = createSignal("");
  const [categoryFilter, setCategoryFilter] = createSignal("");

  // a move opened from the page around the sidebar: search it, with nothing else filtering
  createEffect(() => {
    const w = wantedMove();
    if (!w) return;
    setWantedMove(""); setTypeFilter(""); setCategoryFilter(""); setEffectPick(""); setCatsOpen(false); setSearchFilter(w);
  });

  // the search box's suggestions: types, then effects (MoveDex categories + Physical / Special / Status), then Pokemon
  // (picking a type / category sets that filter, an effect lists its moves, a Pokemon shows its learnset)
  const suggestions = createMemo(() => [
    ...TYPES.filter((t) => t.value).map((t) => ({ label: t.label, tag: "Type", kind: "type", value: t.value, rank: 0 })),
    ...allGroups().map((c) => ({ label: c.name, tag: "Effect", kind: "effect", value: c.name, rank: 1, words: c.words })),
    ...CATEGORIES.filter((c) => c.value).map((c) => ({ label: c.label, tag: "Category", kind: "category", value: c.value, rank: 1 })),
    ...Object.values(pokedex() ?? {}).map((p) => ({ label: p.name, tag: "Pokémon", kind: "pokemon", value: p.name, rank: 2 })),
  ]);
  const pickSuggestion = (s: any) => {
    if (s.kind === "pokemon") { setSearchFilter(s.value); return; }
    setSearchFilter("");
    if (s.kind === "type") setTypeFilter(s.value);
    else if (s.kind === "category") setCategoryFilter(s.value);
    else if (s.kind === "effect") { if (order() !== "eff") setOrder("eff"); setEffectPick(s.value); parentRef?.scrollTo({ top: 0 }); }
  };

  // The Pokemon whose learnset the search shows: exact name, else its old (game) name, else the
  // shortest name starting with what's typed ("bulba" -> Bulbasaur, "mime" -> Mime Jr.).
  const searchedPokemon = createMemo(() => {
    const sf = nameToId(searchFilter());
    const pd = pokedex();
    if (!sf || !pd) return undefined;
    if (pd[sf]) return pd[sf];
    const all = Object.entries(pd);
    const old = all.find(([, p]) => ((p as any).oldNames ?? []).some((o: string) => nameToId(o) === sf));
    return old?.[1]; // only a full name (typed or picked): "ste" lists Steel moves, not Steelix's learnset
  });

  // typing without a Pokemon: a move matches by its type (first), an effect keyword (its MoveDex category, or
  // Physical / Special / Status), or its own name; 0 / 1 / 2 = that order, -1 = no match
  const wordStarts = (label: string, q: string) => {
    // at the start of any word, over several words too ("ability changing", "fake out var")
    const flat = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join(" ");
    if (flat(q) && ` ${flat(label)}`.includes(` ${flat(q)}`)) return true;
    // written another way: "twoturn" / "two-turn" / "multihit"
    const w = flat(label).split(" "), k = flat(q).replace(/ /g, "");
    return k.length > 3 && w.some((_, i) => w.slice(i).join("").startsWith(k));
  };
  const keywordMoves = createMemo(() => {
    const q = searchFilter().trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const s = new Set<string>();
    if (q.length < 2) return s;
    for (const c of allGroups()) if (wordStarts(c.name, q) || (q.length > 2 && c.words.some((w) => wordStarts(w, q)))) c.moves.forEach((m) => s.add(m));
    return s;
  });
  // the typed effect's moves in the guide's order ("priority" -> the priority categories, top to bottom)
  const keywordPos = createMemo(() => new Map([...keywordMoves()].map((m, i) => [m, i] as const)));
  const searchRank = (m: MoveData) => {
    const sf = nameToId(searchFilter());
    if (!sf) return 0;
    if (nameToId(m.type).startsWith(sf)) return 0;
    const id = nameToId(m.name);
    if (keywordMoves().has(id) || (sf.length >= 2 && nameToId(m.category).startsWith(sf))) return 1;
    return id.includes(sf) ? 2 : -1;
  };

  const filtered = createMemo(() => {
    const mv = moves();
    if (!mv) return [];

    const pm = pinnedMoves();

    const sf = nameToId(searchFilter());
    const tf = typeFilter();
    const cf = categoryFilter();

    const p = searchedPokemon()?.learntMoves;

    const u = allowedMoves();

    return Object.values(mv).filter((m) => {
      const id = nameToId(m.name);
      if (!u.has(id)) return false;
      if (sf && (p ? !p.find((i) => nameToId(i[0]) === id) && !id.includes(sf) : searchRank(m) < 0)) return false;
      if (tf && m.type !== tf) return false;
      if (cf && m.category !== cf) return false;
      return true;
    });
  });

  // Effect (the MoveDex order) by default; the viewer's choice (and its direction) is remembered
  const saved = (() => { try { return JSON.parse(localStorage.getItem("dzMoveSort") || "null"); } catch { return null; } })();
  const [order, setOrderRaw] = createSignal<Order>(ORDERS.some((o) => o.value === saved?.o) ? saved.o : "eff");
  const [reversed, setReversedRaw] = createSignal<boolean>(!!saved?.r);
  const remember = () => { try { localStorage.setItem("dzMoveSort", JSON.stringify({ o: order(), r: reversed() })); } catch { /* private mode */ } };
  const setOrder = (o: Order) => { setOrderRaw(o); setReversedRaw(false); remember(); };
  const setReversed = (f: (p: boolean) => boolean) => { setReversedRaw(f); remember(); };
  // the type chart window's button: that type's moves, strongest first (the remembered sorting stays as it was)
  createEffect(() => {
    const t = wantedType();
    if (!t) return;
    setWantedType(""); setSearchFilter(""); setCategoryFilter(""); setEffectPick(""); setCatsOpen(false); setTypeFilter(t);
    setOrderRaw("pow"); setReversedRaw(false); parentRef?.scrollTo({ top: 0 });
  });

  const sorted = createMemo(() => {
    const or = order();
    const p = new Set(pinnedMoves());

    const pk = searchedPokemon()?.learntMoves;

    // Rarity: hidden tiers drop out
    const cp = moveCatPos();
    return filtered()
      .filter((m) => or !== "rare" || !hiddenTiers().includes(tierOf(m.name)))
      .filter((m) => or !== "eff" || !pickedCat() || cp[nameToId(m.name)] !== undefined)
      .filter((m) => !(or === "pow" && reversed() && hideStatus()) || effPower(m) > 0)
      .toSorted((a, b) => {
      const aPinned = p.has(a.name);
      if (aPinned !== p.has(b.name)) return aPinned ? -1 : 1;

      let i = 0;
      const ma = pk?.find((i) => nameToId(i[0]) === nameToId(a.name));
      const mb = pk?.find((i) => nameToId(i[0]) === nameToId(b.name));

      // the searched Pokemon's learnset first, in the order it learns them (level-up, then TMs...)
      if (ma && mb) return pk!.indexOf(ma) - pk!.indexOf(mb);
      if (ma) return -1;
      if (mb) return 1;
      // typed text: type matches, then effect keywords, then names
      if (!pk) { const q = nameToId(searchFilter()), ea = nameToId(a.name) === q, eb = nameToId(b.name) === q; if (ea !== eb) return ea ? -1 : 1; } // the move typed in full
      if (!pk) { const ra = searchRank(a), rb = searchRank(b); if (ra !== rb) return ra - rb;
        // an effect search lists its moves the way the guide does, not A-Z (Power / Rarity / Index still sort their own way)
        if (ra === 1 && (or === "a-z" || or === "eff")) {
          const ka = keywordPos().get(nameToId(a.name)) ?? 1e6, kb = keywordPos().get(nameToId(b.name)) ?? 1e6;
          if (ka !== kb) return (ka - kb) * (reversed() ? -1 : 1);
        } }

      switch (or) {
        case "a-z":
          i = a.name.localeCompare(b.name);
          break;
        case "num":
          i = a.num - b.num;
          break;
        case "pow":
          i = effPower(b) - effPower(a) || a.name.localeCompare(b.name);
          break;
        case "rare": {
          // tier (most common first), then inside a tier by the Remix dex order of its first learner
          const sp = spread();
          i = tierOf(a.name) - tierOf(b.name) ||
            (sp?.byMove[nameToId(a.name)]?.dex ?? 1e6) - (sp?.byMove[nameToId(b.name)]?.dex ?? 1e6) ||
            a.name.localeCompare(b.name);
          break;
        }
        case "eff": {
          // moves not in the guide go last, A-Z
          const ea = cp[nameToId(a.name)] ?? 1e6, eb = cp[nameToId(b.name)] ?? 1e6;
          i = ea - eb || a.name.localeCompare(b.name);
          break;
        }
      }
      return i * (reversed() ? -1 : 1);
    });
  });

  const [openMove, setOpenMove] = createSignal("");

  let parentRef: HTMLDivElement;

  const virtualizer = createVirtualizer({
    get count() {
      return sorted().length;
    },
    getScrollElement: () => parentRef,
    estimateSize: () => 71,
  });

  return (
    <>
      <div class="flex flex-col gap-1 p-1 pt-0">
        <Input
          class="flex-3"
          value={searchFilter()}
          oninput={(e) => setSearchFilter(e.currentTarget.value)}
          suggest={suggestions()}
          onPick={pickSuggestion}
          rankFirst
          max={10}
          placeholder="Search..."
        />

        <div class="flex gap-1">
          <Select
            options={TYPES.toSorted((a, b) => a.label.localeCompare(b.label))}
            value={typeFilter()}
            oninput={(e) => setTypeFilter(e.currentTarget.value)}
          />
          <Select
            options={CATEGORIES}
            value={categoryFilter()}
            oninput={(e) => setCategoryFilter(e.currentTarget.value)}
          />
        </div>

        <div class="flex gap-1">
          <For each={ORDERS}>
            {(o) => (
              <Button
                class={cn("flex-1 text-sm", order() === o.value && "dz-filter-on font-bold")}
                title={o.value === "eff" ? "Browse the MoveDex categories" : "Click again to reverse"}
                onclick={() => {
                  if (o.value === "eff") { if (order() !== "eff") setOrder("eff"); setCatsOpen(true); return; }
                  order() === o.value ? setReversed((prev) => !prev) : setOrder(o.value);
                }}
                oncontextmenu={(e) => {
                  if (o.value !== "eff") return;
                  e.preventDefault();
                  if (order() !== "eff") setOrder("eff");
                  setCatsOpen(true);
                }}
              >
                {o.label}
                {order() === o.value && o.value !== "eff" && <span class="text-[10px]"> {reversed() ? "▼" : "▲"}</span>}
              </Button>
            )}
          </For>
        </div>

        <Show when={order() === "eff"}>
          <button
            type="button"
            class="dz-filter-on flex cursor-pointer items-center justify-center gap-1 rounded border px-2 py-1 text-[13px]"
            onClick={() => setCatsOpen(true)}
          >
            <span class="text-white/70">Showing:</span>
            <b class="truncate">{pickedCat()?.name ?? "All moves, in MoveDex order"}</b>
            <span class="text-[11px] text-white/70">(change ▾)</span>
          </button>
        </Show>
        <Show when={order() === "pow" && reversed()}>
          <button
            type="button"
            class={cn("cursor-pointer rounded border px-2 py-0.5 text-[12px]", hideStatus() && "dz-filter-on font-bold")}
            onClick={() => setHideStatus(!hideStatus())}
          >
            {hideStatus() ? "Non-damaging moves hidden (click to show)" : "Non-damaging moves shown (click to hide)"}
          </button>
        </Show>

        <Show when={order() === "rare"}>
          <div class="flex flex-wrap gap-1" title="Click a tier to hide or show its moves">
            <For each={[...RARITY_TIERS.keys()]}>
              {(i) => (
                <button
                  type="button"
                  class={cn(
                    "flex-auto cursor-pointer rounded border px-1 text-[11px]",
                    hiddenTiers().includes(i) ? "line-through opacity-40" : "dz-filter-on",
                  )}
                  onClick={() => toggleTier(i)}
                >
                  {RARITY_TIERS[i]!.short}
                </button>
              )}
            </For>
          </div>
        </Show>
      </div>

      <div class="flex flex-col pb-1 text-center text-xs text-white/70 italic">
        <Show when={!document.documentElement.classList.contains("dz-m")} fallback={<><div>Tap a move to pin it, see who learns it or open it in the MoveDex</div><div class="not-italic"><Star size={14} /> Exclusive move</div></>}>
          <div>Click: options · Double-click: open in MoveDex</div>
          <div>Corner: pin · Right-click: who learns it</div>
          <div class="not-italic"><Star size={14} /> Exclusive move (hover the star to see who gets it)</div>
        </Show>
        {/* public view: learn counts only know the revealed Pokemon */}
        <Show when={PUBLIC_VIEW && revealCount(pokedex()).shown < revealCount(pokedex()).all}>
          <div class="px-2 text-amber-200/90 [text-wrap:balance]">
            {isUnrevealed(searchedPokemon())
              ? `${searchedPokemon()!.baseSpecies ?? searchedPokemon()!.name}'s moves are unrevealed for now.`
              : "Who learns a move and Rarity won't be fully accurate until every Pokémon's changes are revealed."}
          </div>
        </Show>
      </div>

      <div ref={listBox} class="relative flex flex-auto overflow-hidden border-t">
        <Show when={catsOpen()}>
          <div class="absolute inset-0 z-40 bg-black/80" onClick={() => setCatsOpen(false)}>
            <div class="absolute inset-3 flex flex-col rounded border bg-black shadow" onClick={(e) => e.stopPropagation()}>
              <div class="flex h-8 shrink-0 items-center border-b">
                <div class="flex-auto px-2 font-bold">MoveDex categories</div>
                <div onClick={() => setCatsOpen(false)} class="flex aspect-square h-full cursor-pointer items-center justify-center border-l">X</div>
              </div>
              <div class="px-2 py-1 text-[11px] text-white/60 italic">Pick a category to list its moves. Click Effect to come back here.</div>
              <div class="flex-auto overflow-auto">
                <For each={[{ name: "", moves: [] as string[] }, ...allGroups()]}>
                  {(c) => (
                    <button
                      type="button"
                      class={cn(
                        "flex w-full cursor-pointer items-center gap-1.5 border-b px-2 py-1 text-left text-[13px] hover:bg-white/10",
                        effectPick() === c.name && "dz-filter-on font-bold",
                      )}
                      onClick={() => { setEffectPick(c.name); setCatsOpen(false); parentRef?.scrollTo({ top: 0 }); }}
                    >
                      <span class="min-w-0 flex-auto truncate" title={c.name || "All moves"}>{c.name || "All moves (MoveDex order)"}</span>
                      <Show when={c.name}><span class="text-[11px] text-white/50">{c.moves.length}</span></Show>
                    </button>
                  )}
                </For>
              </div>
            </div>
          </div>
        </Show>
        <Show when={menu()}>
          {(m) => (
            <>
              <div class="absolute inset-0 z-20" onClick={() => setMenu(null)} onContextMenu={(e) => { e.preventDefault(); setMenu(null); }} />
              <div
                class="absolute z-30 flex min-w-48 flex-col overflow-hidden rounded border bg-black text-[13px] shadow-lg"
                style={{ left: `${m().x}px`, top: `${m().y}px` }}
              >
                <div class="border-b px-2.5 py-1 font-bold opacity-80">
                  {m().name}
                  <Show when={isExclusive(moves()?.[nameToId(m().name)])}>
                    <span class="ml-1.5 text-[11px] font-normal"><Star type={moves()?.[nameToId(m().name)]?.type} size={14} /> Exclusive</span>
                  </Show>
                </div>
                <button type="button" class="cursor-pointer px-2.5 py-1.5 text-left hover:bg-white/10" onClick={() => { const n = m().name; setMenu(null); setOpenMove(n); }}>
                  Show Pokémon that learn this move <span class="dz-mouse text-[11px] italic opacity-60">(or Right-Click)</span>
                </button>
                <button type="button" class="cursor-pointer px-2.5 py-1.5 text-left hover:bg-white/10" onClick={() => { const n = m().name; setMenu(null); togglePin(n); }}>
                  {pinnedMoves().has(m().name) ? "Unpin this move" : "Pin this move"}{" "}
                  <span class="text-[11px] italic opacity-60">(or the corner pin button)</span>
                </button>
                <button type="button" class="cursor-pointer px-2.5 py-1.5 text-left hover:bg-white/10" onClick={() => jumpToMoveDex(m().name)}>
                  Jump to MoveDex <span class="dz-mouse text-[11px] italic opacity-60">(or Double-Click)</span>
                </button>
              </div>
            </>
          )}
        </Show>
        <Show when={openMove()}>
          <LearnsMove move={openMove()} close={() => setOpenMove("")} datasetId={datasetId()!} />
        </Show>

        <div
          ref={(el) => (parentRef = el)}
          class={clsx("w-full flex-auto", openMove() ? "overflow-hidden" : "overflow-auto")}
        >
          <RowVirtualizer class="border-x" virtualizer={virtualizer} items={sorted()}>
            {(d) => (
              <Move
                data={d}
                pinUnpin={() => togglePin(d.name)}
                pinned={pinnedMoves().has(d.name)}
                open={() => { setMenu(null); setOpenMove(d.name); }}
                menu={(e) => {
                  if (!listBox) return;
                  const b = listBox.getBoundingClientRect();
                  const x = Math.max(4, Math.min(e.clientX - b.left, b.width - 200));
                  const y = Math.max(4, Math.min(e.clientY - b.top + 6, b.height - 120));
                  setMenu({ name: d.name, x, y });
                }}
                jump={() => jumpToMoveDex(d.name)}
              />
            )}
          </RowVirtualizer>
        </div>
      </div>
    </>
  );
}
