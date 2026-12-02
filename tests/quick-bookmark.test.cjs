const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { moduleCode } = require("./module-harness.cjs");

const policy = vm.createContext({ URL });
vm.runInContext(
  moduleCode("src/features/quick-bookmark/domain/search.ts"),
  policy,
);
const { collectBookmarks, rankBookmarks, openableBookmark } = policy;
const items = [
  { id: "1", title: "Travel", path: "Projects" },
  { id: "2", title: "Travel", path: "Archive" },
  {
    id: "3",
    title: "Travel Guides",
    path: "Other",
    url: "https://guide.example.test/rules",
  },
  {
    id: "4",
    title: "Field notes",
    path: "Projects",
    url: "https://guide.example.test/birds",
  },
];
const ids = (...args) => Array.from(rankBookmarks(...args), ({ id }) => id);

test("folder ranking combines parent paths, exact titles, usage and recency", () => {
  assert.deepEqual(ids(items, "folders", "projects trav", false, {}), ["1"]);
  assert.deepEqual(
    ids(items, "folders", "", false, {
      1: { count: 2, recent: 30 },
      2: { count: 2, recent: 40 },
    }),
    ["2", "1"],
  );
  assert.deepEqual(ids(items, "folders", "trave", false, {}), ["1", "2"]);
});

test("empty bookmark pickers use the ten most recent distinct save destinations", () => {
  const folders = Array.from({ length: 12 }, (_, index) => ({
    id: `folder-${index}`,
    parentId: "root",
    title: `Folder ${index}`,
    children: [
      {
        id: `bookmark-${index}`,
        parentId: `folder-${index}`,
        title: `Bookmark ${index}`,
        url: `https://example.test/${index}`,
        dateAdded: 10,
      },
    ],
  }));
  folders[11].children.push({
    id: "newest",
    parentId: "folder-11",
    title: "Newest bookmark",
    url: "https://example.test/newest",
    dateAdded: 20,
  });
  const library = collectBookmarks([
    { id: "root", title: "", children: folders },
  ]);
  const usage = Object.fromEntries(
    folders.map(({ id }, index) => [id, { count: 100 - index, recent: index }]),
  );
  usage.deleted = { count: 5, recent: 1000 };
  const recent = Array.from({ length: 10 }, (_, index) => 11 - index);
  assert.deepEqual(
    ids(library, "folders", "", false, usage),
    recent.map((index) => `folder-${index}`),
  );
  assert.deepEqual(ids(library, "bookmarks", "  ", false, usage), [
    "newest",
    ...recent.map((index) => `bookmark-${index}`),
  ]);
  assert.equal(
    ids(library, "bookmarks", "bookmark 0", false, usage)[0],
    "bookmark-0",
  );
  assert.deepEqual(
    ids(items, "bookmarks", "", false, { 1: { count: 1, recent: 50 } }),
    ["4", "3"],
  );
});

test("bookmark URL search is opt-in and bookmarklets are excluded from navigation", () => {
  assert.deepEqual(
    ids(items, "bookmarks", "guide example birds", false, {}),
    [],
  );
  assert.deepEqual(ids(items, "bookmarks", "guide example birds", true, {}), [
    "4",
  ]);
  assert.deepEqual(ids(items, "bookmarks", "travl guides", false, {}), ["3"]);
  assert.equal(openableBookmark("javascript:alert(1)"), false);
  assert.equal(openableBookmark("https://user:pass@example.test"), false);
  assert.equal(openableBookmark("https://example.test"), true);
});
