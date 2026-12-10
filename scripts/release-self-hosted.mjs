import { execFileSync } from "node:child_process";
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
} from "node:crypto";
import { constants } from "node:fs";
import * as fs from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual, parseArgs } from "node:util";

const root = fileURLToPath(new URL("..", import.meta.url));
const directory = resolve(
  process.env.XDG_STATE_HOME || join(homedir(), ".local/state"),
  "browser-mods/self-hosted",
);
const worker = "dovie-browser-mods-updates";
const keyPath = join(directory, "signing.pem");
const backup = join(directory, "signing.pem.gpg");
const configPath = join(directory, "release.json");
const versionPattern = "(?:0|[1-9][0-9]*)(?:\\.(?:0|[1-9][0-9]*)){2}";
const { values } = parseArgs({
  options: {
    init: { type: "boolean" },
    backup: { type: "boolean" },
    prepare: { type: "boolean" },
    "browser-test": { type: "string", multiple: true },
    origin: { type: "string" },
    account: { type: "string" },
  },
});

function run(command, args, cwd = root) {
  execFileSync(command, args, { cwd, stdio: "inherit" });
}

async function json(path) {
  return JSON.parse(await fs.readFile(path, "utf8"));
}

function extensionId(key) {
  const publicKey = createPublicKey(createPrivateKey(key)).export({
    type: "spki",
    format: "der",
  });
  return createHash("sha256")
    .update(publicKey)
    .digest("hex")
    .slice(0, 32)
    .replace(/[0-9a-f]/g, (hex) => "abcdefghijklmnop"[parseInt(hex, 16)]);
}

function validOrigin(origin) {
  return new RegExp(`^https://${worker}\\.[a-z0-9-]+\\.workers\\.dev$`).test(
    origin,
  );
}

function filename(version) {
  return `browser-mods-${version}.crx`;
}

function updateXml({ origin, id }, version) {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<gupdate xmlns="http://www.google.com/update2/response" protocol="2.0">\n' +
    `  <app appid="${id}">\n` +
    `    <updatecheck codebase="${origin}/browser-mods/${filename(version)}" version="${version}"/>\n` +
    "  </app>\n</gupdate>\n"
  );
}

async function fetchAsset(url) {
  return fetch(url, { redirect: "error", signal: AbortSignal.timeout(30_000) });
}

async function publishedVersion(config, feed) {
  const response = await fetchAsset(feed);
  if (response.status === 404) return null;
  if (!response.ok)
    throw Error(`Reading update feed returned HTTP ${response.status}.`);
  const body = await response.text();
  const version = body.match(new RegExp(`version="(${versionPattern})"`))?.[1];
  if (!version || body !== updateXml(config, version))
    throw Error(
      "The published update feed does not match this release identity.",
    );
  return version;
}

function isNewer(version, previous) {
  const parts = version.split(".").map(Number);
  const old = previous.split(".").map(Number);
  const difference = parts.findIndex((part, index) => part !== old[index]);
  return difference >= 0 && parts[difference] > old[difference];
}

async function pack(work, manifest, feed) {
  const source = join(work, "extension");
  await fs.cp(join(root, ".output/chrome-mv3"), source, { recursive: true });
  const generatedPath = join(source, "manifest.json");
  const generated = await json(generatedPath);
  if (generated.version !== manifest.version)
    throw Error("Built manifest version differs from the source manifest.");
  await fs.writeFile(
    generatedPath,
    JSON.stringify({ ...generated, update_url: feed }, null, 2),
  );
  run(process.env.BROWSER_MODS_CHROME || "/usr/bin/google-chrome-stable", [
    `--user-data-dir=${join(work, "packer-profile")}`,
    `--pack-extension=${source}`,
    `--pack-extension-key=${keyPath}`,
  ]);
  const crx = await fs.readFile(`${source}.crx`);
  if (
    crx.length < 12 ||
    crx.toString("ascii", 0, 4) !== "Cr24" ||
    crx.readUInt32LE(4) !== 3
  )
    throw Error("Chrome did not produce a CRX3 package.");
  const zip = join(work, "payload.zip");
  await fs.writeFile(zip, crx.subarray(12 + crx.readUInt32LE(8)));
  const packed = JSON.parse(
    execFileSync("unzip", ["-p", zip, "manifest.json"], { encoding: "utf8" }),
  );
  if (packed.version !== manifest.version || packed.update_url !== feed)
    throw Error("Packed manifest has the wrong release metadata.");
  if (!isDeepStrictEqual(packed.commands, generated.commands))
    throw Error(
      "Packed command descriptions or defaults differ from the build.",
    );
  return crx;
}

async function initialize() {
  if (
    !validOrigin(values.origin) ||
    !/^[a-f0-9]{32}$/.test(values.account ?? "")
  )
    throw Error(
      "--init requires the Worker --origin and Cloudflare --account ID.",
    );
  const existing = await fs.readFile(keyPath).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (!existing) {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    await fs.writeFile(
      keyPath,
      privateKey.export({ type: "pkcs8", format: "pem" }),
      {
        mode: 0o600,
        flag: "wx",
      },
    );
  }
  const id = extensionId(await fs.readFile(keyPath));
  const config = { origin: values.origin, account: values.account, id };
  await fs.writeFile(configPath, JSON.stringify(config, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
  console.log(
    `Extension ID: ${id}\nUpdate URL: ${config.origin}/browser-mods/updates.xml`,
  );
}

async function backUpKey() {
  const work = await fs.mkdtemp(join(directory, "backup-"));
  try {
    const encrypted = join(work, "signing.pem.gpg");
    run("gpg", [
      "--symmetric",
      "--cipher-algo",
      "AES256",
      "--output",
      encrypted,
      keyPath,
    ]);
    await fs.copyFile(encrypted, backup, constants.COPYFILE_EXCL);
    await fs.chmod(backup, 0o600);
    console.log(`Encrypted signing key backup: ${backup}`);
  } finally {
    await fs.rm(work, { recursive: true, force: true });
  }
}

async function release() {
  const config = await json(configPath);
  if (
    !validOrigin(config.origin) ||
    !/^[a-f0-9]{32}$/.test(config.account ?? "")
  )
    throw Error("Invalid Cloudflare release configuration.");
  const key = await fs.lstat(keyPath);
  if (!key.isFile() || key.mode & 0o077)
    throw Error(
      "The signing key must be a regular file accessible only to its owner.",
    );
  if (extensionId(await fs.readFile(keyPath)) !== config.id)
    throw Error("Signing key does not match the configured extension ID.");
  const manifest = await json(join(root, "manifest.json"));
  const pkg = await json(join(root, "package.json"));
  const { version } = manifest;
  if (
    version !== pkg.version ||
    !new RegExp(`^${versionPattern}$`).test(version) ||
    version.split(".").some((part) => Number(part) > 65535)
  )
    throw Error(
      "Manifest and package versions must match and be valid Chrome versions.",
    );
  const feed = `${config.origin}/browser-mods/updates.xml`;
  if (process.env.BROWSER_MODS_YOUTUBE_CLIENT_ID === undefined) {
    try {
      process.env.BROWSER_MODS_YOUTUBE_CLIENT_ID = (
        await fs.readFile(join(directory, "youtube-client-id.txt"), "utf8")
      ).trim();
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  if (!process.env.BROWSER_MODS_SHORTCUT_LABELS) {
    const labels = join(directory, "shortcut-labels.json");
    try {
      await fs.access(labels, constants.R_OK);
      process.env.BROWSER_MODS_SHORTCUT_LABELS = labels;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  let previous = null;
  if (values.prepare) {
    run("npm", ["run", "build"]);
  } else {
    if (execFileSync("git", ["status", "--porcelain"], { cwd: root }).length)
      throw Error("Commit the release changes before publishing.");
    await fs.access(backup);
    previous = await publishedVersion(config, feed);
    if (previous && !isNewer(version, previous))
      throw Error(
        `Release ${version} must be newer than the published ${previous}.`,
      );
    const browserTests = values["browser-test"] ?? [];
    const packaged = new Set(
      pkg.scripts["test:browser"]
        .split(" && ")
        .map((command) => command.trim()),
    );
    for (const name of browserTests)
      if (!packaged.has(`node tests/${name}.cjs`))
        throw Error(`Unknown packaged browser test: ${name}`);
    run("npm", ["run", "verify"]);
    if (browserTests.length) {
      for (const name of new Set(browserTests))
        run(process.execPath, [`tests/${name}.cjs`]);
    } else {
      run("npm", ["run", "test:browser"]);
    }
  }

  const work = await fs.mkdtemp(join(tmpdir(), "browser-mods-release-"));
  try {
    const crx = await pack(work, manifest, feed);
    const archive = join(directory, values.prepare ? "prepared" : "releases");
    await fs.mkdir(archive, { mode: 0o700, recursive: true });
    const artifact = join(archive, filename(version));
    await fs.writeFile(artifact, crx, { mode: 0o600 });
    if (values.prepare) {
      console.log(artifact);
      return;
    }
    const assets = join(work, "public");
    const extension = join(assets, "browser-mods");
    await fs.mkdir(extension, { recursive: true });
    if (previous) {
      const oldName = filename(previous);
      const response = await fetchAsset(
        `${config.origin}/browser-mods/${oldName}`,
      );
      if (!response.ok)
        throw Error(
          "The previous CRX is unavailable. Restore it before publishing.",
        );
      await fs.writeFile(
        join(extension, oldName),
        Buffer.from(await response.arrayBuffer()),
      );
    }
    await fs.writeFile(join(extension, filename(version)), crx);
    await fs.writeFile(
      join(extension, "updates.xml"),
      updateXml(config, version),
    );
    await fs.writeFile(
      join(assets, "_headers"),
      "/browser-mods/updates.xml\n  Content-Type: application/xml\n  Cache-Control: no-cache\n/browser-mods/*.crx\n  Content-Type: application/x-chrome-extension\n  Cache-Control: public, max-age=31536000, immutable\n",
    );
    await fs.writeFile(
      join(work, "package.json"),
      JSON.stringify({ name: worker, private: true }),
    );
    if ((await publishedVersion(config, feed)) !== previous)
      throw Error(
        "The remote feed changed during the build. Retry after checking the active deployment.",
      );
    execFileSync("cf", ["deploy", "./public"], {
      cwd: work,
      env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: config.account },
      stdio: "inherit",
    });
    const packageUrl = `${config.origin}/browser-mods/${filename(version)}`;
    for (let attempt = 0; attempt < 15; attempt++) {
      if (attempt) await delay(2000);
      if ((await publishedVersion(config, feed)) !== version) continue;
      const response = await fetchAsset(packageUrl);
      if (
        response.ok &&
        response.headers.get("content-type") ===
          "application/x-chrome-extension" &&
        Buffer.from(await response.arrayBuffer()).equals(crx)
      ) {
        console.log(
          `Verified Browser Mods ${version} (${config.id}) at ${feed}`,
        );
        return;
      }
    }
    throw Error(
      "The deployment completed, but the live feed and signed CRX could not both be verified.",
    );
  } finally {
    await fs.rm(work, { recursive: true, force: true });
  }
}

async function main() {
  if (
    [values.init, values.backup, values.prepare].filter(Boolean).length > 1 ||
    (!values.init && (values.origin || values.account)) ||
    (values["browser-test"] && (values.init || values.backup || values.prepare))
  )
    throw Error(
      "Choose one operation: --init --origin URL --account ID, --backup, --prepare, or publish.",
    );
  await fs.mkdir(directory, { mode: 0o700, recursive: true });
  const lock = join(directory, "release.lock");
  await fs.mkdir(lock).catch((error) => {
    if (error.code !== "EEXIST") throw error;
    throw Error(
      `A release is in progress. If it was interrupted, remove the empty lock at ${lock}.`,
    );
  });
  try {
    if (values.init) await initialize();
    else if (values.backup) await backUpKey();
    else await release();
  } finally {
    await fs.rmdir(lock);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
