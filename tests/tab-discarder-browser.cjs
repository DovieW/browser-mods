const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");

(async () => {
  const profile = await fs.mkdtemp(
    path.join(os.tmpdir(), "mods-tab-discarder-"),
  );
  const extension = path.resolve(".output/chrome-mv3");
  const server = http.createServer((request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end(`<title>${request.url.slice(1)}</title><p>Fixture</p>`);
  });
  let context;
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    const primary = `http://127.0.0.1:${port}`;
    const other = `http://localhost:${port}`;
    context = await chromium.launchPersistentContext(profile, {
      channel: "chromium",
      viewport: null,
      args: [
        "--enable-features=AllowDevtoolsConnectedDiscard",
        `--disable-extensions-except=${extension}`,
        `--load-extension=${extension}`,
      ],
    });
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker"));
    const source = context.pages()[0];
    await source.goto(primary + "/starting");
    const page = await context.newPage();
    const fixture = await worker.evaluate(
      async ({ primary, other }) => {
        const starting = (
          await chrome.tabs.query({ windowType: "normal" })
        ).find((tab) => tab.url === primary + "/starting");
        const pinned = await chrome.tabs.create({
          windowId: starting.windowId,
          url: primary + "/pinned",
          pinned: true,
          active: false,
        });
        const changed = await chrome.tabs.create({
          windowId: starting.windowId,
          url: primary + "/changed",
          active: false,
        });
        const second = await chrome.windows.create({
          url: [other + "/second-active", other + "/second-grouped"],
        });
        const [active, background] = await chrome.tabs.query({
          windowId: second.id,
        });
        const group = await chrome.tabs.group({ tabIds: background.id });
        await chrome.tabGroups.update(group, { title: "Fixture group" });
        return {
          ids: [starting.id, pinned.id, changed.id, active.id, background.id],
          changed: changed.id,
          second: second.id,
          options: chrome.runtime.getURL(
            `options.html?sourceTab=${starting.id}#Tab%20Discarder`,
          ),
        };
      },
      { primary, other },
    );
    await page.goto(fixture.options);
    await page.bringToFront();
    await page.waitForFunction(async (ids) => {
      const tabs = await Promise.all(ids.map((id) => chrome.tabs.get(id)));
      return tabs.every((tab) => tab.status === "complete" && !tab.pendingUrl);
    }, fixture.ids);
    await page.getByRole("button", { name: "Refresh tab list" }).click();
    const rows = page.getByRole("list", { name: "Matching tabs" });
    const choose = async (field, name) => {
      await page.getByRole("combobox", { name: field, exact: true }).click();
      await page.getByRole("option", { name, exact: true }).click();
    };
    await rows.getByRole("button", { name: /starting/ }).waitFor();
    assert.equal(
      await rows
        .getByRole("checkbox", { name: "Select starting" })
        .isDisabled(),
      true,
    );
    assert.equal(
      await rows.getByRole("checkbox", { name: "Select pinned" }).isDisabled(),
      true,
    );
    await page
      .getByRole("searchbox", { name: "Domain", exact: true })
      .fill("localhost");
    await rows.getByRole("button", { name: /second-active/ }).waitFor();
    assert.equal(await rows.getByRole("listitem").count(), 2);
    await choose("Tab group", "Fixture group");
    assert.equal(await rows.getByRole("listitem").count(), 1);
    await choose("Tab group", "All groups");
    await choose("Window", "This window");
    assert.equal(await rows.getByRole("listitem").count(), 0);
    await choose("Window", "All windows");
    await page.getByRole("searchbox", { name: "Domain", exact: true }).fill("");
    await page
      .getByRole("searchbox", { name: "URL", exact: true })
      .fill(other + "/second-grouped");
    await choose("URL match", "Exact URL");
    assert.equal(await rows.getByRole("listitem").count(), 1);
    await page.getByRole("searchbox", { name: "URL", exact: true }).fill("");
    await page
      .getByRole("searchbox", { name: "Title contains", exact: true })
      .fill("start");
    assert.equal(await rows.getByRole("listitem").count(), 1);
    await page
      .getByRole("searchbox", { name: "Title contains", exact: true })
      .fill("");
    await page
      .getByRole("checkbox", { name: "Include current and active tabs" })
      .check();
    await page.getByRole("checkbox", { name: "Include pinned tabs" }).check();
    await rows.getByRole("checkbox", { name: "Select starting" }).check();
    await page
      .getByRole("button", { name: "Discard selected (1)", exact: true })
      .waitFor();
    await page.getByRole("button", { name: "Clear selection" }).click();
    await page.getByRole("button", { name: "Select all eligible" }).click();
    await worker.evaluate(({ id, url }) => chrome.tabs.update(id, { url }), {
      id: fixture.changed,
      url: primary + "/new-page",
    });
    await page.waitForFunction(
      async ({ id, url }) => {
        const tab = await chrome.tabs.get(id);
        return tab.url === url && tab.status === "complete" && !tab.pendingUrl;
      },
      { id: fixture.changed, url: primary + "/new-page" },
    );
    await page
      .getByRole("button", { name: "Discard selected (5)", exact: true })
      .click();
    await page.getByText("Discarded 4 tabs.", { exact: true }).waitFor();
    await page.getByText("Changed or moved (1)", { exact: true }).waitFor();
    const actual = await worker.evaluate(() =>
      chrome.tabs.query({ windowType: "normal" }),
    );
    const discarded = actual.filter((tab) => tab.discarded);
    assert.deepEqual(discarded.map((tab) => new URL(tab.url).pathname).sort(), [
      "/pinned",
      "/second-active",
      "/second-grouped",
      "/starting",
    ]);
    assert.equal(
      discarded.find((tab) => tab.url.endsWith("/pinned")).pinned,
      true,
    );
    assert.ok(
      discarded.find((tab) => tab.url.endsWith("/second-grouped")).groupId >= 0,
    );
    assert.match(
      actual.find((tab) => tab.windowId === fixture.second && tab.active).url,
      /^chrome:\/\/newtab/,
    );
    assert.equal(
      actual.find((tab) => tab.id === fixture.changed).discarded,
      false,
    );
    console.log(
      "PASS Tab Discarder filters, custom selection, foreground and pinned unload, and navigation recheck",
    );
  } finally {
    await context?.close();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(profile, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
