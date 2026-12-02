const css = `
  :host { all: initial; position: fixed; inset: auto 18px 18px auto; z-index: 2147483647;
    max-width: calc(100vw - 36px); color: #e6edf3; color-scheme: dark;
    font: 14px/1.45 system-ui, sans-serif; }
  :host([data-side="left"]) { inset: auto auto 18px 18px; }
  section { box-sizing: border-box; width: 340px; max-width: 100%; padding: 14px 16px;
    background: #161b22; border: 1px solid #30363d; border-radius: 14px;
    box-shadow: 0 8px 24px #0005; overflow-wrap: anywhere; }
  strong { display: block; padding-right: 26px; }
  p { margin: 5px 0 10px; color: #b7c2cf; }
  div { display: flex; flex-wrap: wrap; gap: 7px; }
  button { font: inherit; color: inherit; background: #21262d; border: 1px solid #3b434d;
    border-radius: 8px; padding: 5px 10px; cursor: pointer; }
  button:hover { background: #30363d; }
  button:focus-visible { outline: 2px solid #58a6ff; outline-offset: 2px; }
  button.close { position: absolute; right: 10px; top: 9px; padding: 3px 9px; }
`;

type Action = { label: string; run: () => Promise<void> | void };

export function pageNotice(
  title: string,
  description: string,
  actions: Action[],
  onDismiss: () => void,
  side: "left" | "right" = "right",
) {
  const host = document.createElement("div");
  host.dataset.browserModsNotice = title;
  host.dataset.side = side;
  const root = host.attachShadow({ mode: "closed" });
  const style = new CSSStyleSheet();
  style.replaceSync(css);
  root.adoptedStyleSheets = [style];
  const body = document.createElement("section");
  body.role = "region";
  body.setAttribute("aria-label", title);
  const heading = document.createElement("strong");
  heading.textContent = title;
  const text = document.createElement("p");
  text.role = "status";
  text.textContent = description;
  const buttons = document.createElement("div");
  const close = document.createElement("button");
  close.className = "close";
  close.type = "button";
  close.textContent = "×";
  close.setAttribute("aria-label", "Dismiss");
  close.addEventListener("click", (event) => {
    if (event.isTrusted) onDismiss();
  });
  for (const { label, run } of actions) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", (event) => {
      if (!event.isTrusted || button.disabled) return;
      button.disabled = true;
      void Promise.resolve(run())
        .catch((reason: unknown) => {
          text.textContent =
            reason instanceof Error
              ? reason.message
              : "Browser Mods could not complete that action.";
        })
        .finally(() => {
          button.disabled = false;
        });
    });
    buttons.append(button);
  }
  body.append(heading, close, text, buttons);
  root.append(body);
  document.documentElement.append(host);
  return () => {
    host.remove();
  };
}
