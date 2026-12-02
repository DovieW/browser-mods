const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const { moduleCode } = require("./module-harness.cjs");

function load(module) {
  const policy = vm.createContext({ URL, URLSearchParams });
  vm.runInContext(moduleCode(module), policy);
  return policy;
}

test("shared rule matching preserves legacy URL prefixes and distinguishes path segments", () => {
  const { matchesScope, scopeRegex, normalizeScope } = load(
    "src/core/rules/scope.ts",
  );
  const original = {
    scope: "prefix",
    source: "https://example.com:4040/news",
    subdomains: false,
    exceptions: [],
  };
  const next = normalizeScope({ ...original, scope: "path" });
  for (const [address, expected] of [
    ["https://example.com:4040/news", true],
    ["https://example.com:4040/news?id=3#section", true],
    ["https://example.com:4040/news/story", true],
    ["https://example.com:4040/newsletter", false],
    ["https://example.com/news", false],
    ["http://example.com:4040/news", false],
  ]) {
    assert.equal(matchesScope(next, new URL(address)), expected);
    assert.equal(
      new RegExp(scopeRegex(next)).test(address.split("#")[0]),
      expected,
    );
  }
  assert(
    matchesScope(original, new URL("https://example.com:4040/newsletter")),
  );
  const domain = normalizeScope({
    ...original,
    source: "example.com",
    scope: "domain",
    subdomains: true,
    exceptions: ["news.example.com"],
  });
  assert(!matchesScope(domain, new URL("https://a.news.example.com/")));
  assert(matchesScope(domain, new URL("https://docs.example.com/")));
});

test("playback gate honors the cutoff and allows intentional continuation", () => {
  const { createPlaybackGate } = load(
    "src/features/youtube-autoplay/domain/gate.ts",
  );
  const early = createPlaybackGate(0, true);
  assert(!early.shouldPlay());
  assert(early.select(3000));
  early.startedPlaying();
  assert(early.continuesInBackground());
  const late = createPlaybackGate(0, true);
  assert(!late.select(3001));
  late.deliberatePlay();
  assert(late.shouldPlay());
  assert(createPlaybackGate(0, false).shouldPlay());
});

test("desktop lookup checks the focused source and rejects duplicate destinations", () => {
  const { destinationId } = load(
    "src/features/virtual-desktop/domain/destination.ts",
  );
  const titleHash = (value) =>
    [...("fixture" + value)].reduce(
      (hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619),
      2166136261,
    ) >>> 0;
  const bounds = { left: 0, top: 0, width: 1000, height: 700 };
  const source = {
    title: titleHash("Current"),
    source: true,
    destination: false,
    ...bounds,
  };
  const target = {
    title: titleHash("Reading"),
    source: false,
    destination: true,
    ...bounds,
  };
  const windows = [
    { id: 1, title: "Current", ...bounds },
    { id: 2, title: "Reading", ...bounds },
  ];
  const snapshot = { salt: "fixture", windows: [source, target] };
  assert.equal(destinationId(snapshot, windows, 1).id, 2);
  assert.equal(destinationId(snapshot, windows, 2).error, "desktop_source");
  assert.equal(
    destinationId(
      snapshot,
      [...windows, { id: 3, title: "Reading", ...bounds }],
      1,
    ).error,
    "desktop_destination",
  );
});
