const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

async function waitFor(task, message) {
  const until = Date.now() + 9_000;
  while (Date.now() < until) {
    try {
      if (await task()) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw Error(message);
}

async function clickNotice(page, label) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const node = nodes.find(
      (value) => value.name?.value === label && value.role?.value === "button",
    );
    assert(node?.backendDOMNodeId, `Missing notice button ${label}`);
    const { object } = await cdp.send("DOM.resolveNode", {
      backendNodeId: node.backendDOMNodeId,
    });
    const { result } = await cdp.send("Runtime.callFunctionOn", {
      objectId: object.objectId,
      functionDeclaration:
        "function () { return this.getBoundingClientRect().toJSON(); }",
      returnByValue: true,
    });
    const { x, y, height, width } = result.value;
    await page.mouse.click(x + width / 2, y + height / 2);
  } finally {
    await cdp.detach();
  }
}

(async () => {
  const temporary = await fs.mkdtemp(
    path.join(os.tmpdir(), "mods-page-observers-"),
  );
  const extension = path.join(temporary, "extension");
  const server = http.createServer((request, response) => {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    if (request.url.startsWith("/watch?"))
      return response.end(`<title>YouTube autoplay fixture</title><canvas width=64 height=64></canvas>
        <div class="html5-video-player"><video muted playsinline></video><button class="ytp-play-button">Play</button></div>
        <script>
          const canvas = document.querySelector("canvas");
          const video = document.querySelector("video");
          const context = canvas.getContext("2d");
          context.fillRect(0,0,64,64);
          video.srcObject = canvas.captureStream(8);
          document.querySelector("button").onclick = () => video.play();
          window.setTimeout(() => {
            context.fillRect(0,0,32,32);
            video.play().catch(() => {});
            document.body.dataset.attempted = "yes";
          }, 120);
        </script>`);
    response.end(
      "<title>Page observer fixture</title><p>Disposable fixture</p>",
    );
  });
  let context;
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    await fs.cp(
      process.env.SHORTCUTS_TEST_EXTENSION || ".output/chrome-mv3",
      extension,
      { recursive: true },
    );
    const manifest = path.join(extension, "manifest.json");
    const metadata = JSON.parse(await fs.readFile(manifest, "utf8"));
    metadata.host_permissions = ["http://*/*", "https://*/*"];
    await fs.writeFile(manifest, JSON.stringify(metadata));

    context = await chromium.launchPersistentContext(
      path.join(temporary, "profile"),
      {
        channel: "chromium",
        headless: true,
        viewport: { width: 1280, height: 900 },
        args: [
          `--disable-extensions-except=${extension}`,
          `--load-extension=${extension}`,
          "--enable-blink-features=WebMCP,ModelContext",
          "--enable-features=WebMCP,ModelContext,AllowDevtoolsConnectedDiscard",
          "--autoplay-policy=no-user-gesture-required",
        ],
      },
    );
    context.setDefaultTimeout(9000);
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker"));
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    const settings = await context.newPage();
    async function set(page, name, script, enabled = true) {
      await settings.goto(origin + "/options.html#" + encodeURIComponent(page));
      const field = settings.getByRole("checkbox", { name });
      await field.click();
      await waitFor(
        async () =>
          settings.evaluate(
            async ({ script, enabled }) => {
              const installed =
                await chrome.scripting.getRegisteredContentScripts();
              return installed.some(({ id }) => id === script) === enabled;
            },
            { script, enabled },
          ),
        `Could not update ${script}`,
      );
    }
    await set(
      "Media controls",
      "Hold autoplay for YouTube tabs opened in the background",
      "browser-mods-youtube-autoplay-0",
    );
    await set(
      "Performance",
      "Show performance alerts on slow pages",
      "browser-mods-page-performance-0",
    );
    await set(
      "WebMCP inspector",
      "Show a notice when a page offers WebMCP tools",
      "browser-mods-webmcp-0",
    );

    const watch = base + "/watch";
    const sites = await settings.evaluate(() =>
      chrome.scripting.getRegisteredContentScripts({
        ids: ["browser-mods-youtube-autoplay-0"],
      }),
    );
    assert.deepEqual(sites[0].matches.sort(), [
      "https://m.youtube.com/*",
      "https://www.youtube.com/*",
    ]);
    // Redirect only this isolated registration to a local playback fixture.
    await settings.evaluate(() =>
      chrome.scripting.updateContentScripts([
        {
          id: "browser-mods-youtube-autoplay-0",
          matches: ["http://127.0.0.1/*"],
        },
      ]),
    );
    const active = await context.newPage();
    await active.goto(watch + "?v=foreground");
    await active.waitForFunction(() => !document.querySelector("video").paused);
    async function hiddenWatch(id) {
      await active.bringToFront();
      const next = context.waitForEvent("page", {
        predicate: (page) => page !== active,
      });
      const tab = await settings.evaluate(() =>
        chrome.tabs.create({ url: "about:blank", active: false }),
      );
      const page = await next;
      const devtools = await context.newCDPSession(page);
      await devtools.send("Emulation.setFocusEmulationEnabled", {
        enabled: false,
      });
      await settings.evaluate(
        ({ id, url }) => chrome.tabs.update(id, { url }),
        {
          id: tab.id,
          url: watch + "?v=" + id,
        },
      );
      await page.waitForURL(watch + "?v=" + id);
      // DOM polling comes from DevTools because hidden-tab rAF can be paused.
      await waitFor(
        () =>
          page.evaluate(
            () =>
              document.body.dataset.attempted === "yes" &&
              document.querySelector("video").paused,
          ),
        "Background playback was not held",
      ).catch(async (error) => {
        const data = await page.evaluate(() => ({
          attempted: document.body.dataset.attempted,
          hidden: document.hidden,
          paused: document.querySelector("video")?.paused,
          ready: document.querySelector("video")?.readyState,
        }));
        throw Error(JSON.stringify(data), { cause: error });
      });
      assert.equal(
        await settings.evaluate(
          async (id) => (await chrome.tabs.get(id)).active,
          tab.id,
        ),
        false,
      );
      return page;
    }
    const early = await hiddenWatch("early");
    await early.bringToFront();
    await early.waitForFunction(() => !document.querySelector("video").paused);
    const late = await hiddenWatch("late");
    await waitFor(
      () => late.evaluate(() => performance.now() > 3100),
      "Three-second window did not elapse",
    );
    await late.bringToFront();
    assert(await late.locator("video").evaluate((node) => node.paused));
    await late.getByRole("button", { name: "Play" }).click();
    await late.waitForFunction(() => !document.querySelector("video").paused);

    const meeting = await context.newPage();
    await meeting.goto(origin + "/meeting.html");
    await meeting.bringToFront();
    await meeting.getByRole("button", { name: "Open in sidebar" }).click();
    await waitFor(async () => {
      const panels = await worker.evaluate(() =>
        chrome.runtime.getContexts({ contextTypes: ["SIDE_PANEL"] }),
      );
      return panels.some(
        ({ documentUrl }) =>
          documentUrl === origin + "/assistant.html?view=meeting",
      );
    }, "Chrome did not open the Meeting notes side panel.");
    await meeting.close();

    const fixture = await context.newPage();
    await fixture.goto(base + "/tools");
    const webNotice = fixture.locator(
      '[data-browser-mods-notice="WebMCP tools available"]',
    );
    async function addWebmcpTool(page) {
      await page.evaluate(() => {
        if (typeof document.modelContext?.getTools !== "function")
          throw Error("Native WebMCP flag is unavailable");
        document.modelContext.registerTool({
          name: "fixture_tool",
          description: "Read one fixture value",
          inputSchema: {
            type: "object",
            properties: { count: { type: "number" } },
          },
          execute() {
            throw Error("The inspector must not execute the tool");
          },
        });
      });
    }
    await addWebmcpTool(fixture);
    await webNotice.waitFor();
    const shots = process.env.MODS_ROADMAP_SCREENSHOTS;
    if (shots) {
      await fs.mkdir(shots, { recursive: true });
      await fixture.screenshot({ path: path.join(shots, "webmcp-notice.png") });
    }
    const toolsPanel = await context.newCDPSession(fixture);
    await clickNotice(fixture, "Show details");
    await waitFor(async () => {
      const { targetInfos } = await toolsPanel.send("Target.getTargets");
      return targetInfos.some(
        ({ url }) => url === origin + "/assistant.html?view=webmcp",
      );
    }, "Chrome did not open the WebMCP side panel.");
    await webNotice.waitFor({ state: "detached" });
    await toolsPanel.detach();
    await fixture.reload();
    await addWebmcpTool(fixture);
    await webNotice.waitFor();
    await clickNotice(fixture, "Never show again");
    await webNotice.waitFor({ state: "detached" });
    await fixture.reload();
    await addWebmcpTool(fixture);
    assert.equal(await webNotice.count(), 0);

    const perfNotice = fixture.locator(
      '[data-browser-mods-notice="This tab is slow"]',
    );
    async function longTask(page) {
      await page.evaluate(() => {
        setTimeout(() => {
          const start = performance.now();
          while (performance.now() - start < 500) {
            /* deterministic long task */
          }
        }, 30);
      });
    }
    await longTask(fixture);
    await perfNotice.waitFor();
    if (shots)
      await fixture.screenshot({
        path: path.join(shots, "performance-notice.png"),
      });
    const dashboard = context.waitForEvent("page");
    await clickNotice(fixture, "View details");
    await (await dashboard).waitForURL(origin + "/performance.html");

    await set(
      "WebMCP inspector",
      "Show a notice when a page offers WebMCP tools",
      "browser-mods-webmcp-0",
      false,
    );
    const toUnload = await context.newPage();
    await toUnload.goto(base + "/unload");
    await toUnload.bringToFront();
    await longTask(toUnload);
    await toUnload
      .locator('[data-browser-mods-notice="This tab is slow"]')
      .waitFor();
    const reviewPage = context.waitForEvent("page");
    await clickNotice(toUnload, "Review tab to unload");
    const review = await reviewPage;
    await review.waitForURL(
      /options\.html\?sourceTab=\d+#Tab%20Discarder%7Cslow-tab/,
    );
    await review.getByRole("heading", { name: "Tab Discarder" }).waitFor();
    const discard = review.getByRole("button", {
      name: "Discard selected (1)",
      exact: true,
    });
    await discard.waitFor();
    assert.equal(await discard.isEnabled(), true);
    await set(
      "Performance",
      "Show performance alerts on slow pages",
      "browser-mods-page-performance-0",
      false,
    );
    await set(
      "Media controls",
      "Hold autoplay for YouTube tabs opened in the background",
      "browser-mods-youtube-autoplay-0",
      false,
    );
    assert.equal(await perfNotice.count(), 0);
    console.log(
      "YouTube foreground/early/late playback, WebMCP availability and suppression, and actionable performance alerts passed.",
    );
  } finally {
    await context?.close();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(temporary, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
