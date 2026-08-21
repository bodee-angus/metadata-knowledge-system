import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("the release executable suppresses the Windows console subsystem", async () => {
  const main = await readFile(new URL("../src-tauri/src/main.rs", import.meta.url), "utf8");
  assert.match(main, /windows_subsystem\s*=\s*"windows"/);
  assert.match(main, /not\(debug_assertions\)/);
});
