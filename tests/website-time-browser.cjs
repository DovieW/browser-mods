const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

const api = "http://127.0.0.1:5600/api/0";
const domain = "website-time-test.example";
const enabledKey = "mods.websiteTime.enabled";
const helper = process.env.MODS_WEBSITE_TIME_TEST_HELPER;
const report = process.env.MODS_WEBSITE_TIME_TEST_TRAFFIC;

async function request(route, body) {
  const response = await fetch(
    api + route,
    body === undefined
      ? undefined
      : {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  if (response.status === 404) return [];
  assert.ok(
    response.ok,
    `ActivityWatch replied ${response.status} to ${route}`,
  );
  const text = await response.text();
  return text ? JSON.parse(text) : undefined;
}

async function until(read, expected) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const result = await read();
    if (expected(result)) return result;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.fail("The expected website-time state did not appear.");
}

async function registerHelper(config, profile, extensionOrigin) {
  const manifest = JSON.stringify({
    name: "com.doview.browser_mods",
    description: "Browser Mods helper in the disposable profile",
    path: path.resolve(helper),
    type: "stdio",
    allowed_origins: [extensionOrigin],
  });
  for (const root of [profile, path.join(config, "google-chrome")]) {
    const directory = path.join(root, "NativeMessagingHosts");
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(
      path.join(directory, "com.doview.browser_mods.json"),
      manifest,
    );
  }
}

(async () => {
  if (helper) {
    // Refuse to write fixtures to a running production ActivityWatch profile.
    const { testing } = await request("/info");
    assert.equal(
      testing,
      true,
      "Run the ActivityWatch integration against an isolated testing instance.",
    );
  }
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "mods-website-time-"));
  const config = path.join(root, "config");
  const extension = path.join(root, "extension");
  const server = http.createServer((_req, res) =>
    res.end("<title>Private fixture page title</title>"),
  );
  let browser;
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    await fs.cp(
      process.env.SHORTCUTS_TEST_EXTENSION || ".output/chrome-mv3",
      extension,
      { recursive: true },
    );
    const manifestPath = path.join(extension, "manifest.json");
    const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
    // Chrome's native permission dialog is outside the headless viewport.
    const grants = ["idle", "nativeMessaging"];
    assert.ok(
      grants.every((grant) => manifest.optional_permissions.includes(grant)),
    );
    assert.ok(grants.every((grant) => !manifest.permissions.includes(grant)));
    manifest.permissions.push(...grants);
    manifest.optional_permissions = manifest.optional_permissions.filter(
      (grant) => !grants.includes(grant),
    );
    await fs.writeFile(manifestPath, JSON.stringify(manifest));
    browser = await chromium.launchPersistentContext(
      path.join(root, "profile"),
      {
        channel: "chromium",
        headless: true,
        viewport: { width: 1200, height: 850 },
        env: { ...process.env, HOME: root, XDG_CONFIG_HOME: config },
        args: [
          `--disable-extensions-except=${extension}`,
          `--load-extension=${extension}`,
          `--host-resolver-rules=MAP ${domain} 127.0.0.1`,
          "--no-proxy-server",
        ],
      },
    );
    browser.setDefaultTimeout(8_000);
    const worker =
      browser.serviceWorkers()[0] ??
      (await browser.waitForEvent("serviceworker"));
    const origin = `chrome-extension://${new URL(worker.url()).host}/`;
    if (helper) {
      await registerHelper(config, path.join(root, "profile"), origin);
      const reply = await worker.evaluate(() =>
        chrome.runtime.sendNativeMessage("com.doview.browser_mods", {
          action: "website-time-status",
        }),
      );
      assert.deepEqual(reply, { ok: true });
    }
    const options = browser.pages()[0] ?? (await browser.newPage());
    await options.goto(origin + "options.html#Website%20time");
    await options
      .getByRole("heading", { name: "Website time", exact: true })
      .waitFor();
    if (process.platform !== "linux") {
      await options
        .getByText("Website time is available on Kubuntu", { exact: false })
        .waitFor();
      return;
    }
    const toggle = options.getByRole("checkbox", {
      name: "Record website time in this Chrome profile",
    });
    assert.equal(await toggle.isChecked(), false);
    const testConnection = options.getByRole("button", {
      name: "Test connection",
    });
    await testConnection.click();
    if (!helper) {
      await options
        .getByRole("alert")
        .filter({
          hasText: "Install or update the Browser Mods desktop helper",
        })
        .waitFor();
      assert.equal(await toggle.isChecked(), false);
      await options.setViewportSize({ width: 390, height: 760 });
      assert.ok(
        await options.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      return;
    }

    await options.getByText("Connected to local ActivityWatch.").waitFor();
    const { hostname } = await request("/info");
    const bucket = `/buckets/aw-watcher-web-chrome_${hostname}`;
    assert.deepEqual(await request(bucket + "/events"), []);
    await toggle.press("Space");
    await until(() => toggle.isChecked(), Boolean);
    const site = await browser.newPage();
    const url = `http://${domain}:${server.address().port}/private-path?private-query=1#private-fragment`;
    await site.goto(url);
    await site.bringToFront();
    await until(
      () =>
        worker.evaluate(
          async () =>
            (await chrome.storage.session.get("mods.websiteTime.visit"))[
              "mods.websiteTime.visit"
            ],
        ),
      (value) => value?.hostname === domain,
    );
    await site.waitForTimeout(1_250);
    await options.bringToFront();
    const rows = await until(
      () => request(bucket + "/events"),
      (events) => events.some((row) => row.data.url === "https://" + domain),
    );
    const row = rows.find((row) => row.data.url === "https://" + domain);
    assert.deepEqual(row.data, {
      url: "https://" + domain,
      title: domain,
      audible: false,
      incognito: false,
    });
    assert.ok(row.duration >= 1 && row.duration < 5);
    await toggle.press("Space");
    await until(
      () => toggle.isChecked(),
      (checked) => !checked,
    );
    assert.deepEqual(
      await options.evaluate(
        async (key) => chrome.storage.sync.get(key),
        enabledKey,
      ),
      {},
    );

    for (const [watcher, type, data] of [
      [
        "window",
        "currentwindow",
        {
          app: "google-chrome",
          title: "Test window",
          classname: "google-chrome",
        },
      ],
      ["afk", "afkstatus", { status: "not-afk" }],
    ]) {
      const route = `/buckets/aw-watcher-${watcher}_${hostname}`;
      await request(route, { hostname, type, client: "fixture" });
      await request(route + "/events", [
        { timestamp: row.timestamp, duration: row.duration, data },
      ]);
    }

    const dashboard = await browser.newPage();
    await dashboard.goto("http://127.0.0.1:5600/");
    await dashboard
      .getByRole("link", { name: "Activity", exact: true })
      .click();
    await dashboard.getByText("Browser", { exact: true }).first().click();
    const showDomain = dashboard
      .getByText(domain, { exact: false })
      .filter({ visible: true });
    await showDomain.first().waitFor();
    if (report) {
      const output = JSON.parse(
        execFileSync(report, ["--by", "15min", "--with-activity", "--json"], {
          encoding: "utf8",
          maxBuffer: 64 * 1024 * 1024,
        }),
      );
      assert.ok(
        JSON.stringify(output.rows).includes(domain),
        "dot-traffic did not display the website.",
      );
    }
    const gallery = process.env.MODS_WEBSITE_TIME_TEST_GALLERY;
    if (gallery) {
      await fs.mkdir(gallery, { recursive: true });
      await dashboard.screenshot({
        path: path.join(gallery, "activitywatch.png"),
      });
      await options.screenshot({ path: path.join(gallery, "options.png") });
      await options.setViewportSize({ width: 390, height: 760 });
      await options.screenshot({
        path: path.join(gallery, "options-narrow.png"),
      });
    }
    console.log(
      `ActivityWatch displayed ${row.duration.toFixed(2)}s of hostname-only website time${report ? " and dot-traffic reported it" : ""}.`,
    );
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(root, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
