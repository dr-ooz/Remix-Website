import { setWantedMove, setWantedAbility, setWantedSearch } from "@/utils/wantedMove";
import helpText from "../../../../../remix-data/how_to_use.txt?raw";
import { PUBLIC_VIEW, revealCount } from "@/utils/reveals";
import { useTypeChanges } from "@/utils/calcData";
import { openTypeWindow } from "@/utils/typeWindow";
import { createSignal, onMount, For, Switch, Match, Show } from "solid-js";

// tab labels, two lines each
const TAB_LINES: Record<string, string[]> = { pokedex: ["Pokémon,", "Abilities & Items"], moves: ["Moves &", "Type Chart"] };

// "How to use": things you'd want to do, each one folds open (text: remix-data/how_to_use.txt) + the credit to Alia.
// Try: words that really search, in the tab named by their row (moves: the Moves & Type Chart tab)
const HELP = (() => {
  const out: { t: string; l: string[] }[] = [];
  for (const l of helpText.split(/\r?\n/)) {
    if (!l.trim() || l.startsWith("#")) continue;
    const m = /^\[(.+)\]$/.exec(l);
    if (m) out.push({ t: m[1]!, l: [] }); else out[out.length - 1]?.l.push(l);
  }
  return out;
})();
const [helpRow, setHelpRow] = createSignal(1); // the open row; stays when the panel closes
const HelpPanel = (props: { onClose: () => void; onTry: (word: string, moves: boolean) => void }) => {
  const Rich = (p: { s: string }) => <For each={p.s.split(/\*\*(.+?)\*\*/)}>{(x, i) => (i() % 2 ? <b class="text-white">{x}</b> : x)}</For>;
  const Line = (p: { s: string; moves: boolean }) => (
    <Show when={p.s.startsWith("Try: ")} fallback={<p class="mb-1.5"><Rich s={p.s} /></p>}>
      <p class="mb-1.5 flex flex-wrap items-baseline gap-x-2 text-[#b9b1c6]">
        Try
        <For each={p.s.slice(5).split("|").map((w) => w.trim())}>
          {(w) => <button type="button" class="cursor-pointer border-b border-dashed border-[#c9a6ef] text-[#d9bcff] hover:text-white" title={`Search ${w}`} onClick={() => props.onTry(w, p.moves)}>{w}</button>}
        </For>
      </p>
    </Show>
  );
  return (
    <div class="mx-1 mb-1 max-h-[70vh] shrink-0 overflow-auto rounded border-2 border-[#8a5ab8] bg-[#221d2a] p-2 text-[13px] leading-snug text-[#e6e0ee] [scrollbar-color:#8a5ab8_#221d2a]">
      <div class="flex items-center justify-between">
        <b class="text-sm text-[#c9a6ef]">How to use the DoozDex</b>
        <button type="button" class="cursor-pointer px-1 text-[#a59cb3] hover:text-white" title="Close" onClick={() => props.onClose()}>✕</button>
      </div>
      <For each={HELP[0]?.l}>{(l) => <p class="mt-0.5 mb-1.5 text-[12px] text-[#cfc7da]"><Rich s={l} /></p>}</For>
      <For each={HELP.slice(1)}>
        {(r, i) => (
          <div class="border-t border-[#4a3d5c]">
            <button type="button" class={cn("flex w-full cursor-pointer items-center justify-between rounded px-1 py-1.5 text-left text-[14px] font-bold hover:bg-[#2d2538]", helpRow() === i() + 1 ? "text-[#d9bcff]" : "text-white")}
              aria-expanded={helpRow() === i() + 1} onClick={() => setHelpRow(helpRow() === i() + 1 ? 0 : i() + 1)}>
              {r.t}<span class="text-[11px] text-[#c9a6ef]">{helpRow() === i() + 1 ? "▾" : "▸"}</span>
            </button>
            <Show when={helpRow() === i() + 1}>
              <div class="px-1.5 pb-1"><For each={r.l}>{(l) => <Line s={l} moves={r.l.some((x) => x.includes("Moves & Type Chart"))} />}</For></div>
            </Show>
          </div>
        )}
      </For>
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
        <HelpPanel onClose={() => setHelpOpen(false)} onTry={(w, moves) => {
          setHelpOpen(false); setScreen(moves ? "moves" : "pokedex"); (moves ? setWantedMove : setWantedSearch)(w);
        }} />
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
