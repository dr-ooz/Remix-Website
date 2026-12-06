import type { Virtualizer } from "@tanstack/solid-virtual";

interface RowVirtualizerProps<T> {
  class?: string;
  virtualizer: Virtualizer<HTMLDivElement, Element>;
  items: T[];
  children: (item: T, index: number) => any;
}

export const RowVirtualizer = <T,>(props: RowVirtualizerProps<T>) => {
  return (
    <div
      style={{ height: `${props.virtualizer.getTotalSize()}px` }}
      class={cn("relative w-full", props.class)}
    >
      <For each={props.virtualizer.getVirtualItems()}>
        {(virtualRow) => (
          <div
            style={{
              height: `${virtualRow.size}px`,
              // top (not a transform): rows snap to whole screen pixels, so 1px lines look the same on every row at 125% scaling
              top: `${virtualRow.start}px`,
            }}
            class="absolute left-0 w-full"
          >
            {props.children(props.items[virtualRow.index]!, virtualRow.index)}
          </div>
        )}
      </For>
    </div>
  );
};
