import { createSignal } from "solid-js";
import { TYPE_COLOURS } from "./constants";

// The type chart changes: how a result looks, and the big window with Dooz's reasons (remix-data/type_chart_text.txt).
// The window lies over the whole page around the sidebar; on a phone (or without a page around it) over the sidebar.
export type TypeRow = { key: string; attack: string; defend: string[]; was: number; now: number; short: string; text: string[] };
export type TypeText = { top: string[]; topShort: string; rows: TypeRow[] };
export const RESULT = (n: number) =>
  n > 1 ? { label: "super effective", bg: "#4E9A06" } : n === 1 ? { label: "neutral", bg: "#33313a" } : n > 0 ? { label: "not very effective", bg: "#A40000" } : { label: "no effect", bg: "#000" };
export const PILL = (t: string) => ({
  background: TYPE_COLOURS[t] ?? "#999", color: "#fff", border: "1px solid #0008", "border-radius": "4px", "font-weight": "700",
  "text-shadow": "1px 0 #000,-1px 0 #000,0 1px #000,0 -1px #000,0 0 2px #000", padding: "1px 7px", "white-space": "nowrap",
});
// a type asked for by the window's button: the Move Search shows its moves, strongest first
export const [wantedType, setWantedType] = createSignal("");

const css = `#dz-tcw{position:fixed;inset:0;z-index:2147483000;background:#000b;display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box}
#dz-tcw *{box-sizing:border-box}#dz-tcw .w{position:relative;width:820px;max-width:100%;max-height:100%;display:flex;flex-direction:column;background:#19171d;color:#eee;border:1px solid #8a5ab8;border-radius:8px;font:16px/1.5 Verdana,sans-serif;text-align:left;box-shadow:0 8px 40px #000}
#dz-tcw .s{scrollbar-color:#8a5ab8 #221d2a;overflow-y:auto;overscroll-behavior:contain;border-radius:8px}#dz-tcw .h{padding:16px 54px 8px 20px}#dz-tcw h2{margin:0 0 6px;padding:0;font:700 23px/1.3 Verdana,sans-serif;color:#fff;background:none;border:0;text-align:left}#dz-tcw p{margin:0 0 9px;padding:0;color:inherit;font:inherit}
#dz-tcw .x{position:absolute;right:16px;top:9px;width:34px;height:34px;padding:0;margin:0;font:700 19px/1 Verdana,sans-serif;color:#fff;background:#2d2538;border:1px solid #8a5ab8;border-radius:6px;cursor:pointer}#dz-tcw .x:hover{background:#8a4fd0}
#dz-tcw .c{border-top:1px solid #35313c;border-left:7px solid var(--v);padding:14px 18px}#dz-tcw .c::after{content:"";display:block;clear:both}#dz-tcw .c p:last-child{margin-bottom:0}
#dz-tcw .l{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-bottom:10px}#dz-tcw .l i{font-style:normal}#dz-tcw .a{font-size:21px;line-height:1;margin:0 4px}
#dz-tcw .k{float:left;width:150px;margin:3px 16px 6px 0;text-align:center}#dz-tcw .v{background:var(--v);color:#fff;border:1px solid #fff3;border-radius:4px;padding:3px 6px;font-size:13px;line-height:1.25}#dz-tcw .v b{display:block;font-size:20px}#dz-tcw .o{color:#b9b1c6;font-size:12.5px;line-height:1.35;margin-top:6px}#dz-tcw .o b{color:#fff}
#dz-tcw img{height:30px;width:30px;object-fit:contain;vertical-align:middle;margin:-5px 5px -5px 0}#dz-tcw .m{font:700 14px/1.3 Verdana,sans-serif;color:#111;border:0;border-radius:5px;padding:6px 12px;margin:0;cursor:pointer}#dz-tcw .m:hover{filter:brightness(1.12)}
@media(max-width:520px){#dz-tcw{padding:8px}#dz-tcw .w{font-size:14px}#dz-tcw .k{width:124px;margin-right:12px}#dz-tcw .v{font-size:11px}#dz-tcw .h{padding:12px 50px 6px 14px}#dz-tcw .c{padding:11px 12px}#dz-tcw h2{font-size:19px}}`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
export const openTypeWindow = (t: TypeText) => {
  let win: Window = window;
  try {
    const p = window.parent;
    if (p !== window && p.document.body && window.innerWidth < p.innerWidth * 0.7 && !p.document.body.classList.contains("dz-mobile")) win = p;
  } catch { /* another site around it */ }
  const doc = win.document;
  doc.getElementById("dz-tcw")?.remove();
  const base = (globalThis as any).__DZ_BASE ?? "";
  const line = (s: string) =>
    esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\{Black Sludge\} ?/g, `<img src="${new URL(base + "../img/items/bitem_281.png", location.href).href}" alt="">`);
  const st = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => k + ":" + v).join(";");
  const pill = (x: string) => `<i style="${st(PILL(x))}">${x}</i>`;
  const box = doc.createElement("div");
  box.id = "dz-tcw";
  box.innerHTML =
    `<style>${css}</style><div class="w" role="dialog" aria-modal="true" aria-label="Type chart changes"><div class="s"><div class="h"><h2>Type chart changes</h2>${t.top.map((x) => `<p>${line(x)}</p>`).join("")}</div>` +
    t.rows.map((r) => {
      const v = RESULT(r.now);
      return `<div class="c" style="--v:${v.bg}"><div class="l">${pill(r.attack)}<span class="a">➜</span>${r.defend.map(pill).join("")}</div>` +
        `<div class="k"><div class="v"><b>${r.now}x</b>${v.label}</div><div class="o">In the original games: <b>${r.was}x</b></div></div>` +
        r.text.map((x) => `<p>${line(x)}</p>`).join("") +
        (r.key === "bug" ? `<button type="button" class="m" style="background:${TYPE_COLOURS.Bug}">See all Bug moves, strongest first</button>` : "") + "</div>";
    }).join("") +
    `</div><button type="button" class="x" title="Close" aria-label="Close">✕</button></div>`;
  const close = () => { box.remove(); doc.removeEventListener("keydown", key, true); if (doc !== document) document.removeEventListener("keydown", key, true); };
  const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  box.addEventListener("click", (e) => { if (e.target === box) close(); });
  box.querySelector(".x")!.addEventListener("click", close);
  box.querySelector(".m")?.addEventListener("click", () => { close(); setWantedType("Bug"); });
  doc.addEventListener("keydown", key, true);
  if (doc !== document) document.addEventListener("keydown", key, true);
  doc.body.appendChild(box);
  (box.querySelector(".x") as HTMLElement).focus();
};
