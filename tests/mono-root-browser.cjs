const assert = require("node:assert/strict");
const { createHash, generateKeyPairSync } = require("node:crypto");
const fs = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), "mods-mono-root-"));
  const extension = path.join(temporary, "extension");
  const server = http.createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(`<title>Tab audio fixture</title><button>Play fixture tone</button>
      <script>
        let audio;
        document.querySelector("button").onclick = async () => {
          audio = new AudioContext();
          const tone = audio.createOscillator();
          tone.connect(new GainNode(audio, {gain: 0.03}))
            .connect(new StereoPannerNode(audio, {pan: -1})).connect(audio.destination);
          tone.start();
          await audio.resume();
          document.body.dataset.playing = "yes";
        };
      </script>`);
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
    metadata.optional_permissions = metadata.optional_permissions.filter(
      (key) => !["tabCapture", "contextMenus"].includes(key),
    );
    metadata.permissions.push("tabCapture", "contextMenus");
    // Chromium test allowlisting is scoped to this temporary extension
    // because the API-opened toolbar popup does not grant activeTab.
    const { publicKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "der" },
      privateKeyEncoding: { type: "pkcs8", format: "der" },
    });
    metadata.key = publicKey.toString("base64");
    const id = createHash("sha256")
      .update(publicKey)
      .digest("hex")
      .slice(0, 32)
      .replace(/./g, (hex) => String.fromCharCode(97 + parseInt(hex, 16)));

    await fs.writeFile(manifest, JSON.stringify(metadata));
    context = await chromium.launchPersistentContext(
      path.join(temporary, "profile"),
      {
        channel: "chromium",
        headless: true,
        viewport: { width: 1200, height: 800 },
        args: [
          `--disable-extensions-except=${extension}`,
          `--load-extension=${extension}`,
          "--autoplay-policy=no-user-gesture-required",
          `--allowlisted-extension-id=${id}`,
        ],
      },
    );
    context.setDefaultTimeout(8000);
    const worker =
      context.serviceWorkers()[0] ||
      (await context.waitForEvent("serviceworker"));
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    const options = await context.newPage();
    await options.goto(origin + "/options.html#Copy%20root%20domain");
    await options
      .getByRole("checkbox", {
        name: "Show Copy Root Domain when I right-click a link",
      })
      .click();
    await options
      .getByRole("checkbox", {
        name: "Show Copy Root Domain when I right-click a link",
      })
      .waitFor({ state: "visible" });
    await worker.evaluate(() =>
      chrome.storage.sync.set({
        "mods.ui.v1.popupItems": ["toggle-tab-mono", "copy-url"],
      }),
    );
    const page = await context.newPage();
    await page.goto(base);
    await page.getByRole("button", { name: "Play fixture tone" }).click();
    await page.locator('body[data-playing="yes"]').waitFor();

    const cdp = await context.newCDPSession(page);
    async function findTarget(url) {
      const { targetInfos } = await cdp.send("Target.getTargets");
      return targetInfos.find((target) => target.url === url);
    }
    async function clickPopup(label) {
      await worker.evaluate(() => chrome.action.openPopup());
      let target;
      for (let count = 0; count < 40 && !target; count++) {
        target = await findTarget(origin + "/popup.html");
        if (!target) await new Promise((resolve) => setTimeout(resolve, 25));
      }
      assert(target, "Chrome did not open the real action popup.");
      const { sessionId } = await cdp.send("Target.attachToTarget", {
        targetId: target.targetId,
        flatten: false,
      });
      let seq = 0;
      const pending = new Map();
      function receive({ sessionId: id, message }) {
        if (id !== sessionId) return;
        const value = JSON.parse(message);
        pending.get(value.id)?.(value);
        pending.delete(value.id);
      }
      cdp.on("Target.receivedMessageFromTarget", receive);
      async function send(method, params) {
        const id = ++seq;
        const result = new Promise((resolve) => pending.set(id, resolve));
        await cdp.send("Target.sendMessageToTarget", {
          sessionId,
          message: JSON.stringify({ id, method, params }),
        });
        const data = await Promise.race([
          result,
          new Promise((resolve) => setTimeout(resolve, 1500)),
        ]);
        if (data?.error) throw Error(data.error.message);
        return data?.result;
      }
      try {
        let targetButton;
        for (let count = 0; count < 50 && !targetButton; count++) {
          const response = await send("Runtime.evaluate", {
            expression: `(() => {
              const button = [...document.querySelectorAll("button")].find((e) =>
                e.textContent.trim() === ${JSON.stringify(label)} || e.getAttribute("aria-label") === ${JSON.stringify(label)});
              return button && !button.disabled ? button.getBoundingClientRect().toJSON() : null;
            })()`,
            returnByValue: true,
          });
          targetButton = response?.result?.value;
          if (!targetButton)
            await new Promise((resolve) => setTimeout(resolve, 25));
        }
        assert(targetButton, `Missing popup action ${label}`);
        const x = targetButton.x + targetButton.width / 2;
        const y = targetButton.y + targetButton.height / 2;
        await send("Input.dispatchMouseEvent", {
          type: "mousePressed",
          x,
          y,
          button: "left",
          clickCount: 1,
        });
        await send("Input.dispatchMouseEvent", {
          type: "mouseReleased",
          x,
          y,
          button: "left",
          clickCount: 1,
        });
        for (let count = 0; count < 70; count++) {
          if (!(await findTarget(origin + "/popup.html"))) return;
          await new Promise((resolve) => setTimeout(resolve, 45));
        }
        const body = await send("Runtime.evaluate", {
          expression: "document.body.innerText",
          returnByValue: true,
        });
        throw Error(`Chrome kept the popup open: ${body?.result?.value}`);
      } finally {
        cdp.off("Target.receivedMessageFromTarget", receive);
        await cdp
          .send("Target.detachFromTarget", { sessionId })
          .catch(() => {});
      }
    }
    await clickPopup("Toggle mono audio for the current tab");
    const mono = (
      await worker.evaluate(() => chrome.tabCapture.getCapturedTabs())
    ).some((row) => row.status === "active");
    assert(mono);
    await context.grantPermissions(["clipboard-read"], { origin: base });
    await clickPopup("Copy links");
    assert(
      (await worker.evaluate(() => chrome.tabCapture.getCapturedTabs())).some(
        (row) => row.status === "active",
      ),
    );
    const copied = await worker.evaluate(async () => {
      await chrome.contextMenus.update("mods-copy-root-domain", {
        title: "Copy Root Domain",
      });
      return chrome.runtime.sendMessage({
        target: "offscreen",
        type: "copy-root-domain",
        url: "https://docs.example.co.uk/page",
      });
    });
    assert.deepEqual(copied, { ok: true });
    await page.bringToFront();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      "example.co.uk",
    );
    await clickPopup("Toggle mono audio for the current tab");
    assert(
      !(await worker.evaluate(() => chrome.tabCapture.getCapturedTabs())).some(
        (row) => row.status === "active",
      ),
    );
    console.log(
      "Mono start and restoration passed. Copy Root Domain shared the offscreen document with running audio.",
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
