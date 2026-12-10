const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSync } = require("esbuild");
const ts = require("typescript");

const repo = path.resolve(__dirname, "../..");
const turnPath = path.join(repo, "src/features/assistant/adapters/turn.ts");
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
        contents:
          "export { catalog } from './src/features/assistant/adapters/turn.ts';",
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
    bundled = require(filename).catalog;
    return bundled;
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

function instructions() {
  const source = ts.createSourceFile(
    turnPath,
    fs.readFileSync(turnPath, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText(source) !== "guidance") continue;
      const init = declaration.initializer;
      if (
        init &&
        ts.isCallExpression(init) &&
        ts.isPropertyAccessExpression(init.expression)
      ) {
        const array = init.expression.expression;
        if (
          ts.isArrayLiteralExpression(array) &&
          array.elements.every(ts.isStringLiteral)
        )
          return array.elements.map((item) => item.text).join("\n");
      }
    }
  }
  throw Error("Could not read the assistant instruction literals.");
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
  return loadCatalog()(10, mode, initial, signal, () => {});
}

module.exports = { instructions, exampleTabs, catalogFor };
