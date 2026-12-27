import { useAbilityDescs } from "@/utils/calcData";
import { isUnrevealed, inProgress, spriteFile } from "@/utils/reveals";
import { ANIMATED_TEXTURES } from "@/utils/constants";
// Edited copy of Alia's Pokemon row (calc sidebar version). Same look and size
// as her original, plus:
// - the sprite sits centred in its space and slides left as the text gets
//   close, stopping SPRITE_GAP px from the types;
// - stats use fixed-width cells, so the text never runs into the abilities.

const ROW_H = 58; // matches estimateSize in ScreenPokedex (stat bars mode: ROW_H_BARS)
export const ROW_H_BARS = 64; // taller rows for the stat bars; sprites keep the ROW_H size
const ROW_LINE = 2; // px: the line under each Pokemon
const SPRITE_SCALE = (ROW_H - ROW_LINE) / 30; // minisprites are 30px tall, drawn as tall as the row
const SPRITE_GAP = 1.75; // px between the types and the sprite (half the old gap)
const SPRITE_AREA_MAX = 80; // px: about one big sprite wide; more room goes around the text

// Wide sprites drawn over the type icons (but under the name/stats), and how far (px) to nudge them left.
const SPRITE_SHIFT: Record<string, number> = { charizardmegax: 10, charizardmegay: 10 };
// px lifted off the cell bottom (sprites whose art sits on the image's last row)
const SPRITE_RAISE: Record<string, number> = { snagghoul: 3, somnia: 8, delphoxmega: 4, regiflowmud: 3, regiflowwater: 3, regiflowlava: 3 };

// Sprites drawn bigger/smaller than the rest (they grow up from the feet).
// Whatever the size, a sprite is never drawn past its row's top or bottom.
export const SPRITE_SIZE: Record<string, number> = {
  stoutland: 1.125, turtonator: 1.08, drampa: 1.12, kartana: 0.75, poipole: 0.85, guzzleon: 1.1, dhelmise: 1.2, wishiwashisolo: 0.75, tyrantrum: 1.2, clefable: 1.035, grumpig: 1.2, vanillish: 1.1, vanilluxe: 1.1,
  shiinotic: 1.05, altariamega: 1.05, whiscash: 1.125, gourgeistsmall: 0.9, gourgeistsuper: 1.12, snorlaxmega: 1.2, venusaurmega: 1.1,
};

// Sprites stretched to fill the row top to bottom, with this many px left at each edge.
export const SPRITE_FILL: Record<string, number> = { wailord: 1, raticateplague: 3 };
// Bigger sprites that may use the taller stat-bar rows' whole height: at most this many px from the row's top.
const SPRITE_TALL: Record<string, number> = { snorlaxmega: 1, venusaurmega: 1 };
const CONTENT_H = ROW_H - ROW_LINE;

// Stat display: a little bar graph under the name (default) or colored numbers. Kept per browser.
const BARS_KEY = "dzStatBars";
// the "Stat numbers" toggle was removed (2026-11-24): always bars, even for viewers who had picked numbers
const loadBars = () => true;
export const [statBars, setStatBarsSignal] = createSignal(loadBars());
// Bar fill: a darker full-saturation shade of the stat color at the bottom, the mid shade at 35%
// up, the full color from 87% up.
// HSL: lightness x0.72, full saturation
export const darkShade = (hex: string, f = 0.72) => {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let l = (mx + mn) / 2, h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  l *= f; s = d ? 1 : 0;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + rgb.map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
};
export const barFill = (c: string) => `linear-gradient(to top, ${darkShade(c, 0.61)} 0%, ${darkShade(c)} 35%, ${c} 87%)`;

export const setStatBars = (on: boolean) => {
  setStatBarsSignal(on);
  try { localStorage.setItem(BARS_KEY, on ? "on" : "off"); } catch {}
};

// Pokémon that have a window on the Pokémon Changes page (pokedex.html): clicking them opens it
const [windowed, setWindowed] = createSignal<Set<string>>(new Set());
fetch("../pokedex/pokemon_changes.json", { cache: "no-cache" })
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => d && setWindowed(new Set((d.families as { mons: string[] }[]).flatMap((f) => f.mons.map(nameToId)))))
  .catch(() => {});
const openWindow = (name: string) => {
  let top: any = window;
  try { top = window.top ?? window; void top.location.href; } catch { top = window; }
  if (typeof top.remixDexJump === "function" && top.remixDexJump(name)) return;
  top.location.href = new URL("pokedex.html#mon=" + encodeURIComponent(name), top.location.href).href;
};

// the minisprite and the name always go to that Pokémon on the Pokémon Changes page (Dooz 12-27)
const goTo = (data: PokemonData) => (e: MouseEvent) => { e.stopPropagation(); openWindow(data.name); };

export const Pokemon = (props: { data: PokemonData; datasetId: string; sheetId: string; noLine?: boolean; onAbility?: (a: string) => void }) => {
  const hasWindow = () => windowed().has(nameToId(props.data.name)) && !isUnrevealed(props.data);
  return (
    <div
      class={cn("relative flex h-full border-b border-transparent", (hasWindow() || props.data.range) && "cursor-pointer")}
      onclick={() => hasWindow() ? openWindow(props.data.name) : props.data.range && openRange(props.data.range, props.sheetId)}
    >
      {/* the line under each Pokemon, drawn on top so it runs the full width (over the type column too) */}
      {/* (not under the last Pokemon of an evolution line: the gap's white line is its edge there) */}
      <Show when={!props.noLine}>
        <div class="dz-row-line pointer-events-none absolute right-0 left-0" style={{ "z-index": 40 }} />
      </Show>
      <Types data={props.data} />

      <Sprite data={props.data} datasetId={props.datasetId} />

      {/* Spare room goes to the sprite first (up to SPRITE_AREA_MAX), then is
          split evenly around the text so it stays centred like before. */}
      <div class="min-w-0 flex-1" />

      <Show
        when={statBars()}
        fallback={
          <div class="z-30 mr-1 flex flex-none flex-col place-items-center py-1">
            <Name data={props.data} />
            <Stats data={props.data} />
          </div>
        }
      >
        <div class="z-30 mr-1 flex h-full flex-none flex-col items-center">
          {/* the bars run up under the name: their 150 line is the name's baseline */}
          <div class="relative z-10 -mb-[6px] max-w-full leading-[24px] [&>div]:bg-transparent [&>div]:[text-shadow:0_0_3px_#000,0_0_2px_#000,0_0_1px_#000]">
            <Name data={props.data} />
          </div>
          {/* public view: not revealed yet = no numbers at all */}
          <Show
            when={!isUnrevealed(props.data)}
            fallback={<div class="flex min-h-0 w-[184px] max-w-full flex-1 items-center justify-center text-[13px] font-bold text-white/55 italic">Unrevealed</div>}
          >
            <StatBars data={props.data} />
          </Show>
        </div>
      </Show>

      <div class="min-w-0 flex-1" />

      <Abilities data={props.data} onAbility={props.onAbility} />
    </div>
  );
};

const Types = (props: { data: PokemonData }) => {
  const [, setOpt] = useOPT()!;

  return (
    <div
      class="z-10 flex w-6.5 shrink-0 cursor-pointer flex-col gap-px border-r"
      style={{ "background-color": "var(--dz-line)" }}
      onclick={(e) => {
        e.stopPropagation();
        setOpt(props.data.name);
      }}
    >
      <For each={props.data.types}>{(t) => <Type type={t!} />}</For>
    </div>
  );
};

const Sprite = (props: { data: PokemonData; datasetId: string }) => {
  const pokemonId = () => nameToId(props.data.name);
  // visible rows of the 30px-tall sprite
  const rows = (): [number, number] => (props.data as any).spriteY ?? [0, 30];
  const fill = () => SPRITE_FILL[pokemonId()];
  const scale = () => {
    const [top, bottom] = rows();
    if (fill() !== undefined) return (CONTENT_H - 2 * fill()) / (bottom - top);
    const wanted = SPRITE_SCALE * (SPRITE_SIZE[pokemonId()] ?? 1);
    const tall = SPRITE_TALL[pokemonId()];
    if (tall !== undefined) return Math.min(wanted, ((statBars() ? ROW_H_BARS : ROW_H) - 1 - tall) / (30 - top));
    return Math.min(wanted, CONTENT_H / (30 - top)); // keep the top inside the row
  };
  // fill: lift the sprite so its lowest pixel sits `fill` px above the line
  const lift = () => (fill() !== undefined ? fill() - (30 - rows()[1]) * scale() : 0) + (SPRITE_RAISE[pokemonId()] ?? 0);
  const width = () => ((props.data as any).spriteW ?? 40) * scale();
  const shift = () => SPRITE_SHIFT[pokemonId()] ?? 0;

  return (
    <div class="relative h-full min-w-0 flex-[1000_1_0%] cursor-pointer hover:brightness-125" style={{ "max-width": `${SPRITE_AREA_MAX}px` }} title="See its changes" onclick={goTo(props.data)}>
      <div
        class={cn("dz-sprite absolute -scale-x-100", statBars() ? "z-[35]" : shift() ? "z-20" : "z-0")}
        style={{
          bottom: `${lift()}px`,
          width: `${width()}px`,
          height: `${30 * scale()}px`,
          // centred in its space, but never closer than SPRITE_GAP to the types
          left: `calc(max(${SPRITE_GAP}px, 50% - ${width() / 2}px) - ${shift()}px)`,
          "background-image": `url(/calcsprites/${spriteFile(props.data)}.png)`,
          "background-size": "100% 100%",
          "background-repeat": "no-repeat",
          "image-rendering": "pixelated",
        }}
      />
    </div>
  );
};

const Name = (props: { data: PokemonData }) => (
  <div class="max-w-full flex-3 cursor-pointer overflow-hidden bg-black/50 px-0.5 whitespace-nowrap hover:underline" title="See its changes" onclick={goTo(props.data)}>
    <div class={cn("inline text-xl font-bold", props.data.unusable && "text-red-400")}>
      {props.data.baseSpecies ?? props.data.name}
    </div>
    <Show when={props.data.form}>
      &nbsp;<div class="inline text-sm italic">({props.data.form})</div>
    </Show>
    <Show when={inProgress(props.data)}>
      <div
        class="ml-1 inline-block rounded-[3px] bg-amber-400 px-1 align-middle text-[9px] leading-[12px] font-bold text-black [text-shadow:none]"
        title="In progress: what's shown can still change"
      >
        WIP
      </div>
    </Show>
    <Show when={ANIMATED_TEXTURES.has(props.data.name) && !isUnrevealed(props.data)}>
      <div
        class="ml-1 inline-block rounded-[3px] bg-sky-300 px-1 align-middle text-[9px] leading-[12px] font-bold text-black [text-shadow:none]"
        title="Animated textures: this design moves in the game"
      >
        Animated
      </div>
    </Show>
  </div>
);

// The HP..Speed range is a fixed width (same for every Pokemon), just wide enough for six
// 3-digit stats (Mew). Leftover room goes between the numbers (half a share before HP),
// none after Speed, so the BST always sits the same small gap after Speed.
// Each number has its own small rounded shade.
const Stats = (props: { data: PokemonData }) => (
  <div class="flex flex-2 items-center text-[11px] [text-shadow:0_0_2px_var(--color-black)]">
    <div class="flex w-[15.3em] items-center">
      <div class="flex-[0.5_1_0]" />
      <For each={props.data.baseStats}>
        {(v, i) => (
          <>
            <Show when={i() > 0}>
              <div class="min-w-[0.42em] flex-[1_1_0] text-center opacity-80">|</div>
            </Show>
            <span
              class="dz-stat flex-none rounded-[3px] bg-black/50 px-px font-bold tracking-[-0.04em]"
              style={{ color: statColour(v) }}
            >
              {v}
            </span>
          </>
        )}
      </For>
    </div>
    <span class="ml-[2px] rounded-[3px] bg-black/50 px-[2px] text-xs font-bold italic">
      {props.data.baseStats.reduce((a, c) => a + c, 0)}
    </span>
  </div>
);

// Bar height (% of the bars area): 150 reaches the name's baseline; 150-250 is squeezed into the
// room left above it so 250+ stops 1px under the row's top border.
const barPct = (v: number) => (v <= 150 ? (v / 150) * 100 : 100 + ((Math.min(v, 250) - 150) / 100) * 50);

// Bar graph version: one bar per stat, growing up from the bottom of the row. 150 reaches the
// bottom of the name's letters; higher stats (rare, up to 250) carry on up behind the name.
// The number sits on its bar.
const StatBars = (props: { data: PokemonData }) => (
  <div class="flex min-h-0 w-full flex-1 items-end">
    <div class="flex h-full w-[15.3em] items-end gap-[2px] text-[10px]">
      <For each={props.data.baseStats}>
        {(v) => (
          <div class="relative h-full flex-1">
            <div
              class="absolute right-0 bottom-0 left-0 rounded-t-[2px]"
              style={{
                height: `${barPct(v)}%`,
                background: barFill(statColour(v)),
                "box-shadow": `inset 0 2px 0 ${statColour(v)}`,
              }}
            />
            <div class="absolute right-0 bottom-0 left-0 text-center text-[12px] leading-[14px] font-bold tracking-[-0.04em] text-white [text-shadow:0_0_2px_#000,0_0_2px_#000,0_0_1px_#000]">
              {v}
            </div>
          </div>
        )}
      </For>
    </div>
    <span class="mb-px ml-[2px] rounded-[3px] bg-black/50 px-[2px] text-xs font-bold">
      {props.data.baseStats.reduce((a, c) => a + c, 0)}
    </span>
  </div>
);

// Ability names too wide for the column, shortened for the sidebar only (full name on hover).
const ABILITY_SHORT: Record<string, string> = { "Paralyzing Venom": "Paralyz. Venom" };

// hovering an ability shows its in-game description at once, in a dark box like the boss guide's
// (one shared box on the page); clicking one adds it to the ability filter
let tipEl: HTMLDivElement | null = null;
const tipBox = () => {
  if (!tipEl) {
    tipEl = document.createElement("div");
    Object.assign(tipEl.style, {
      position: "fixed", zIndex: "9999", maxWidth: "300px", background: "#111", color: "#fff", border: "1px solid #888",
      borderRadius: "4px", padding: "6px 8px", fontSize: "12px", lineHeight: "1.35", pointerEvents: "none", display: "none",
      boxShadow: "0 2px 8px rgba(0,0,0,0.6)", textAlign: "left", fontWeight: "normal",
    });
    document.body.appendChild(tipEl);
    // the list scrolls under a still mouse: hide instead of leaving the box on another row
    window.addEventListener("scroll", () => { tipEl!.style.display = "none"; }, true);
  }
  return tipEl;
};
const showTip = (el: HTMLElement, name: string, desc: string, clickable: boolean) => {
  const t = tipBox();
  t.replaceChildren();
  const b = document.createElement("b");
  b.textContent = name + ": ";
  const hint = document.createElement("div");
  hint.textContent = "Click: filter by this ability";
  Object.assign(hint.style, { color: "#7dd3fc", fontSize: "11px", marginTop: "3px" });
  t.append(b, desc);
  if (clickable) t.append(hint);
  t.style.display = "block";
  const r = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight;
  t.style.left = `${Math.max(4, Math.min(r.right - w, window.innerWidth - w - 4))}px`;
  t.style.top = `${r.bottom + 4 + h > window.innerHeight ? r.top - h - 4 : r.bottom + 4}px`;
};
const hideTip = () => { if (tipEl) tipEl.style.display = "none"; };

// 1 or 2 abilities: their boxes grow so the column stays about as full as with 3, and a name with a space takes two
// lines, split as evenly as it goes
const ABILITY_BOX: Record<number, { h: number; size: string; lead: string }> = {
  1: { h: 44, size: "13px", lead: "15px" },
  2: { h: 22, size: "10.5px", lead: "10.5px" },
};
const twoLines = (name: string) => {
  const w = name.split(" ");
  if (w.length < 2) return [name];
  let best = 1, gap = 1e9;
  for (let i = 1; i < w.length; i++) {
    const g = Math.abs(w.slice(0, i).join(" ").length - w.slice(i).join(" ").length);
    if (g < gap) { gap = g; best = i; }
  }
  return [w.slice(0, best).join(" "), w.slice(best).join(" ")];
};

const Abilities = (props: { data: PokemonData; onAbility?: (a: string) => void }) => {
  const descs = useAbilityDescs();
  const box = () => ABILITY_BOX[props.data.abilities.length];
  return (
    <div class="flex w-24 shrink-0 flex-col justify-center gap-[3px] py-1 text-[10px] leading-[12px] font-bold">
      <Show when={isUnrevealed(props.data)}>
        <div class="bg-ability/15 mr-0.5 flex min-h-0 flex-1 items-center justify-center text-[11px] text-white/55 italic">Unrevealed</div>
      </Show>
      <For each={props.data.abilities}>
        {(v) => (
          <div
            class={cn("bg-ability/25 text-center", box() ? "flex flex-col items-center justify-center" : "py-px", props.onAbility && "cursor-pointer hover:bg-ability/45")}
            style={box() && { height: `${box()!.h}px`, "font-size": box()!.size, "line-height": box()!.lead }}
            onMouseEnter={(e) => showTip(e.currentTarget, v, descs()?.[v] ?? "", !!props.onAbility)}
            onMouseLeave={hideTip}
            onClick={(e) => { if (!props.onAbility) return; e.stopPropagation(); hideTip(); props.onAbility(v); }}
          >
            {box() ? <For each={twoLines(v)}>{(l) => <span class="block whitespace-nowrap">{l}</span>}</For> : ABILITY_SHORT[v] ?? v}
          </div>
        )}
      </For>
    </div>
  );
};
