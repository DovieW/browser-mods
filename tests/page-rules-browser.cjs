const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

async function select(page, name, value) {
  await page.getByRole("combobox", { name }).click();
  await page.getByRole("option", { name: value, exact: true }).click();
}

(async () => {
  const temporary = await fs.mkdtemp(
    path.join(os.tmpdir(), "mods-page-rules-"),
  );
  const extension = path.join(temporary, "extension");
  const hits = [];
  const server = http.createServer((request, response) => {
    hits.push(request.url);
    response.setHeader("Cache-Control", "no-store");
    const origin = `http://localhost:${server.address().port}`;
    if (request.url.startsWith("/pic")) {
      response.setHeader("Content-Type", "image/svg+xml");
      return response.end(
        '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><rect width="12" height="12"/></svg>',
      );
    }
    if (request.url === "/script.js") {
      response.setHeader("Content-Type", "text/javascript");
      return response.end('document.body.dataset.external = "loaded"');
    }
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.setHeader("Content-Security-Policy", "object-src 'none'");
    const key = encodeURIComponent(request.url);
    response.end(`<title>Rule fixture</title>
      <a href="/closed">Blocked navigation</a>
      <div class="ad">Sponsored</div>
      <img id="image" src="${origin}/pic-inline?${key}">
      <div style="width:16px;height:16px;background-image:url('${origin}/pic-bg?${key}')"></div>
      <script src="${origin}/script.js"></script>`);
  });
  let context;
  try {
    await new Promise((resolve) => server.listen(0, resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    await fs.cp(
      process.env.SHORTCUTS_TEST_EXTENSION || ".output/chrome-mv3",
      extension,
      { recursive: true },
    );
    const manifestFile = path.join(extension, "manifest.json");
    const manifest = JSON.parse(await fs.readFile(manifestFile, "utf8"));
    manifest.host_permissions = ["http://*/*", "https://*/*"];
    await fs.writeFile(manifestFile, JSON.stringify(manifest));
    context = await chromium.launchPersistentContext(
      path.join(temporary, "profile"),
      {
        channel: "chromium",
        headless: true,
        viewport: { width: 1280, height: 900 },
        args: [
          `--disable-extensions-except=${extension}`,
          `--load-extension=${extension}`,
        ],
      },
    );
    context.setDefaultTimeout(7000);
    const worker =
      context.serviceWorkers()[0] ||
      (await context.waitForEvent("serviceworker"));
    const options = await context.newPage();
    await options.goto(
      `chrome-extension://${new URL(worker.url()).host}/options.html#Page%20rules`,
    );
    async function add(name, action, scope, source, detail) {
      await options
        .getByRole("button", { name: "Add rule", exact: true })
        .click();
      await options.getByLabel("Rule name").fill(name);
      if (action !== "Block image requests")
        await select(options, "Rule action", action);
      if (scope !== "Path prefix" && action !== "Block an external script")
        await select(options, "Page rule match type", scope);
      await options
        .getByLabel(
          scope === "Domain" ? "Matching domain" : "Matching page URL",
        )
        .fill(source);
      if (detail)
        await options.getByLabel(detail[0], { exact: true }).fill(detail[1]);
      await options
        .getByRole("button", { name: "Save rule", exact: true })
        .click();
      await options
        .getByRole("status")
        .filter({ hasText: "Page rule saved." })
        .waitFor()
        .catch(async (error) => {
          console.error(
            await options
              .locator("form")
              .evaluate((form) =>
                [...form.elements].map((e) => [
                  e.tagName,
                  e.name,
                  e.value,
                  e.disabled,
                  e.validationMessage,
                ]),
              ),
          );
          console.error(
            await options.locator("section#page-rules").innerText(),
          );
          console.error(
            await worker.evaluate(() => chrome.permissions.getAll()),
          );
          throw Error(
            `Could not save ${name}: ${await options.getByRole("alert").allTextContents()}`,
            { cause: error },
          );
        });
    }
    await add(
      "News images",
      "Block image requests",
      "Path prefix",
      base + "/news",
    );
    await add(
      "Allowed article",
      "Allow images",
      "Exact URL",
      base + "/news/allowed",
    );
    await add("Hide ads", "Hide an element", "Path prefix", base + "/news", [
      "CSS selector",
      ".ad",
    ]);
    await add("Closed site", "Block site", "Exact URL", base + "/closed", [
      "Block reason (optional)",
      "Blocked for this test.",
    ]);
    await add(
      "External script",
      "Block an external script",
      "Domain",
      "127.0.0.1",
      ["Resource URL", `http://localhost:${server.address().port}/script.js`],
    );
    await options
      .getByRole("checkbox", { name: "Mark links to blocked sites" })
      .click();
    await options.getByText("Link marking updated.").waitFor();

    const blocked = await context.newPage();
    const allowed = await context.newPage();
    const [blockedResponse] = await Promise.all([
      blocked.goto(base + "/news/story"),
      allowed.goto(base + "/news/allowed"),
    ]);
    assert.match(
      await blockedResponse.headerValue("content-security-policy"),
      /object-src 'none'/,
    );
    assert.equal(
      await blocked.locator("#image").evaluate((image) => image.naturalWidth),
      0,
    );
    assert.equal(
      await allowed.locator("#image").evaluate((image) => image.naturalWidth),
      12,
    );
    assert(!hits.includes("/pic-inline?%2Fnews%2Fstory"));
    assert(!hits.includes("/pic-bg?%2Fnews%2Fstory"));
    assert(hits.includes("/pic-bg?%2Fnews%2Fallowed"));
    assert.equal(
      await blocked.locator("body").getAttribute("data-external"),
      null,
    );
    await blocked.getByText("Sponsored").waitFor({ state: "hidden" });
    await blocked.locator("a[data-browser-mods-blocked-link]").waitFor();
    await blocked.goto(base + "/newsletter");
    assert.equal(
      await blocked.locator("#image").evaluate((image) => image.naturalWidth),
      12,
    );
    await blocked.getByText("Sponsored").waitFor();
    await blocked.getByRole("link", { name: /Blocked navigation/ }).click();
    await blocked.getByRole("heading", { name: "Site blocked" }).waitFor();
    await blocked.getByText("Blocked for this test.").waitFor();
    const folder = process.env.MODS_ROADMAP_SCREENSHOTS;
    if (folder) {
      await fs.mkdir(folder, { recursive: true });
      await options.screenshot({ path: path.join(folder, "page-rules.png") });
    }
    await options.getByRole("button", { name: "Turn off" }).first().click();
    await options.getByText("Rule turned off.").waitFor();
    await allowed.goto(base + "/news/story");
    assert.equal(
      await allowed.locator("#image").evaluate((image) => image.naturalWidth),
      12,
    );
    console.log(
      "Page rules preserve same-site exceptions, existing CSP, and cross-origin image coverage.",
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
