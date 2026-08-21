import { readFile, writeFile } from "node:fs/promises";

const modelUrl = new URL("../src/model.js", import.meta.url);
const desktopUrl = new URL("../src/desktop.js", import.meta.url);
const appUrl = new URL("../src/app.js", import.meta.url);
const bundleUrl = new URL("../src/bundle.js", import.meta.url);

const modelSource = await readFile(modelUrl, "utf8");
const desktopSource = await readFile(desktopUrl, "utf8");
const appSource = await readFile(appUrl, "utf8");

const browserModel = modelSource.replace(/^export\s+/gm, "");
const browserDesktop = desktopSource.replace(/^export\s+/gm, "");
const browserApp = appSource.replace(
  /^(?:import\s*\{[\s\S]*?\}\s*from\s*["']\.\/(?:model|desktop)\.js["'];\s*){2}/,
  "",
);

if (browserApp === appSource) {
  throw new Error("Could not locate the model import in src/app.js.");
}

const banner = [
  "/*",
  " * Generated browser bundle for the MKS desktop prototype.",
  " * Edit src/model.js, src/desktop.js, or src/app.js, then run npm run build:preview.",
  " */",
  "",
].join("\n");

await writeFile(bundleUrl, `${banner}${browserModel}\n${browserDesktop}\n${browserApp}`, "utf8");
console.log("Built src/bundle.js");
