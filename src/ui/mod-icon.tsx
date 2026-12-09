import type { ModIconName } from "./mod-icon-names";

export function ModIcon({
  name,
  size = 18,
  lazy = false,
}: {
  name: ModIconName;
  size?: 16 | 18 | 20 | 24;
  lazy?: boolean;
}) {
  return (
    <img
      className="mod-icon"
      src={`/mod-icons/${name}.png`}
      alt=""
      width={size}
      height={size}
      decoding="async"
      loading={lazy ? "lazy" : undefined}
      draggable={false}
    />
  );
}
