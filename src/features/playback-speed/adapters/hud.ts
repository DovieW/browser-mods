export function playbackIndicator() {
  let host: HTMLElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const style = new CSSStyleSheet();
  style.replaceSync(`
    :host {
      all: initial;
      box-sizing: border-box;
      position: fixed;
      z-index: 2147483647;
      inset: auto auto clamp(24px, 10vh, 80px) 50%;
      translate: -50%;
      pointer-events: none;
      padding: 5px 11px;
      border: 1px solid #ffffff38;
      border-radius: 6px;
      background: #161820ed;
      color: #fff;
      font: 600 14px/1.4 system-ui, sans-serif;
      font-variant-numeric: tabular-nums;
      text-align: center;
      box-shadow: 0 3px 10px #0004;
    }
    :host([popover]:not(:popover-open)) { display: none; }
  `);

  function clear() {
    clearTimeout(timer);
    host?.remove();
    host = undefined;
  }

  return {
    show(text: string) {
      clear();
      const node = document.createElement("div");
      node.className = "browser-mods-playback-indicator";
      node.setAttribute("popover", "manual");
      const shadow = node.attachShadow({ mode: "closed" });
      shadow.adoptedStyleSheets = [style];
      const status = document.createElement("span");
      status.setAttribute("role", "status");
      status.textContent = text;
      shadow.append(status);
      document.documentElement.append(node);
      host = node;
      try {
        node.showPopover();
      } catch {
        node.removeAttribute("popover");
      }
      const motion = matchMedia(
        "(prefers-reduced-motion: no-preference)",
      ).matches;
      const animation = node.animate(
        motion
          ? [
              { opacity: 1, offset: 0 },
              { opacity: 1, offset: 0.92 },
              { opacity: 0 },
            ]
          : [{ opacity: 1 }, { opacity: 0 }],
        {
          duration: 2850,
          fill: "forwards",
          easing: motion ? "linear" : "steps(1, end)",
        },
      );
      void animation.finished
        .then(() => {
          if (host === node) clear();
        })
        .catch(() => {});
      timer = setTimeout(clear, 2900);
    },
    clear,
  };
}
