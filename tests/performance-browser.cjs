const assert = require("node:assert/strict");
const { createHash, generateKeyPairSync } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "mods-performance-"));
  const extension = path.join(root, "extension");
  const home = path.join(root, "home");
  const helper = process.env.PERF_TEST_HELPER;
  const fixtureOrigin = "http://performance-fixture.test";
  let context;
  const unit = "browser-mods-performance-fixture-" + process.pid;
  try {
    await fs.cp(path.resolve(".output/chrome-mv3"), extension, {
      recursive: true,
    });
    const manifestPath = path.join(extension, "manifest.json");
    const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
    // The fixture's isolated, restricted host grant lets tests drive the normal
    // popup action without relying on Chrome's physical toolbar or a test bridge.
    manifest.host_permissions = [fixtureOrigin + "/*"];
    const { publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const key = publicKey.export({ format: "der", type: "spki" });
    manifest.key = key.toString("base64");
    const id = createHash("sha256")
      .update(key)
      .digest("hex")
      .slice(0, 32)
      .replace(/[a-f0-9]/g, (hex) =>
        String.fromCharCode(97 + parseInt(hex, 16)),
      );
    const app = "chrome-extension://" + id;
    const env = {
      ...process.env,
      HOME: home,
      XDG_CONFIG_HOME: path.join(home, ".config"),
    };
    if (helper) {
      manifest.permissions.push("nativeMessaging");
      manifest.optional_permissions = manifest.optional_permissions.filter(
        (p) => p !== "nativeMessaging",
      );
      execFileSync(path.resolve(helper), ["install", id], { env });
      const nativeFile = "com.doview.browser_mods.json";
      for (const parent of [
        path.join(root, "profile"),
        path.join(env.XDG_CONFIG_HOME, "chromium"),
        path.join(env.XDG_CONFIG_HOME, "google-chrome-for-testing"),
      ]) {
        const directory = path.join(parent, "NativeMessagingHosts");
        await fs.mkdir(directory, { recursive: true });
        await fs.copyFile(
          path.join(
            env.XDG_CONFIG_HOME,
            "google-chrome",
            "NativeMessagingHosts",
            nativeFile,
          ),
          path.join(directory, nativeFile),
        );
      }
      const helperPath = path.join(
        home,
        ".local/lib/browser-mods/browser-mods-helper",
      );
      const data = path.resolve(helperPath, "../performance");
      await fs.mkdir(data, { mode: 0o700 });
      await fs.writeFile(
        path.join(data, "settings.json"),
        JSON.stringify({
          mode: "recording",
          mute: true,
          systemCpu: true,
          chromeCpu: true,
          lowRam: true,
          systemThreshold: 90,
          chromeThreshold: 60,
          ramThreshold: 10,
        }),
      );
      execFileSync("systemd-run", [
        "--user",
        "--collect",
        "--unit",
        unit,
        "--setenv",
        "HOME=" + home,
        "--setenv",
        "XDG_CONFIG_HOME=" + env.XDG_CONFIG_HOME,
        helperPath,
        "performance-record",
      ]);
    }
    await fs.writeFile(manifestPath, JSON.stringify(manifest));
    context = await chromium.launchPersistentContext(
      path.join(root, "profile"),
      {
        channel: "chromium",
        headless: true,
        viewport: null,
        env,
        args: [
          "--enable-features=AllowDevtoolsConnectedDiscard",
          "--no-proxy-server",
          `--disable-extensions-except=${extension}`,
          `--load-extension=${extension}`,
        ],
      },
    );
    await context.route(fixtureOrigin + "/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<title>Profiler fixture</title><button>Long interaction</button><script>document.querySelector("button").onclick = () => {const start = performance.now(); while (performance.now() - start < 75) {}}</script>',
      }),
    );
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker"));
    assert.equal(new URL(worker.url()).host, id);
    const target = context.pages()[0];
    await target.goto(fixtureOrigin + "/target");
    const popup = await context.newPage();
    await popup.goto(app + "/popup.html");
    const dashboard = await context.newPage();
    const errors = [];
    dashboard.on("pageerror", (error) => errors.push(error.message));
    await dashboard.goto(app + "/performance.html");
    await dashboard
      .getByRole("heading", { name: "Browser performance" })
      .waitFor();
    if (helper) {
      const nativeStatus = await dashboard.evaluate(() =>
        chrome.runtime.sendNativeMessage("com.doview.browser_mods", {
          action: "status",
        }),
      );
      assert.match(nativeStatus.version, /^\d+\.\d+\.\d+$/);
      await dashboard
        .getByRole("button", { name: "Pause recording" })
        .waitFor({ timeout: 10_000 });
      await dashboard.getByText(/Last sample /).waitFor();
      await dashboard.getByText("Recording", { exact: true }).waitFor();
      await dashboard.getByRole("button", { name: "Pause recording" }).click();
      await dashboard.getByText("Paused", { exact: true }).waitFor();
      const historyDownload = dashboard.waitForEvent("download");
      await dashboard
        .getByRole("button", { name: "Export history JSON" })
        .click();
      const history = JSON.parse(
        await fs.readFile(await (await historyDownload).path(), "utf8"),
      );
      assert.equal(history.platform, "linux");
      assert(history.samples.length > 0);
      assert(history.samples[0].ramAvailable > 0);
      assert(!JSON.stringify(history).includes(fixtureOrigin));
      await dashboard.getByRole("button", { name: "Resume recording" }).click();
      await dashboard.getByText("Recording", { exact: true }).waitFor();

      if (process.env.PERF_TEST_NOTIFY === "1") {
        await dashboard
          .getByText("Desktop alert rules", { exact: true })
          .click();
        await dashboard
          .getByRole("button", { name: "Send test notification" })
          .click();
        await dashboard
          .getByText("Test notification sent.", { exact: true })
          .waitFor();
      }
    } else {
      await dashboard
        .getByRole("button", { name: "Connect desktop helper" })
        .waitFor();
    }

    await dashboard
      .getByRole("searchbox", { name: "Filter open tabs" })
      .fill("Profiler fixture");
    await dashboard.getByRole("button", { name: "Profiler fixture" }).waitFor();
    await dashboard
      .getByRole("checkbox", { name: "Record tab unload events" })
      .check();
    await dashboard
      .getByRole("checkbox", { name: "Record tab unload events" })
      .isChecked();
    const perform = (command) =>
      popup.evaluate(
        (id) =>
          chrome.runtime.sendMessage({
            target: "background",
            type: "run-command",
            command: id,
          }),
        command,
      );
    const victim = await worker.evaluate(async (url) => {
      const tab = await chrome.tabs.create({ url, active: false });
      return tab.id;
    }, fixtureOrigin + "/discard");
    await dashboard.waitForFunction(
      async (id) => (await chrome.tabs.get(id)).status === "complete",
      victim,
    );
    const discarded = await worker.evaluate(async (tabId) => {
      const tab = await chrome.tabs.discard(tabId);
      if (!tab?.discarded) throw Error("Chrome did not discard fixture tab");
      return tab.id;
    }, victim);
    await dashboard.getByText(/1 discard transitions/).waitFor();
    await worker.evaluate(
      (tabId) => chrome.tabs.update(tabId, { active: true }),
      discarded,
    );
    await target.bringToFront();
    assert.deepEqual(await perform("profile-current-tab"), { ok: true });
    assert.deepEqual(await perform("profile-current-tab"), {
      ok: false,
      code: "profile_busy",
    });
    await target.getByRole("button", { name: "Long interaction" }).click();

    await dashboard.bringToFront();
    await dashboard.getByText("Capture running", { exact: true }).waitFor();
    await dashboard
      .getByRole("link", { name: "Tab profiler", exact: true })
      .click();
    await dashboard.getByRole("button", { name: "Stop capture" }).click();
    await dashboard.getByText("Stopped early", { exact: true }).waitFor();
    const profileDownload = dashboard.waitForEvent("download");
    await dashboard
      .getByRole("button", { name: "Export profile JSON" })
      .click();
    const result = JSON.parse(
      await fs.readFile(await (await profileDownload).path(), "utf8"),
    );
    assert(result.metrics.longTasks >= 1, JSON.stringify(result));
    assert(!JSON.stringify(result).includes("performance-fixture.test"));
    assert(!("tabId" in result));
    await dashboard.getByText(/1 reloads after discard/).waitFor();

    await target.bringToFront();
    assert.deepEqual(await perform("profile-current-tab"), { ok: true });
    await target.goto(fixtureOrigin + "/next");
    await dashboard.bringToFront();
    await dashboard
      .getByText("Capture ended on navigation", { exact: true })
      .waitFor();

    assert.deepEqual(await perform("open-performance"), { ok: true });
    const dashboards = await worker.evaluate(
      async () =>
        (await chrome.tabs.query({})).filter((tab) =>
          tab.url.startsWith(chrome.runtime.getURL("performance.html")),
        ).length,
    );
    assert.equal(dashboards, 1);
    assert.deepEqual(errors, []);

    if (helper) {
      const data = path.join(
        home,
        ".local/lib/browser-mods/performance/latest.json",
      );
      await context.close();
      context = undefined;
      const closedAt = Date.now();
      const deadline = closedAt + 35_000;
      let after;
      while (Date.now() < deadline) {
        after = JSON.parse(await fs.readFile(data, "utf8"));
        if (after.at > closedAt && after.systemCpu !== null) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      assert(
        after.at > closedAt,
        "the recorder must keep sampling when Chromium exits",
      );
      assert(after.ramAvailable > 0);
      assert(Number.isInteger(after.chromeProcesses));
      assert(after.systemCpu !== null);
    } else {
      await dashboard
        .getByRole("button", { name: /^(Clear history|Clear tab events)$/ })
        .click();
      await dashboard
        .getByRole("button", { name: "Delete history", exact: true })
        .click();
      await dashboard.getByText("History cleared.", { exact: true }).waitFor();
      await dashboard.getByText(/0 discard transitions/).waitFor();
    }
    console.log(
      "Performance dashboard, tab inventory, event tracking and profiler passed.",
    );
  } finally {
    await context?.close();
    if (helper)
      execFileSync("systemctl", ["--user", "stop", unit], { stdio: "ignore" });
    await fs.rm(root, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
