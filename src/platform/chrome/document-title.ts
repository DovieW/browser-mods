// Content scripts in the extension's isolated world share this state.
const slot = Symbol.for("dovies-browser-mods.title");
type TitleState = {
  original: string;
  written: string;
  label?: string | undefined;
  responding?: boolean;
};
const world = globalThis as typeof globalThis & {
  [slot]?: TitleState | undefined;
};

export function setTitleDecoration(
  change: Pick<TitleState, "label" | "responding">,
) {
  const current = document.title;
  const state = world[slot] ?? { original: current, written: current };
  if (current !== state.written) state.original = current;
  Object.assign(state, change);
  const title =
    (state.responding ? "◌ " : "") + (state.label ?? state.original);
  state.written = title;
  world[slot] = state.label || state.responding ? state : undefined;
  if (title !== current) document.title = title;
}
