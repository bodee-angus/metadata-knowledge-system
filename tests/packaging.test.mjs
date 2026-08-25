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
  const cargoLock = await readFile(new URL("../src-tauri/Cargo.lock", import.meta.url), "utf8");
  const tauriConfig = JSON.parse(await readFile(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));

  assert.equal(packageJson.version, "0.7.0");
  assert.equal(packageLock.version, packageJson.version);
  assert.equal(packageLock.packages[""].version, packageJson.version);
  assert.match(cargoManifest, new RegExp(`^version = "${packageJson.version.replaceAll(".", "\\.")}"$`, "m"));
  assert.match(cargoLock, new RegExp(`name = "metadata-knowledge-system"\\r?\\nversion = "${packageJson.version.replaceAll(".", "\\.")}"`));
  assert.equal(tauriConfig.version, packageJson.version);
  assert.equal(tauriConfig.productName, "Clade");
  assert.equal(tauriConfig.mainBinaryName, "Clade");
});

test("the locked Windows artifact is self-describing", async () => {
  const workflow = await readFile(new URL("../.github/workflows/windows-alpha.yml", import.meta.url), "utf8");
  assert.match(workflow, /npm ci/);
  assert.match(workflow, /npm run build:preview/);
  assert.match(workflow, /git diff --exit-code -- src\/bundle\.js/);
  assert.match(workflow, /PRODUCT-TEST\.md/);
  assert.match(workflow, /ARCHITECTURE\.md/);
  assert.match(workflow, /SHA256SUMS\.txt/);
  assert.match(workflow, /BUILD-PROVENANCE\.txt/);
  assert.match(workflow, /RELEASE-MANIFEST\.txt/);
  assert.match(workflow, /cargo test --locked/);
  assert.match(workflow, /--bundles nsis -- --locked/);
  assert.match(workflow, /Source commit:/);
  assert.match(workflow, /Rust verbose:/);
  assert.match(workflow, /Runner architecture:/);
  assert.match(workflow, /package-lock\.json SHA-256:/);
  assert.match(workflow, /Cargo\.lock SHA-256:/);
  assert.match(workflow, /Clade-Windows-Product-Test-\$version/);
  assert.match(workflow, /Product: Clade/);
  assert.match(workflow, /Workspace catalog: workspace-catalog\.json/);
  assert.match(workflow, /Workspace databases: workspaces\/<opaque-workspace-id>\.sqlite3/);
  assert.match(workflow, /Workspace Files root: user-selected per workspace; imports blocked until configured/);
  assert.match(workflow, /Workspace Files hierarchy: Inbox; Templates\/<lineage>\/Instances\/<instance>; Archive; stable-ID suffixes/);
  assert.match(workflow, /Workspace deletion removes selected external Workspace Files root: false/);
  assert.match(workflow, /cohesive 14px rounded collection shells/);
  assert.match(workflow, /Function Fields; Analytics charts/);
  assert.match(workflow, /Fresh or newly created workspace content: 0 Templates; 0 Fields; 0 Instances/);
  assert.match(workflow, /Legacy 0\.3 workspace: copied into one isolated catalog workspace when present/);
  assert.match(workflow, /Legacy 0\.3 rollback backup retained byte-for-byte when present: metadata-knowledge-system-v3\.sqlite3/);
  assert.match(workflow, /Data shared between workspaces: false/);
  assert.match(workflow, /Snapshot or demonstration data bundled: false/);
  assert.doesNotMatch(workflow, /Windows-Alpha-0\.2\.1/);

  const previewBuild = workflow.indexOf("npm run build:preview");
  const bundleGate = workflow.indexOf("git diff --exit-code -- src/bundle.js");
  const rustTests = workflow.indexOf("cargo test --locked");
  const installerBuild = workflow.indexOf("npm run tauri:build");
  assert.ok(previewBuild < bundleGate, "the bundle must be regenerated before it is verified");
  assert.ok(bundleGate < rustTests, "a stale bundle must fail before Rust tests begin");
  assert.ok(rustTests < installerBuild, "the governed repository must pass before packaging");
});
