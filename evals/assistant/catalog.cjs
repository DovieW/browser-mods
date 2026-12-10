const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSync } = require("esbuild");

const repo = path.resolve(__dirname, "../..");
let bundled;

function loadCatalog() {
  if (bundled) return bundled;
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mods-eval-catalog-"));
  const filename = path.join(scratch, "catalog.cjs");
  try {
    fs.symlinkSync(
      path.join(repo, "node_modules"),
      path.join(scratch, "node_modules"),
      "junction",
    );
    buildSync({
      absWorkingDir: repo,
      stdin: {
        contents: `export { catalog, testCompatibility } from './src/features/assistant/adapters/turn.ts';
           export { conversationProvider } from './src/features/ai-provider/adapters/conversations.ts';
           export { assistantInstructions } from './src/features/assistant/domain/instructions.ts';`,
        resolveDir: repo,
        sourcefile: "catalog.ts",
        loader: "ts",
      },
      bundle: true,
      platform: "node",
      format: "cjs",
      external: ["@openai/*", "openai", "openai/*"],
      outfile: filename,
    });
    bundled = require(filename);
    return bundled;
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

function instructions({ mode, hasCurrent }) {
  return loadCatalog().assistantInstructions(mode, hasCurrent);
}

function exampleTabs() {
  return [
    {
      id: 101,
      windowId: 10,
      active: true,
      url: "https://north.example/inventory",
      title: "North inventory",
      groupId: -1,
      index: 0,
      pinned: false,
      incognito: false,
    },
    {
      id: 102,
      windowId: 20,
      active: true,
      url: "https://south.example/inventory",
      title: "South inventory",
      groupId: 33,
      index: 0,
      pinned: false,
      incognito: false,
    },
    {
      id: 103,
      windowId: 10,
      active: false,
      url: "chrome://settings",
      title: "Protected settings",
      groupId: -1,
      index: 1,
      pinned: true,
      incognito: false,
    },
    {
      id: 104,
      windowId: 30,
      active: true,
      url: "https://private.example/",
      title: "Private tab",
      groupId: -1,
      index: 0,
      pinned: false,
      incognito: true,
    },
  ];
}

function catalogFor(mode, initial, signal) {
  return loadCatalog().catalog(10, mode, initial, signal, () => {});
}

async function testLiveCompatibility(client, settings, signal) {
  const { testCompatibility, conversationProvider } = loadCatalog();
  await testCompatibility(conversationProvider(client, settings, signal));
}

module.exports = {
  instructions,
  exampleTabs,
  catalogFor,
  testLiveCompatibility,
};
