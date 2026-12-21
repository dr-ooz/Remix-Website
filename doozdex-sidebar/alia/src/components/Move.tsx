import styles from "./Move.module.css";
import { Star } from "./Star";
import { Shuffle } from "./Shuffle";
import { isExclusive } from "@/utils/rarity";
import { showLearners, hideLearners } from "@/utils/learnersTip";

export const Move = (props: {
  data: MoveData;
  pinUnpin: () => void;
  pinned: boolean;
  open: () => void;
  menu?: (e: MouseEvent) => void;
  jump?: () => void;
}) => {
  // one click: the options menu (after a short wait, so a double-click can open the MoveDex instead)
  let clickTimer = 0;
  const pokedex = usePokedex();
  return (
    <div
      class="z-10 flex h-full cursor-pointer flex-col border-b"
      style={{ "--tc": TYPE_COLOURS[props.data.type] ?? "#999" }}
      onContextMenu={(e) => { e.preventDefault(); clearTimeout(clickTimer); props.open(); }}
      onClick={(e) => {
        if (!props.menu) return;
        clearTimeout(clickTimer);
        if (e.detail > 1) return;
        const ev = e;
        clickTimer = window.setTimeout(() => props.menu!(ev), 230);
      }}
      onDblClick={() => { clearTimeout(clickTimer); props.jump?.(); }}
    >
      <div class={cn("relative flex h-6.5 items-center gap-1.5 pr-2 text-[14px]", styles.info)}>
        <div class="h-full w-6.5">
          <Show when={(props.data as any).matchType} fallback={<Type type={props.data.type} muted />}>
            <div class="flex h-full items-center justify-center" title="Matches the user's type">
              <Shuffle />
            </div>
          </Show>
        </div>

        <Show
          when={(props.data as any).mixed}
          fallback={
            <div
              class="-ml-1 aspect-square h-full bg-contain bg-center bg-no-repeat"
              style={{ "background-image": `url(/icons/${props.data.category}.webp)` }}
            />
          }
        >
          {/* uses the higher attacking stat: a shuffle icon */}
          <div class="-ml-1 flex aspect-square h-full items-center justify-center" title="Uses the user's higher attacking stat (Physical or Special)">
            <Shuffle />
          </div>
        </Show>

        {/* the Move Guide's exclusive moves: a star next to the category icon, hovering it shows who gets the move. The empty
            part after the name keeps the name centered (it gives way first when there's no room) */}
        <div class="flex flex-auto items-center">
          <Show when={isExclusive(props.data)}>
            <span
              class="dz-mark flex h-6.5 w-[17px] shrink-0 items-center"
              onMouseEnter={(e) => showLearners(e.currentTarget, props.data, pokedex())}
              onMouseLeave={hideLearners}
            ><Star type={props.data.type} /></span>
          </Show>
          <div class="dz-name flex-auto text-center font-bold text-nowrap">{props.data.name}</div>
          <Show when={isExclusive(props.data)}><span class="w-[17px]" /></Show>
        </div>

        <div
          class="w-10 text-center font-bold"
          title={props.data.zPower ? `Z-Move power: ${props.data.zPower}` : ""}
        >
          {props.data.power || "—"}
        </div>
        <div class="w-10 text-center whitespace-nowrap">{props.data.acc === 101 ? "—" : props.data.acc}%</div>
        <div class="w-10 text-center">
          {props.data.pp}
          <span class="text-[10px]">PP</span>
        </div>

        <div class="relative h-full w-4 cursor-pointer">
          <div
            class="group absolute h-full w-7 -translate-x-1 text-center"
            onClick={(e) => {
              e.stopPropagation();
              props.pinUnpin();
            }}
          >
            <Show when={props.pinned} fallback={<div class="hidden group-hover:block">📌</div>}>
              <div class="group-hover:hidden">📌</div>
              <div class="hidden group-hover:block">X</div>
            </Show>
          </div>
        </div>
      </div>

      <div
        class={cn(
          "relative flex flex-auto items-center px-1 text-center text-[10px] font-bold",
          styles.desc,
        )}
      >
        {props.data.desc}
      </div>
    </div>
  );
};
