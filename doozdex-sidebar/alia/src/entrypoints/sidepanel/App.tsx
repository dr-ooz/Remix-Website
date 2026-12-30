import { setWantedMove, setWantedAbility } from "@/utils/wantedMove";
import { PUBLIC_VIEW, revealCount } from "@/utils/reveals";
import { useTypeChanges } from "@/utils/calcData";
import { openTypeWindow } from "@/utils/typeWindow";
import { createSignal, onMount, For, Switch, Match, Show } from "solid-js";

// tab labels, two lines each
const TAB_LINES: Record<string, string[]> = { pokedex: ["Pokémon,", "Abilities & Items"], moves: ["Moves &", "Type Chart"] };

// "How to use": what the sidebar does + the credit to Alia
const HelpPanel = (props: { onClose: () => void }) => {
  const H = (p: { t: string }) => <b class="mt-2 block text-[13px] text-[#c9a6ef]">{p.t}</b>;
  return (
    <div class="mx-1 mb-1 max-h-[60vh] shrink-0 overflow-auto rounded border-2 border-[#8a5ab8] bg-[#221d2a] p-2 text-xs leading-snug">
      <div class="flex items-center justify-between">
        <b class="text-sm text-[#c9a6ef]">How to use the DoozDex sidebar</b>
        <button class="cursor-pointer px-1 text-[#a59cb3]" onClick={() => props.onClose()}>✕</button>
      </div>
      {/* the short version; everything else is in the drop-down (Dooz) */}
      <ul class="ml-4 mt-1 list-disc">
        <li><b>Search anything</b>: Pokémon, types, abilities, moves, items.</li>
        <li><b>Click a Pokémon</b> to see all its changes.</li>
        <li><b>The buttons</b> filter the list. Click one again for the opposite.</li>
        <li><b>Moves & Type Chart</b>: what hits a Pokémon, and every move.</li>
      </ul>
      <details class="mt-2">
      <summary class="cursor-pointer select-none rounded border border-[#8a5ab8] bg-[#17141c] px-2 py-1 font-bold text-[#c9a6ef]">All the details</summary>
      <H t="Pokémon, Abilities & Items tab" />
      <ul class="ml-4 list-disc">
        <li><b>Search anything</b>: a Pokémon, type, ability, move, item or filter. Picking a type / ability / move from the suggestions adds it as a filter.</li>
        <li><b>Click a Pokémon</b> to see its full changes, learnset and type chart.</li>
        <li><b>Type</b> (up to 2, pick one twice for a pure type), <b>Abilities</b> (up to 3) and <b>Moves</b> (as many as you like): picks show as chips, ✕ removes one, click a move chip to switch between "learns it" and "doesn't learn it".</li>
        <li><b>New Pokémon</b>: click once for Dooz's new Pokémon and Doozian forms (you can choose which section comes first), again for the ones that aren't, again for unchanged designs, again to turn it off.</li>
        <li><b>Signature Item</b> and <b>Type Changed</b>: click for only those, again for only the ones without, again to turn off.</li>
        <li><b>New Evo Families</b>: whole evolution families that gained a new Pokémon.</li>
        <li><b>All Items</b> and <b>Buffed Items</b>: browse items. Type to search their names and effects, and click the arrow of a signature item to see its Pokémon.</li>
        <li><b>Search an ability</b> to see what it does and every move it affects.</li>
        <li><b>Sort</b> by dex order, A-Z or a stat (click again to reverse). Forms like Minior, Rotom or Castform fold into one row: click it to open them.</li>
        <li><b>Clear Filters</b> resets everything; <b>Hide filters</b> folds the filter area away.</li>
      </ul>
      <H t="Moves & Type Chart tab" />
      <ul class="ml-4 list-disc">
        <li><b>Type Chart</b>: pick a Pokémon (and an ability / item) to see what hits it; under it is what Remix changed in the chart, and why; abilities that change the chart can be shown together. ⇅ Swap puts the Move Search on top.</li>
        <li><b>Move Search</b>: type a type, an effect (Recoil, Priority, Setup...) or a move name; a Pokémon's full name lists its learnset.</li>
        <li>Click a move for options, double-click to open it in the MoveDex (again to jump to its next spot), the corner pins it, right-click shows who learns it.</li>
        <li><b>Effect</b> sorts by the MoveDex categories; <b>Rarity</b> by how many Pokémon learn a move (tiers can be hidden).</li>
      </ul>
      </details>
      <div class="mt-3 border-t border-[#8a5ab8]/50 pt-2 text-center [text-wrap:balance]">
        The basic sidebar functionality is built off of{" "}
        <a href="https://alicedcodes.github.io" target="_blank" rel="noopener" class="font-bold text-[#c9a6ef] underline">Alia</a>
        's original Pokémon/move search browser extension. Special thanks to them!{" "}
        <span class="text-[#ff6fb1]">♥</span> Everything else here, and the rest of the website, is by Dooz.
      </div>
    </div>
  );
};

const Layout = () => {
  const [inputValue, setInputValue] = createSignal(DATASET_IDS[0]!.value);
  const [updatingData, setUpdatingData] = createSignal(false);
  const [screen, setScreen] = createSignal("pokedex");
  const [helpOpen, setHelpOpen] = createSignal(false);
  const [toolsEl, setToolsEl] = createSignal<HTMLDivElement>();
  // mobile version (the site's phone mode loads the sidebar with ?mobile=1): the Type Chart can be hidden for more room
  const MOBILE = new URLSearchParams(location.search).has("mobile");
  // hidden by default on mobile (tap the Type Chart row to show it; the choice is remembered)
  const [chartHidden, setChartHiddenRaw] = createSignal(MOBILE && (() => { try { return localStorage.getItem("dzChartHidden") !== "0"; } catch { return true; } })());
  const setChartHidden = (v: boolean) => { setChartHiddenRaw(v); try { localStorage.setItem("dzChartHidden", v ? "1" : "0"); } catch { /* private mode */ } };
  // Moves tab: the Type Chart above the Move Search (default), or flipped (remembered per browser)
  const [chartFirst, setChartFirstRaw] = createSignal((() => { try { return localStorage.getItem("dzChartFirst") !== "0"; } catch { return true; } })());
  const flipMovesTab = () => {
    const v = !chartFirst();
    setChartFirstRaw(v);
    try { localStorage.setItem("dzChartFirst", v ? "1" : "0"); } catch { /* private mode */ }
  };
  // a section label on the Moves tab; the top one carries the flip button
  const SectionLabel = (props: { label: string; top: boolean; chart?: boolean }) => (
    <div
      class={cn("flex shrink-0 items-center gap-1 px-1.5 pt-1 text-sm font-bold", MOBILE && props.chart && "cursor-pointer")}
      onClick={() => { if (MOBILE && props.chart) setChartHidden(!chartHidden()); }}
    >
      <span class="flex-1">
        {props.label}
        <Show when={MOBILE && props.chart && chartHidden()}>
          <span class="ml-1 text-[11px] font-normal italic text-white/60">(hidden - tap to show)</span>
        </Show>
      </span>
      <Show when={MOBILE && props.chart}>
        <button
          type="button"
          class="cursor-pointer rounded border px-1 text-[10px] leading-[16px] font-normal text-white/70 hover:text-white"
          title="Hide or show the Type Chart (more room for the Move Search)"
        >
          {chartHidden() ? "▾ Show" : "▴ Hide"}
        </button>
      </Show>
      <Show when={props.top}>
        <button
          type="button"
          class="cursor-pointer rounded border px-1 text-[10px] leading-[16px] font-normal text-white/70 hover:text-white"
          title="Swap the Type Chart and the Move Search"
          onClick={(e) => { e.stopPropagation(); flipMovesTab(); }}
        >
          ⇅ Swap
        </button>
      </Show>
    </div>
  );
  const [datasetId, setDatasetId] = createSignal(DATASET_IDS[0]!.value);
  const [, setPinnedMoves] = usePinnedMoves();
  const pokedex = usePokedex();
  const initialised = useInitialised();
  const opt = useOPT()![0];

  onMount(async () => {
    try {
      const storedId = await storage.getItem(STORAGE_KEYS.datasetId);
      if (storedId && typeof storedId === "string") {
        setInputValue(storedId);
        setDatasetId(storedId);
      }

      const storedScreen = await storage.getItem("session:screen");
      if (storedScreen && typeof storedScreen === "string") {
        setScreen(storedScreen);
      }
    } catch (error) {
      console.error("Failed to load data from storage:", error);
    }
  });

  const updateData = () => {
    const value = inputValue();

    setUpdatingData(true);

    browser.runtime
      .sendMessage({ action: "updateData", datasetId: value } as Message)
      .then(async () => {
        await storage.setItem(STORAGE_KEYS.datasetId, value);
        setDatasetId(value);
        setUpdatingData(false);
        setPinnedMoves(new Set<string>());
      })
      .catch(console.error);
  };

  createEffect(() => initialised() && pokedex() === null && updateData());

  // the first time somebody opens the Moves & Type Chart tab, the type chart window opens by itself (once per browser)
  const [firstLook, setFirstLook] = createSignal(false);
  const lookOnce = () => { try { if (!localStorage.getItem("dzTypeWindowSeen")) setFirstLook(true); } catch { /* private mode: never */ } };
  createEffect(() => {
    if (!firstLook()) return;
    const t = useTypeChanges()()?.text;
    if (!t) return;
    setFirstLook(false);
    try { localStorage.setItem("dzTypeWindowSeen", "1"); } catch { /* private mode */ }
    openTypeWindow(t);
  });

  // the page around the sidebar can open a move here (src/js/remix_doozdex_sidebar.js remixSidebarMove)
  (window as any).dzOpenMove = (name: string) => { setScreen("moves"); setWantedMove(name); };
  (window as any).dzOpenAbility = (name: string) => { setScreen("pokedex"); setWantedAbility(name); };

  createEffect(() => {
    if (opt()) {
      setScreen("moves");
      void storage.setItem("session:screen", "moves");
    }
  });

  return (
    <div
      class="mx-auto flex h-dvh w-full flex-col bg-black text-white select-none"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {/* Remix header: the two tabs (outlined, two lines each) + a side column (How to use; the Pokemon tab's
          Clear / Hide Filters buttons are put into toolsSlot by ScreenPokedex) */}
      <div class="flex shrink-0 gap-1 p-1">
        <For each={SCREENS}>
          {(page) => (
            <button
              type="button"
              class={cn("dz-tab min-w-0 flex-1 cursor-pointer rounded-md px-0.5 py-0.5 text-[15px] leading-[1.1] font-bold", screen() === page.value ? "dz-tab-on" : "dz-tab-off")}
              onClick={() => {
                setScreen(page.value);
                if (page.value === "moves") lookOnce();
                void storage.setItem("session:screen", page.value);
              }}
            >
              <For each={TAB_LINES[page.value] ?? [page.label]}>{(line) => <span class={cn("block", line.length > 14 && "text-[clamp(9px,3.05vw,13px)] leading-[1.5] whitespace-nowrap")}>{line}</span>}</For>
            </button>
          )}
        </For>
        <div class="flex w-[112px] shrink-0 flex-col gap-1">
          <button
            type="button"
            class="h-[20px] cursor-pointer rounded border-2 border-[#40536a] bg-[#1b2129] px-1 text-[11px] leading-none font-bold text-[#a9bbce] hover:bg-[#242d38]"
            onClick={() => setHelpOpen(!helpOpen())}
          >
            {helpOpen() ? "Close help" : "How to use"}
          </button>
          <div ref={setToolsEl} class="flex min-h-0 flex-1 [&>div]:flex [&>div]:flex-1 [&>div]:gap-1 [&>div>*]:flex-1" />
        </div>
      </div>
      <Show when={PUBLIC_VIEW && pokedex() && revealCount(pokedex()).shown < revealCount(pokedex()).all}>
        <div class="shrink-0 py-1 text-center text-[14px] leading-tight text-[#c9a6ef]" title="Stats, abilities and movepools show up as each Pokémon is revealed">
          <b class="text-[18px]">{revealCount(pokedex()).shown}</b> of <b class="text-[18px]">{revealCount(pokedex()).all}</b> Pokémon Changes revealed so far
          <div class="text-[11.5px] text-white/60">Ability and move searches only show revealed Pokémon.</div>
        </div>
      </Show>
      <Show when={helpOpen()}>
        <HelpPanel onClose={() => setHelpOpen(false)} />
      </Show>

      <div class="flex flex-auto flex-col overflow-hidden">
        <Switch>
          <Match when={screen() === "pokedex"}>
            <ScreenPokedex datasetId={datasetId()} toolsSlot={toolsEl()} />
          </Match>
          <Match when={screen() === "moves"}>
            <div class="flex shrink-0 flex-col" style={{ order: chartFirst() ? 0 : 1 }}>
              <SectionLabel label="Type Chart:" top={chartFirst()} chart />
              <Show when={!chartHidden()}>
                <ScreenTypeChart />
              </Show>
            </div>
            <div class="flex min-h-0 flex-auto flex-col overflow-hidden" style={{ order: chartFirst() ? 1 : 0 }}>
              <SectionLabel label="Move Search:" top={!chartFirst()} />
              <ScreenMoves />
            </div>
          </Match>
        </Switch>
      </div>
    </div>
  );
};

export const App = () => {
  return (
    <DataProvider>
      <PinnedProvider>
        <Layout />
      </PinnedProvider>
    </DataProvider>
  );
};
