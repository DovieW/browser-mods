export function mountLogoCaption(sheet: HTMLElement) {
  const caption = document.createElement("span");
  caption.className = "background-logo-name";
  caption.setAttribute("aria-hidden", "true");
  caption.hidden = true;
  sheet.after(caption);
  let delay: number | undefined;

  function hide() {
    window.clearTimeout(delay);
    caption.hidden = true;
  }

  function schedule(event: Event) {
    if (event instanceof PointerEvent && event.pointerType === "touch") return;
    const logo = event.target;
    if (!(logo instanceof HTMLElement) || !logo.dataset.logoName) return;
    hide();
    delay = window.setTimeout(() => {
      if (!logo.isConnected || document.hidden) return;
      const bounds = logo.getBoundingClientRect();
      caption.textContent = logo.dataset.logoName ?? "";
      caption.hidden = false;
      const inset = caption.offsetWidth / 2 + 6;
      const center = Math.min(
        document.documentElement.clientWidth - inset,
        Math.max(inset, bounds.left + bounds.width / 2),
      );
      caption.style.left = `${center}px`;
      caption.style.top = `${bounds.bottom + 5}px`;
    }, 1000);
  }

  sheet.addEventListener("pointerover", schedule);
  sheet.addEventListener("pointerout", hide);
  sheet.addEventListener("focusin", schedule);
  sheet.addEventListener("focusout", hide);
  sheet.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hide();
  });
  document.addEventListener("visibilitychange", hide);
  return hide;
}
