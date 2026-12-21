import { PUBLIC_VIEW, hiddenLearns, revealCount } from "@/utils/reveals";

// hovering a move's star lists who gets it at once (right-click opens the full list with levels).
// `pd` is the sidebar's own dex, so the public view only ever knows the revealed Pokemon.
const MAX = 36; // sprites shown before "+N more"
// moves nobody learns because they come from a Z-Crystal
const isZ = (n: number) => (n >= 695 && n <= 703) || n === 719 || (n >= 723 && n <= 728);

let tip: HTMLDivElement | null = null;
const box = () => {
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "dz-learners";
    Object.assign(tip.style, {
      position: "fixed", zIndex: "9999", maxWidth: "min(330px, calc(100vw - 8px))", background: "#111", color: "#fff", border: "1px solid #888",
      borderRadius: "4px", padding: "6px 8px", fontSize: "12px", lineHeight: "1.35", pointerEvents: "none", display: "none",
      boxShadow: "0 2px 8px rgba(0,0,0,0.6)", textAlign: "left", fontWeight: "normal", whiteSpace: "normal",
    });
    document.body.appendChild(tip);
    window.addEventListener("scroll", hideLearners, true); // the list scrolls under a still mouse
  }
  return tip;
};
const line = (text: string, style: Partial<CSSStyleDeclaration> = {}) => {
  const d = document.createElement("div");
  d.textContent = text;
  Object.assign(d.style, style);
  return d;
};

export const hideLearners = () => { if (tip) tip.style.display = "none"; };
export const showLearners = (el: HTMLElement, move: MoveData, pd: Record<string, PokemonData> | null) => {
  if (!pd) return;
  const t = box(), id = nameToId(move.name);
  const mons = Object.values(pd)
    .filter((p) => !p.unusable && p.learntMoves.some((m) => nameToId(m[0]) === id))
    .sort((a, b) => ((a as any).dexOrder ?? 0) - ((b as any).dexOrder ?? 0));
  const c = revealCount(pd), partial = PUBLIC_VIEW && c.shown < c.all;
  t.replaceChildren(line("Exclusive move", { color: TYPE_COLOURS[move.type] ?? "#ffd75e", fontWeight: "bold" }));
  if (mons.length) {
    const row = line("", { display: "flex", flexWrap: "wrap", margin: "2px 0" });
    for (const p of mons.slice(0, MAX)) {
      const s = document.createElement("div");
      Object.assign(s.style, {
        width: "34px", height: "34px", backgroundImage: `url(/calcsprites/${nameToId(p.name)}.png), url(/sprites/${nameToId(p.name)}.png)`,
        backgroundSize: "contain", backgroundRepeat: "no-repeat", backgroundPosition: "center", imageRendering: "pixelated",
      });
      row.append(s);
    }
    t.append(row);
    // a short list gets its names too
    const names = mons.slice(0, MAX).map((p) => p.name);
    t.append(line(mons.length <= 12 ? names.join(", ") : mons.length > MAX ? `+${mons.length - MAX} more` : `${mons.length} Pokémon`));
    t.append(line(partial ? "Only revealed Pokémon show up here, more may get it!" : "Right-click the move for the full list", { color: partial ? "#fde68a" : "#7dd3fc", fontSize: "11px", marginTop: "3px" }));
  } else t.append(line(
    isZ((move as any).num) ? "Comes from its Z-Crystal"
      : partial && hiddenLearns(move.name) ? "Pokémon will learn this move, but none of the Pokémon revealed so far know it."
      : partial ? "None of the Pokémon revealed so far learn this move." : "No Pokémon learns this move right now."));
  t.style.display = "block";
  const r = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight;
  t.style.left = `${Math.max(4, Math.min(r.left - 20, window.innerWidth - w - 4))}px`;
  t.style.top = `${r.bottom + 4 + h > window.innerHeight ? Math.max(4, r.top - h - 4) : r.bottom + 4}px`;
};
