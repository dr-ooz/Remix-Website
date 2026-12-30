import { PILL, RESULT, openTypeWindow, wantedType } from "@/utils/typeWindow";
import { CHART_TYPES, useCalcData, useTypeChanges } from "@/utils/calcData";
import { PUBLIC_VIEW } from "@/utils/reveals";
const COLOURS = {
  8: "#4adaff",
  4: "#73D216",
  3: "#4E9A06", // bad
  2: "#4E9A06",
  1.5: "#4E9A06", // bad
  // neutral: the sidebar background, nudged slightly lighter (dark mode) / darker (light mode)
  1: "color-mix(in srgb, var(--color-white) 13%, var(--color-black))", // Remix: lighter so 0x (solid black) stands out
  0.5: "#A40000",
  0.25: "#7C0000",
  0.125: "#3d0a00",
  0: "#000",
};

// 2, 0.5, 0.25 ... snapped (as tools/build_sidebar_calc.js does); odd values (Filter's 0.75) kept
const snap = (x: number) => {
  if (!(x > 0)) return 0;
  const l = Math.log2(x), r = Math.round(l);
  return Math.abs(l - r) < 0.06 ? Math.pow(2, r) : Math.round(x * 100) / 100;
};

export const ScreenTypeChart = () => {
  const datasetId = useDatasetId();
  const dataset = createMemo(() => {
    const id = datasetId();
    return DATASET_IDS.find((d) => d.value === id);
  });
  const pokedex = usePokedex();

  // what Remix changed in the type chart (remix-data/type_chart_changes.json, with Dooz's reasons)
  const typeChanges = useTypeChanges();
  // open until somebody closes it (remembered)
  const [changesOpen, setChangesOpenRaw] = createSignal((() => { try { return localStorage.getItem("dzTypeChanges") !== "0"; } catch { return true; } })());
  const setChangesOpen = (v: boolean) => { setChangesOpenRaw(v); try { localStorage.setItem("dzTypeChanges", v ? "1" : "0"); } catch { /* private mode */ } };

  // the window's Bug button: fold the short version away (not remembered), so the move list has room
  createEffect(() => { if (wantedType()) setChangesOpenRaw(false); });

  const [opt] = useOPT()!;

  const pokemonNames = createMemo(() => {
    const px = pokedex();
    if (!px) return [];
    return Object.values(px)
      .map((p) => p.name)
      .toSorted();
  });
  const [pokemon, setPokemon] = createSignal("");

  onMount(() => {
    const o = opt();
    if (o) setPokemon(o);
  });

  // the Pokemon's own types (fixed), its signature items that change matchups, and its abilities that do
  const mon = createMemo(() => {
    const px = pokedex();
    return (px && pokemon() && px[nameToId(pokemon())]) || null;
  });
  const typesFilter = () => {
    const p = mon();
    return p ? [p.types[0] ?? "", p.types[1] ?? ""] : ["", ""];
  };
  // the calc's own charts for this Pokemon (tools/build_sidebar_calc.js): "ability|item" -> multipliers
  const calcData = useCalcData();
  const charts = createMemo(() => (mon() && calcData()?.charts[nameToId(mon()!.name)]) || null);
  // its signature items / abilities that change a matchup (per the calc), then the abilities that only stop certain
  // moves (marked *)
  const monItems = createMemo(() => {
    const c = charts();
    const names = [...new Set((((mon() as any)?.typeItems ?? []) as { name: string }[]).map((i) => i.name))];
    // an item only counts when it changes something the same ability (or none) does not already do, like in the calc
    const row = (k: string) => String(c?.[k] ?? c?.["|"]);
    return c ? names.filter((n) => ["", ...mon()!.abilities].some((a) => (a + "|" + n) in c && row(a + "|" + n) !== row(a + "|"))).map((name) => ({ name })) : [];
  });
  // an ability changes the chart when it differs from the same item without it (not just because of the item)
  const changesChart = (a: string) => {
    const c = charts();
    if (!c) return false;
    const same = (x?: number[], y?: number[]) => (x ?? c["|"]!).every((v, i) => v === (y ?? c["|"]!)[i]);
    return ["", ...monItems().map((i) => i.name)].some((it) => !same(c[a + "|" + it], c["|" + it]));
  };
  const monAbilities = createMemo(() => {
    const c = charts(), p = mon();
    if (!p) return [] as string[];
    const chart = p.abilities.filter((a) => a && changesChart(a));
    const notes = p.abilities.filter((a) => a && ABILITY_NOTES[a] && !chart.includes(a));
    return [...chart, ...notes];
  });
  // its abilities that really change the chart (not the starred ones); with 2+ the chart can show them all at once
  const chartAbilities = createMemo(() => monAbilities().filter(changesChart));
  const ALL = "*all";
  const showAll = () => abilityFilter() === ALL;
  const [abilityFilter, setAbilityFilter] = createSignal("");
  const [itemFilter, setItemFilter] = createSignal("");
  // a new Pokemon: its first chart-changing ability (else its first starred one), and its item
  createEffect(on([mon, charts], () => {
    const d = dataset();
    const ab = monAbilities();
    setAbilityFilter(chartAbilities().length > 1 ? ALL : ab.find((a) => charts()?.[a + "|"]) ?? ab.find(changesChart) ?? ab[0] ?? "");
    setItemFilter(monItems()[0]?.name ?? "");
  }));

  const abilityOptions = createMemo<Option[]>(() => [
    { label: "(Ability)", value: "" },
    ...(chartAbilities().length > 1 ? [{ label: chartAbilities().length === 2 ? "Both abilities" : "All abilities", value: ALL }] : []),
    ...monAbilities().map((a) => ({ label: ABILITY_NOTES[a] && !changesChart(a) ? a + "*" : a, value: a })),
  ]);
  const itemOptions = createMemo<Option[]>(() => [
    { label: "(Item)", value: "" },
    ...monItems().map((i) => ({ label: i.name, value: i.name })),
  ]);
  const note = () => ABILITY_NOTES[abilityFilter()] ?? "";
  // the abilities the chart is showing (all of them, or the one picked)
  const shownAbilities = () => (showAll() ? chartAbilities() : abilityFilter() ? [abilityFilter()] : []);
  // which of the shown abilities change this type's matchup (with the chosen item)
  const changers = (type: string) => {
    const c = charts(), i = CHART_TYPES.indexOf(type as any), it = itemFilter();
    if (!c || i < 0) return shownAbilities();
    const noAb = c["|" + it] ?? c["|"]!;
    return shownAbilities().filter((a) => (c[a + "|" + it] ?? noAb)[i] !== noAb[i]);
  };

  // the chart: the calc's value for the chosen ability + item; [value, changed by the ability / item]
  const matchUps = createMemo(() => {
    const c = charts();
    const o: Record<string, [number, boolean]> = {};
    if (!c) return o;
    const base = c["|"]!;
    const it = itemFilter();
    let cur = c[abilityFilter() + "|" + it] ?? base;
    if (showAll()) {
      // every ability's own change (vs the same item without it) stacked: Thick Fat's 0.5 and Sap Sipper's 0 together
      const noAb = c["|" + it] ?? base;
      cur = noAb.map((v, i) => {
        if (!v) return v;
        let x = v;
        for (const a of chartAbilities()) x *= (c[a + "|" + it] ?? noAb)[i]! / v;
        return snap(x);
      });
    }
    CHART_TYPES.forEach((t, i) => { o[t] = [cur[i]!, cur[i] !== base[i]]; });
    return o;
  });

  // Same order as the calc's type chart: biggest weakness first, then neutral, then resists (mild to strong),
  // immunities last; inside a group the ones the ability / item changed come first, then the normal type order.
  const sortedTypes = createMemo(() => {
    const m = matchUps();
    return TYPES.slice(1)
      .map((t, i) => ({ t, i, x: m[t.value]?.[0] ?? 1, f: m[t.value]?.[1] ? 1 : 0 }))
      .sort((a, b) => b.x - a.x || b.f - a.f || a.i - b.i)
      .map((o) => o.t);
  });

  return (
    <>
      <div class="flex flex-col gap-1 p-1">
        <Select
          options={[
            { label: "(Pokémon)", value: "" },
            ...(pokemonNames().map((a) => ({ label: a, value: a })) ?? []),
          ]}
          value={pokemon()}
          oninput={(e) => setPokemon(e.currentTarget.value)}
        />

        <Show when={mon()}>
          <div class="flex h-6 gap-1">
            <For each={mon()!.types}>
              {(t) => (
                <div
                  class="flex flex-1 items-center justify-center overflow-hidden rounded-xs border text-sm font-bold"
                  style={{ background: `color-mix(in srgb, ${TYPE_COLOURS[t] ?? "#999"} var(--dz-info-mix), var(--dz-mix-base))` }}
                >
                  {t}
                </div>
              )}
            </For>
          </div>
        </Show>

        <div class="flex gap-1">
          <Select
            options={abilityOptions()}
            value={abilityFilter()}
            oninput={(e) => setAbilityFilter(e.currentTarget.value)}
          />

          <Select
            options={itemOptions()}
            value={itemFilter()}
            oninput={(e) => setItemFilter(e.currentTarget.value)}
          />
        </div>
        <Show when={showAll()}>
          <div class="text-center text-xs font-bold text-white/80">Showing {chartAbilities().length === 2 ? "both" : "all"}: {chartAbilities().join(" + ")}</div>
        </Show>
        <Show when={note()}>
          <div class="text-center text-xs text-white/70 italic">* {abilityFilter()}: {note()} (not shown in the chart)</div>
        </Show>

        <div class="grid grid-cols-9 gap-1">
          <For each={sortedTypes()}>
            {(t) => {
              const v = () => matchUps()[t.value]?.[0] ?? 1;
              const f = () => matchUps()[t.value]?.[1] ?? false;
              return (
                <div
                  class={cn("flex aspect-2/3 flex-col overflow-hidden rounded-xs border", f() && "dz-tc-from")}
                  title={f() ? `${t.value}: changed by ${[...changers(t.value), itemFilter()].filter(Boolean).join(" / ")}` : undefined}
                >
                  <div class="flex-1 border-b">
                    <Type type={t.value} />
                  </div>
                  <div
                    class="flex flex-1 items-center justify-center text-xs font-bold"
                    style={{
                      background: COLOURS[v() as keyof typeof COLOURS],
                      color: { 0: "#f44", 1: "color-mix(in srgb, var(--color-white) 70%, var(--color-black))" }[v()],
                    }}
                  >
                    {v()}
                    {f() && <span class="dz-tc-star">*</span>}
                  </div>
                </div>
              );
            }}
          </For>
        </div>

        <Show when={typeChanges()?.text}>
          {(t) => (
            <Show
              when={changesOpen()}
              fallback={
                <button type="button" class="cursor-pointer rounded border border-[#d9bcff] bg-[#8a4fd0] px-1 py-0.5 text-[12.5px] leading-tight font-bold text-white hover:bg-[#9d63e2]" onClick={() => setChangesOpen(true)}>
                  ▸ See the type chart changes
                </button>
              }
            >
              <div class="relative flex flex-col overflow-hidden rounded-md border border-[#8a5ab8] bg-[#19171d] text-[12.5px] leading-snug">
                <button type="button" class="absolute top-0.5 right-0.5 z-10 h-6 w-6 cursor-pointer rounded text-[14px] font-bold text-white hover:bg-[#8a4fd0]" title="Hide the type chart changes" aria-label="Hide the type chart changes" onClick={() => setChangesOpen(false)}>✕</button>
                <div class="overflow-y-auto" style={{ "max-height": "max(120px, min(42vh, 100vh - 620px))" }}>
                  <div class="py-1.5 pr-8 pl-2.5">{t().topShort}</div>
                  <For each={t().rows}>
                    {(r) => (
                      <div class="border-t border-[#35313c] py-1.5 pr-2 pl-3" style={{ "box-shadow": `inset 6px 0 ${RESULT(r.now).bg}` }}>
                        <div class="flex flex-wrap items-center gap-1">
                          <span style={PILL(r.attack)}>{r.attack}</span>
                          <span class="mx-0.5 text-[16px] leading-none">➜</span>
                          <For each={r.defend}>{(d) => <span style={PILL(d)}>{d}</span>}</For>
                        </div>
                        <div class="mt-1.5 flex items-center gap-2.5">
                          <span class="w-[118px] flex-none rounded border border-white/20 px-1 py-0.5 text-center text-[11px] leading-tight text-white" style={{ background: RESULT(r.now).bg }}>
                            <b class="block text-[15px] leading-tight">{r.now}x</b>
                            {RESULT(r.now).label}
                          </span>
                          <span class="min-w-0 flex-1">{r.short}</span>
                        </div>
                      </div>
                    )}
                  </For>
                </div>
                <button type="button" class="m-1.5 cursor-pointer rounded border border-[#d9bcff] bg-[#8a4fd0] px-2 py-1.5 text-[13.5px] leading-tight font-bold text-white hover:bg-[#9d63e2]" onClick={() => openTypeWindow(t())}>
                  Learn more about why I changed these
                </button>
              </div>
            </Show>
          )}
        </Show>
      </div>
    </>
  );
};
