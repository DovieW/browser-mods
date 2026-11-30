const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");
const sharp = require("sharp");

const fixture = `<!doctype html><title>Full-page screenshot fixture</title>
<style>html,body{margin:0}body{background:#235fad}.range{height:600px}
.range:nth-of-type(even){background:#888} .range:last-of-type{background:#9c4118}</style>
<textarea aria-label="Paste"></textarea>
${Array.from({ length: 10 }, (_, index) => `<div class="range">Selectable marker ${index}</div>`).join("")}
<script>
  window.pasted = null;
  document.addEventListener("paste", async (event) => {
    let text = event.clipboardData.getData("text/plain");
    const file = event.clipboardData.files[0];
    window.pasted = { text, bytes: file ? [...new Uint8Array(await file.arrayBuffer())] : [] };
    event.preventDefault();
  });
</script>`;

(async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "mods-full-page-"));
  const installed = path.resolve(".output/chrome-mv3");
  const extension = path.join(root, "extension");
  const server = http.createServer((request, response) => {
    response.setHeader("content-type", "text/html");
    response.end(
      request.url === "/large"
        ? fixture.replace("height:600px", "height:3400px")
        : fixture,
    );
  });
  let context;
  try {
    await fs.cp(installed, extension, { recursive: true });
    const manifestPath = path.join(extension, "manifest.json");
    const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
    assert.equal(
      Object.keys(manifest.commands).filter((id) => id.includes("full-page"))
        .length,
      1,
    );
    // Playwright opens an extension page rather than clicking Chrome's toolbar.
    // Chrome requires activeTab or all-sites access for captureVisibleTab.
    manifest.host_permissions = ["<all_urls>"];
    manifest.permissions.push("downloads");
    manifest.optional_permissions = manifest.optional_permissions.filter(
      (name) => name !== "downloads",
    );
    await fs.writeFile(manifestPath, JSON.stringify(manifest));
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = "http://127.0.0.1:" + server.address().port;
    context = await chromium.launchPersistentContext(
      path.join(root, "profile"),
      {
        channel: "chromium",
        headless: process.env.FULL_PAGE_HEADED !== "1",
        viewport: { width: 800, height: 600 },
        deviceScaleFactor: Number(process.env.FULL_PAGE_SCALE || "1"),
        downloadsPath: root,
        args: [
          ...(process.env.FULL_PAGE_WAYLAND === "1"
            ? ["--ozone-platform=wayland"]
            : []),
          `--disable-extensions-except=${extension}`,
          `--load-extension=${extension}`,
        ],
      },
    );
    context.setDefaultTimeout(15000);
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker"));
    const base = "chrome-extension://" + new URL(worker.url()).host;
    const source = context.pages()[0];
    const settings = await context.newPage();
    await settings.goto(base + "/options.html#Screenshots");
    await settings.getByRole("combobox", { name: "Capture method" }).waitFor();
    // Exercise capturing immediately after foregrounding a tab loaded in the background.
    await settings.bringToFront();
    await source.goto(url);
    const cdp = await context.newCDPSession(source);
    async function invoke(command) {
      await source.bringToFront();
      return settings.evaluate(
        (command) =>
          chrome.runtime.sendMessage({
            target: "background",
            type: "run-command",
            command,
          }),
        command,
      );
    }
    async function shadowNode(text) {
      const { root } = await cdp.send("DOM.getDocument", {
        depth: -1,
        pierce: true,
      });
      function find(node) {
        if (
          typeof text === "string"
            ? node.childNodeCount === 1 &&
              node.children?.[0]?.nodeValue === text
            : text(node)
        )
          return node;
        for (const child of [
          ...(node.children ?? []),
          ...(node.shadowRoots ?? []),
        ]) {
          const result = find(child);
          if (result) return result;
        }
      }
      return find(root);
    }
    async function waitText(text, previous) {
      for (let i = 0; i < 180; i++) {
        const node = await shadowNode(text);
        if (node && node.backendNodeId !== previous) return node;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      const status = await shadowNode(
        (node) => node.localName === "p" && node.attributes?.includes("status"),
      );
      throw Error(
        `Could not find ${text}. Panel status: ${status?.children?.[0]?.nodeValue}`,
      );
    }
    async function click(text) {
      const node = await waitText(text);
      const { model } = await cdp.send("DOM.getBoxModel", {
        nodeId: node.nodeId,
      });
      await source.mouse.click(
        (model.content[0] + model.content[4]) / 2,
        (model.content[1] + model.content[5]) / 2,
      );
    }
    async function paste() {
      await source.bringToFront();
      await source.evaluate(() => {
        window.pasted = null;
      });
      await source.getByRole("textbox", { name: "Paste" }).focus();
      await source.keyboard.press("Control+V");
      await source.waitForFunction(() => window.pasted !== null);
      return source.evaluate(() => window.pasted);
    }
    await source.evaluate(() => scrollTo(0, 120));
    const timings = {};
    for (const mode of ["fast", "scroll"]) {
      const previous = (await shadowNode("Full-page screenshot copied."))
        ?.backendNodeId;
      const start = performance.now();
      assert.equal((await invoke("copy-full-page-" + mode)).ok, true);
      await waitText("Full-page screenshot copied.", previous);
      timings[mode] = Math.round(performance.now() - start);
      assert.equal(await source.evaluate(() => scrollY), 120);
      const { bytes } = await paste();
      const image = sharp(Buffer.from(bytes));
      const metadata = await image.metadata();
      assert.ok(metadata.height > 6000);
      const px = await image
        .extract({ left: 300, top: metadata.height - 70, width: 1, height: 1 })
        .removeAlpha()
        .raw()
        .toBuffer();
      assert.deepEqual(
        [...px],
        [156, 65, 24],
        `${mode} captures the last section`,
      );
      await source.evaluate(() => scrollTo(0, 120));
    }
    console.log("Full-page capture to clipboard (ms)", timings);
    if (process.env.FULL_PAGE_CAPTURE_ONLY === "1") return;
    const [editor] = await Promise.all([
      context.waitForEvent("page"),
      click("Open crop editor"),
    ]);
    await editor.getByRole("heading", { name: "Crop screenshot" }).waitFor();
    await editor.getByRole("spinbutton", { name: "Width" }).fill("200");
    await editor.getByRole("spinbutton", { name: "Height" }).fill("200");
    await editor.getByRole("button", { name: "Copy crop" }).click();
    await editor.getByText("Crop copied.", { exact: true }).waitFor();
    const cropped = await sharp(Buffer.from((await paste()).bytes)).metadata();
    assert.equal(cropped.width, 200);
    assert.equal(cropped.height, 200);

    console.log("Crop clipboard pixels verified");
    await cdp.send("Browser.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: root,
    });
    await click("Save PDF & copy path");
    await waitText("PDF saved and its path copied.");
    const saved = (await paste()).text;
    assert.ok(path.isAbsolute(saved));
    assert.match(saved, /\.pdf$/);
    assert.equal(
      saved,
      (
        await worker.evaluate(() =>
          chrome.downloads.search({ state: "complete" }),
        )
      )[0].filename,
    );
    await fs.access(saved);
    assert.match(
      execFileSync("pdfinfo", [saved], { encoding: "utf8" }),
      /Pages:\s+([2-9]|\d{2})/,
    );
    const layout = await shadowNode(
      (node) =>
        node.localName === "select" && node.attributes?.includes("PDF layout"),
    );
    assert.ok(layout);
    const { object } = await cdp.send("DOM.resolveNode", {
      nodeId: layout.nodeId,
    });
    await cdp.send("Runtime.callFunctionOn", {
      objectId: object.objectId,
      functionDeclaration: "function() { this.value = 'print-pdf'; }",
    });
    await click("Save PDF & copy path");
    for (let i = 0; i < 150; i++) {
      if (
        (
          await worker.evaluate(() =>
            chrome.downloads.search({ state: "complete" }),
          )
        ).length === 2
      )
        break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    await waitText("PDF saved and its path copied.");
    const printFile = (await paste()).text;
    assert.notEqual(printFile, saved);
    assert.match(
      execFileSync("pdftotext", [printFile, "-"], { encoding: "utf8" }),
      /Selectable marker 9/,
    );
    await source.goto(url + "/large");
    assert.equal((await invoke("copy-full-page-fast")).ok, true);
    await waitText("Full page captured. It is too large for the clipboard.");
    assert.equal((await paste()).text, printFile);
    await source.goto(url);
    await source.evaluate(() => scrollTo(0, 120));
    assert.equal((await invoke("copy-full-page-scroll")).ok, true);
    await click("Cancel");
    await waitText("Full-page capture canceled.");
    assert.equal(await source.evaluate(() => scrollY), 120);
    await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({
        active: true,
        lastFocusedWindow: true,
      });
      await chrome.tabs.setZoom(tab.id, 1.25);
    });
    assert.equal((await invoke("copy-full-page-fast")).ok, true);
    await waitText("Full-page screenshot copied.");
    const zoomed = sharp(Buffer.from((await paste()).bytes));
    const zoomedSize = await zoomed.metadata();
    assert.ok(zoomedSize.height > 6000);
    const lastPixel = await zoomed
      .extract({ left: 300, top: zoomedSize.height - 70, width: 1, height: 1 })
      .removeAlpha()
      .raw()
      .toBuffer();
    assert.deepEqual([...lastPixel], [156, 65, 24]);
    console.log(
      "PASS full-page capture, browser zoom, clipboard limits, cancellation, crop, and both PDF layouts",
    );
  } finally {
    await context?.close();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(root, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
