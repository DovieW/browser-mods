import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { capture } from "./capture.mjs";

const caseId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function importBaseline(path, output) {
  const manifest = JSON.parse(
    await readFile(join(path, "review.json"), "utf8"),
  );
  if (
    manifest.schema !== 1 ||
    typeof manifest.label !== "string" ||
    typeof manifest.version !== "string" ||
    typeof manifest.browser !== "string" ||
    typeof manifest.capturedAt !== "string" ||
    !Array.isArray(manifest.cases)
  )
    throw Error("The baseline directory needs a review.json from this tool.");

  const seen = new Set();
  const cases = [];
  await mkdir(join(output, "baseline"));
  for (const item of manifest.cases) {
    if (
      !item ||
      typeof item.id !== "string" ||
      !caseId.test(item.id) ||
      seen.has(item.id) ||
      !["title", "surface", "variant"].every(
        (key) => typeof item[key] === "string",
      ) ||
      !["width", "height"].every(
        (key) => Number.isInteger(item[key]) && item[key] > 0,
      ) ||
      !Array.isArray(item.terms) ||
      !item.terms.every((term) => typeof term === "string")
    )
      throw Error("The baseline has an invalid screenshot entry.");
    seen.add(item.id);
    const name = `${item.id}.png`;
    const image = await readFile(join(path, "images", name));
    const digest = sha256(image);
    if (digest !== item.digest)
      throw Error(`Baseline screenshot ${name} does not match its manifest.`);
    await writeFile(join(output, "baseline", name), image);
    cases.push({ ...item, digest });
  }
  return { ...manifest, cases };
}

async function main() {
  const { values } = parseArgs({
    options: {
      extension: { type: "string", default: ".output/chrome-mv3" },
      output: { type: "string" },
      label: { type: "string" },
      baseline: { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (values.help) {
    console.log(`npm run ui:review -- [--extension DIRECTORY] [--output DIRECTORY]
    [--label NAME] [--baseline PREVIOUS_REVIEW_DIRECTORY]`);
    return;
  }
  const extension = resolve(values.extension);
  if (
    !(
      await stat(join(extension, "manifest.json")).catch(() => undefined)
    )?.isFile()
  )
    throw Error(
      "No packaged extension found. Run npm run build or pass --extension.",
    );
  const output = resolve(
    values.output ??
      join(
        "test-results",
        "ui-review",
        new Date().toISOString().replaceAll(":", "-"),
      ),
  );
  if (output === extension || output.startsWith(extension + "/"))
    throw Error("Choose an output directory outside the extension package.");
  await mkdir(dirname(output), { recursive: true });
  await mkdir(output);
  const baseline = values.baseline
    ? await importBaseline(resolve(values.baseline), output)
    : null;
  const current = {
    schema: 1,
    ...(await capture(extension, output, values.label)),
  };
  const template = await readFile(
    new URL("./gallery.html", import.meta.url),
    "utf8",
  );
  const data = JSON.stringify({ current, baseline }).replaceAll("<", "\\u003c");
  await writeFile(
    join(output, "index.html"),
    template.replace('"__BROWSER_MODS_UI_REVIEW_DATA__"', () => data),
  );
  await writeFile(
    join(output, "review.json"),
    JSON.stringify(current, null, 2) + "\n",
  );
  console.log(
    `\nCaptured ${current.cases.length} screenshots. Open ${join(output, "index.html")}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
