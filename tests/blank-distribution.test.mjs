import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

async function filesUnder(relativeDirectory) {
  const directory = path.join(repositoryRoot, relativeDirectory);
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const relativePath = path.join(relativeDirectory, entry.name);
    return entry.isDirectory() ? filesUnder(relativePath) : [relativePath];
  }));
  return nested.flat();
}

async function distributionSource() {
  const paths = [
    ...(await filesUnder("src")),
    ...(await filesUnder("src-tauri/src")),
  ].filter((file) => /\.(?:html|js|rs)$/.test(file));
  return Promise.all(paths.map(async (file) => ({
    file,
    text: await readFile(path.join(repositoryRoot, file), "utf8"),
  })));
}

test("the installable application contains no former fixture or Snapshot domain records", async () => {
  const forbidden = [
    "Northland Temporary Trip Permit",
    "Temporary Trip Permit Template",
    "Tractor 12 4581",
    "Aster Freight Demonstration",
    "Northland Transport Authority",
    "TP 10482",
    "permitTemplate",
    "recentRecords",
    "seed_demo_workspace",
    "seed_fields",
    "DEMO_TEMPLATE_ID",
    "DEMO_INSTANCE_ID",
    "Snapshot(20260820-215245).md",
    "Import Snapshot",
    "Import a Snapshot",
    "import_snapshot",
    "snapshotPath",
  ];
  const sources = await distributionSource();
  for (const { file, text } of sources) {
    for (const marker of forbidden) {
      assert.equal(text.includes(marker), false, `${file} bundles forbidden domain data: ${marker}`);
    }
  }
});

test("version 3 uses a fresh database and cannot open the fixture-bearing Alpha database", async () => {
  const library = await readFile(path.join(repositoryRoot, "src-tauri/src/lib.rs"), "utf8");
  assert.match(library, /metadata-knowledge-system-v3\.sqlite3/);
  assert.doesNotMatch(library, /join\("metadata-knowledge-system\.sqlite3"\)/);
});

test("the packaged renderer tree contains no Snapshot or database payload", async () => {
  const rendererFiles = await filesUnder("src");
  assert.equal(rendererFiles.some((file) => /snapshot/i.test(path.basename(file))), false);
  assert.equal(rendererFiles.some((file) => /\.(?:sqlite3?|db)$/i.test(file)), false);
});

test("source attachments are absent rather than exposed as an unfinished workspace", async () => {
  const index = await readFile(path.join(repositoryRoot, "src/index.html"), "utf8");
  const navigation = await readFile(path.join(repositoryRoot, "src/navigation.js"), "utf8");
  const application = await readFile(path.join(repositoryRoot, "src/app.js"), "utf8");
  assert.doesNotMatch(index, /#\/sources|source-count/);
  assert.doesNotMatch(navigation, /["']sources["']/);
  assert.doesNotMatch(application, /renderSources|renderSourceDetail|#\/sources/);
});
