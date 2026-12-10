import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const desktop = { width: 1366, height: 900 };
const narrow = { width: 420, height: 780 };
const popupSize = { width: 800, height: 600 };
const demo = "http://127.0.0.1:4173/ui-review/";
const slug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export async function capture(extension, output, label) {
  const temp = await mkdtemp(join(tmpdir(), "browser-mods-ui-"));
  const packagePath = join(temp, "extension");
  let context;
  try {
    await cp(extension, packagePath, { recursive: true });
    const manifestPath = join(packagePath, "manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    // The disposable launcher fixture uses only this loopback origin.
    manifest.host_permissions = [
      ...new Set([...(manifest.host_permissions ?? []), "http://127.0.0.1/*"]),
    ];
    await writeFile(manifestPath, JSON.stringify(manifest));
    context = await chromium.launchPersistentContext(join(temp, "profile"), {
      channel: "chromium",
      headless: true,
      viewport: desktop,
      locale: "en-US",
      timezoneId: "UTC",
      colorScheme: "dark",
      reducedMotion: "reduce",
      ignoreDefaultArgs: ["--hide-scrollbars"],
      args: [
        `--disable-extensions-except=${packagePath}`,
        `--load-extension=${packagePath}`,
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      ],
    });
    context.setDefaultTimeout(10_000);
    await context.route(/^https?:\/\//, async (route) => {
      if (!route.request().url().startsWith(demo)) return route.abort();
      await route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><meta charset="utf-8"><title>Project notes</title>
          <style>body{font:16px system-ui;max-width:52rem;margin:3rem auto;padding:0 1rem}
          h1{font-size:1.8rem} ol{line-height:1.8}</style>
          <main><h1>Project notes</h1><ol><li>Review saved settings</li>
          <li>Compare the toolbar popup</li><li>Check keyboard navigation</li></ol></main>`,
      });
    });
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker", { timeout: 10_000 }));
    const base = `chrome-extension://${new URL(worker.url()).host}/`;
    const cases = [];
    const errors = [];
    context.on("page", (page) =>
      page.on("pageerror", (error) => errors.push(error.message)),
    );
    await mkdir(join(output, "images"));
    const save = async (page, id, title, surface, variant, terms = []) => {
      if (cases.some((item) => item.id === id))
        throw Error(`Duplicate review case ${id}`);
      await page.evaluate(async () => {
        const visible = Array.from(
          document.querySelectorAll("img.mod-icon"),
        ).filter((icon) => {
          const rect = icon.getBoundingClientRect();
          return (
            rect.width > 0 &&
            rect.height > 0 &&
            rect.right > 0 &&
            rect.left < innerWidth &&
            rect.bottom > 0 &&
            rect.top < innerHeight
          );
        });
        await Promise.all(
          visible.map((icon) => {
            icon.loading = "eager";
            return icon.decode();
          }),
        );
      });
      const screenshot = await page.screenshot({
        path: join(output, "images", `${id}.png`),
        animations: "disabled",
        caret: "hide",
        timeout: 10_000,
      });
      cases.push({
        id,
        title,
        surface,
        variant,
        terms,
        ...page.viewportSize(),
        digest: createHash("sha256").update(screenshot).digest("hex"),
      });
    };
    const options = await context.newPage();
    await options.goto(base + "options.html");
    const nav = options.getByRole("navigation", { name: "Options sections" });
    await nav.waitFor();
    for (const button of await nav.locator("button[aria-expanded]").all()) {
      if ((await button.getAttribute("aria-expanded")) === "false")
        await button.click();
    }
    const routes = await nav.locator("a[href]").evaluateAll((links) =>
      links.map((link) => ({
        title: link.textContent.trim(),
        hash: link.hash,
      })),
    );
    if (!routes.length) throw Error("Options navigation has no routes.");
    for (const { title, hash } of routes) {
      const id = `options-${slug(decodeURIComponent(hash.slice(1)))}`;
      console.log(`Capturing Options · ${title}`);
      await options.setViewportSize(desktop);
      await options.goto(base + "options.html" + hash);
      await options
        .getByRole("heading", { name: title, exact: true })
        .first()
        .waitFor();
      await options.waitForFunction(
        () =>
          ![...document.querySelectorAll("main [role=status]")].some(
            (node) =>
              node.getClientRects().length &&
              /^Loading/.test(node.textContent.trim()),
          ),
      );
      const terms = await options.locator("main").evaluate((main) => [
        ...new Set(
          [...main.querySelectorAll("h3,h4,legend,label,summary,[aria-label]")]
            .filter((node) => node.getClientRects().length)
            .map((node) =>
              (node.getAttribute("aria-label") ?? node.textContent)
                .trim()
                .replace(/\s+/g, " "),
            )
            .filter((value) => value && value.length < 150),
        ),
      ]);
      await save(options, id + "-desktop", title, "Options", "Desktop", terms);
      await options.setViewportSize(narrow);
      await save(options, id + "-narrow", title, "Options", "Narrow", terms);
    }

    console.log("Capturing toolbar, palette, and task pages");
    await options.setViewportSize(desktop);
    await options.goto(base + "options.html#Toolbar%20popup");
    const popup = await context.newPage();
    const sizePopup = async () => {
      await popup.setViewportSize(popupSize);
      const width = await popup
        .locator("body")
        .evaluate((body) => Math.round(body.getBoundingClientRect().width));
      await popup.setViewportSize({ ...popupSize, width });
    };
    await popup.setViewportSize(popupSize);
    await popup.goto(base + "popup.html");
    await popup.getByRole("button", { name: "Customize popup" }).waitFor();
    await sizePopup();
    await save(popup, "popup-empty", "Empty toolbar popup", "Toolbar", "Popup");
    await options.bringToFront();
    await options.setViewportSize(narrow);
    const addItem = options.getByRole("button", { name: "Add an item" });
    const itemSearch = options.getByRole("combobox", {
      name: "Search popup items",
    });
    await addItem.click();
    await itemSearch.fill("bookmark");
    await options
      .getByRole("option", { name: "Quick Bookmark", exact: true })
      .waitFor();
    await save(
      options,
      "popup-item-picker-narrow",
      "Find a popup item",
      "Toolbar",
      "Narrow",
    );
    await itemSearch.press("Escape");
    await options.setViewportSize(desktop);
    const itemOrder = options.getByRole("list", { name: "Popup item order" });
    for (const title of [
      "Screenshots",
      "Quick Bookmark",
      "Media controls",
      "Tab Discarder",
    ]) {
      await addItem.click();
      await itemSearch.fill(title);
      await options.getByRole("option", { name: title, exact: true }).click();
      await options.getByRole("button", { name: "Add mini view" }).click();
      await itemOrder.getByText(title, { exact: true }).waitFor();
    }
    await save(
      options,
      "popup-editor",
      "Toolbar editor with items",
      "Toolbar",
      "Desktop",
    );
    await popup.bringToFront();
    await popup.reload();
    const screenshots = popup.locator('[data-popup-item="screenshot-tools"]');
    await screenshots.getByText("Copy the visible page").waitFor();
    await popup
      .locator('[data-popup-item="tab-discarder"]')
      .getByText(/loaded/)
      .waitFor();
    await sizePopup();
    await save(
      popup,
      "popup-curated",
      "Configured toolbar popup",
      "Toolbar",
      "Popup",
    );
    const widthSetting = options.getByRole("combobox", { name: "Popup width" });
    if (await widthSetting.isVisible()) {
      for (const width of [400, 640, 800, 520]) {
        await options.bringToFront();
        await widthSetting.click();
        await options
          .getByRole("option", { name: new RegExp(`${width} px$`) })
          .click();
        await popup.bringToFront();
        await popup.waitForFunction(
          (expected) =>
            document.body.style.getPropertyValue("--popup-width") === expected,
          `${width}px`,
        );
        await sizePopup();
        if (width !== 520)
          await save(
            popup,
            `popup-width-${width}`,
            `Configured toolbar popup · ${width} px`,
            "Toolbar",
            "Popup",
          );
      }
    }
    await screenshots
      .getByRole("button", { name: "Screenshots", exact: true })
      .click();
    await screenshots.getByLabel("Screenshot label preview").waitFor();
    await save(
      popup,
      "popup-expanded",
      "Screenshot tools expanded",
      "Toolbar",
      "Popup",
    );
    await popup
      .getByRole("button", { name: "Command palette", exact: true })
      .click();
    await popup
      .getByRole("combobox", { name: "Search Browser Mods" })
      .fill("tab");
    await popup.getByRole("option").first().waitFor();
    await sizePopup();
    await save(
      popup,
      "palette-toolbar",
      "Command palette search",
      "Palette",
      "Popup",
    );

    await options.bringToFront();
    await options.goto(base + "options.html#Command%20palette");
    const placement = options.getByRole("combobox", {
      name: "Command palette location",
    });
    await placement.waitFor();
    if (!(await placement.textContent()).includes("Centered page launcher")) {
      await placement.click();
      await options
        .getByRole("option", { name: "Centered page launcher", exact: true })
        .click();
      await placement
        .getByText("Centered page launcher", { exact: true })
        .waitFor();
    }
    const source = await context.newPage();
    await source.goto(demo);
    await source.bringToFront();
    const launched = await options.evaluate(() =>
      chrome.runtime.sendMessage({
        target: "background",
        type: "run-command",
        command: "open-palette",
      }),
    );
    if (!launched.ok) throw Error("Could not open the centered palette.");
    const isLauncher = (frame) =>
      frame.url().startsWith(base + "launcher.html");
    const centered =
      source.frames().find(isLauncher) ??
      (await source.waitForEvent("framenavigated", { predicate: isLauncher }));

    await centered
      .getByRole("combobox", { name: "Search Browser Mods" })
      .fill("tab");
    await centered.getByRole("option").first().waitFor();
    await save(
      source,
      "palette-centered",
      "Centered command palette search",
      "Palette",
      "Desktop",
    );
    await source.close();
    await options.bringToFront();

    for (const [path, title, heading, size = desktop] of [
      ["performance", "Performance dashboard", "Browser performance"],
      ["history", "Shortcut assignment history", "Shortcut setup and history"],
      ["legacy", "Legacy shortcut setup", "Dovie's Browser Mods"],
      ["webmcp-panel", "WebMCP side panel", "WebMCP tools", narrow],
      ["meeting", "Meeting notes", "Meeting notes", narrow],
      ["video-save", "Video saver", "Save video"],
      [
        "crop-screenshot",
        "Crop screenshot without an image",
        "Crop screenshot",
      ],
      ["blocked", "Site blocked", "Site blocked"],
      ["unicode-warning", "Unicode domain warning", "Unicode in this hostname"],
      ["tab-wait", "Tab waiting to load", "Waiting to load"],
    ]) {
      await options.setViewportSize(size);
      await options.goto(base + path + ".html");
      await options
        .getByRole("heading", { name: heading, exact: true })
        .first()
        .waitFor();
      await save(
        options,
        `page-${path}`,
        title,
        "Other screens",
        size === narrow ? "Narrow" : "Desktop",
      );
    }

    await options.setViewportSize(desktop);
    await options.goto(base + "newtab.html");
    const products = options.getByRole("button", {
      name: "Open ChatGPT products",
      exact: true,
    });
    await products.waitFor();
    await save(options, "new-tab", "New Tab", "New Tab", "Desktop");
    await options.setViewportSize(narrow);
    await products.click();
    await options.getByRole("link", { name: "Images", exact: true }).waitFor();
    await save(
      options,
      "new-tab-products",
      "New Tab products menu",
      "New Tab",
      "Narrow",
    );
    await options.keyboard.press("Escape");
    await options
      .getByRole("button", { name: "Background settings", exact: true })
      .click();
    await options
      .getByRole("heading", { name: "Background", exact: true })
      .waitFor();
    await save(
      options,
      "new-tab-background",
      "New Tab background settings",
      "New Tab",
      "Narrow",
    );

    if (manifest.side_panel?.default_path === "assistant.html") {
      console.log("Capturing AI Assistant · conversation and pending review");
      const images = join(output, "images");
      await promisify(execFile)(
        process.execPath,
        [
          fileURLToPath(
            new URL("../../tests/assistant-browser.cjs", import.meta.url),
          ),
        ],
        {
          env: {
            ...process.env,
            SHORTCUTS_TEST_EXTENSION: extension,
            MODS_ASSISTANT_SCREENSHOTS: images,
          },
          timeout: 90_000,
        },
      );
      for (const [id, title, width] of [
        ["assistant-conversation", "AI Assistant conversation", 420],
        ["assistant-approval-narrow", "AI Assistant approval", 320],
      ]) {
        const screenshot = await readFile(join(images, id + ".png"));
        cases.push({
          id,
          title,
          width,
          height: 760,
          surface: "AI Assistant",
          variant: width === 320 ? "Narrow" : "Sidebar",
          terms: ["agent", "programmatic tool calling", "approvals", "chat"],
          digest: createHash("sha256").update(screenshot).digest("hex"),
        });
      }
    }

    if (errors.length)
      throw Error(`Extension page errors:\n${errors.join("\n")}`);
    return {
      version: manifest.version,
      label: label ?? `Browser Mods ${manifest.version}`,
      browser: context.browser().version(),
      capturedAt: new Date().toISOString(),
      cases,
    };
  } finally {
    try {
      await context?.close();
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  }
}
