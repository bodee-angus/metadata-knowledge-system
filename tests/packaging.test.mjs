import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("the release executable suppresses the Windows console subsystem", async () => {
  const main = await readFile(new URL("../src-tauri/src/main.rs", import.meta.url), "utf8");
  assert.match(main, /windows_subsystem\s*=\s*"windows"/);
  assert.match(main, /not\(debug_assertions\)/);
});

test("all package surfaces publish the same application version", async () => {
  const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const packageLock = JSON.parse(await readFile(new URL("../package-lock.json", import.meta.url), "utf8"));
  const cargoManifest = await readFile(new URL("../src-tauri/Cargo.toml", import.meta.url), "utf8");
  const tauriConfig = JSON.parse(await readFile(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));

  assert.equal(packageJson.version, "0.2.1");
  assert.equal(packageLock.version, packageJson.version);
  assert.equal(packageLock.packages[""].version, packageJson.version);
  assert.match(cargoManifest, new RegExp(`^version = "${packageJson.version.replaceAll(".", "\\.")}"$`, "m"));
  assert.equal(tauriConfig.version, packageJson.version);
});

test("the Windows artifact includes test guidance, checksum, and provenance", async () => {
  const workflow = await readFile(new URL("../.github/workflows/windows-alpha.yml", import.meta.url), "utf8");
  assert.match(workflow, /npm ci/);
  assert.match(workflow, /PRODUCT-TEST\.md/);
  assert.match(workflow, /SHA256SUMS\.txt/);
  assert.match(workflow, /BUILD-PROVENANCE\.txt/);
  assert.match(workflow, /cargo test --locked/);
  assert.match(workflow, /--bundles nsis -- --locked/);
  assert.match(workflow, /Source commit:/);
});
