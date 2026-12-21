// the exclusive-move star: the move's own type color with a thin white border
export const Star = (props: { type?: string; size?: number }) => (
  <svg
    viewBox="-1.5 -1.5 27 27"
    width={props.size ?? 16}
    height={props.size ?? 16}
    class="inline-block align-[-3px]"
    style={{ "--tc": (props.type && TYPE_COLOURS[props.type]) || "#ffd75e" }}
  >
    <path
      d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"
      style={{ fill: "var(--tc)", stroke: "#fff", "stroke-width": "3.4", "stroke-linejoin": "round", "paint-order": "stroke" }}
    />
  </svg>
);
