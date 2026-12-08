const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

// The signed Browser Mods public key pins the ID of ZIP installations.
const releasePublicKey =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAheiWUcgTX9ZOxh70OmSZ5GhMCPhLMGcwhnlOKNqUZkcHmPnXNAe3Y1qobGc6H+dCM2hOc1pykQxcwWI3d2GAaLGCVi9lwdEgFuTNb07h0MvYkbI368CKDrI8rZ2hz5kkckllqhCcW84rfda5OCoehFHAydCINYeC8q6SJ/rX0Y78WuBUyeeYkajnw192jMBA4nwjpb72B3+BO50PNjUQ5g7HZTuSkdLIoM7MTBLFT1QuziW/HhxbBbr7Gt0+JwMC4CkWpm+RtOGP753NBM5UGANcUUwWHAPSS5sZNFg1UTGqaX+G+jYsiBtZ861WkpPnFcZ3sgkoB4xi6990jnjT7QIDAQAB";

(async () => {
  const root = path.resolve(__dirname, "..");
  const manifest = JSON.parse(
    await fs.readFile(path.join(root, "manifest.json"), "utf8"),
  );
  const pkg = JSON.parse(
    await fs.readFile(path.join(root, "package.json"), "utf8"),
  );
  if (
    manifest.version !== pkg.version ||
    !/^\d+\.\d+\.\d+$/.test(manifest.version)
  )
    throw Error("Release versions must match");
  const source = path.join(root, ".output", "chrome-mv3");
  const files = await fs.readdir(source);
  const output = path.resolve(
    process.argv[2] ||
      path.join(os.tmpdir(), `browser-mods-release-${manifest.version}`),
  );
  await fs.mkdir(output, { recursive: true });
  const stage = await fs.mkdtemp(
    path.join(os.tmpdir(), "browser-mods-package-"),
  );
  try {
    for (const file of files)
      await fs.cp(path.join(source, file), path.join(stage, file), {
        recursive: true,
      });
    const stagedManifest = path.join(stage, "manifest.json");
    const built = JSON.parse(await fs.readFile(stagedManifest, "utf8"));
    if (built.version !== manifest.version)
      throw Error("Built manifest version differs from the release version");
    await fs.writeFile(
      stagedManifest,
      JSON.stringify({ ...built, key: releasePublicKey }, null, 2) + "\n",
    );
    const name = `browser-mods-v${manifest.version}.zip`;
    execFileSync("zip", ["-q", "-r", "-X", "-9", name, ...files], {
      cwd: stage,
    });
    await fs.copyFile(path.join(stage, name), path.join(output, name));
    console.log(path.join(output, name));
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
