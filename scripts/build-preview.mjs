import { readFile, writeFile } from "node:fs/promises";

const calculationsUrl = new URL("../src/calculations.js", import.meta.url);
const modelUrl = new URL("../src/model.js", import.meta.url);
const navigationUrl = new URL("../src/navigation.js", import.meta.url);
const desktopUrl = new URL("../src/desktop.js", import.meta.url);
const graphUrl = new URL("../src/graph.js", import.meta.url);
const intrinsicValuesUrl = new URL("../src/intrinsic-values.js", import.meta.url);
const appUrl = new URL("../src/app.js", import.meta.url);
const bundleUrl = new URL("../src/bundle.js", import.meta.url);

const calculationsSource = await readFile(calculationsUrl, "utf8");
const modelSource = await readFile(modelUrl, "utf8");
const navigationSource = await readFile(navigationUrl, "utf8");
const desktopSource = await readFile(desktopUrl, "utf8");
const graphSource = await readFile(graphUrl, "utf8");
const intrinsicValuesSource = await readFile(intrinsicValuesUrl, "utf8");
const appSource = await readFile(appUrl, "utf8");

const withoutModuleImport = (source, moduleName) => source.replace(
  new RegExp(`^import\\s*\\{[\\s\\S]*?\\}\\s*from\\s*["']\\./${moduleName}\\.js["'];\\s*`, "m"),
  "",
);
const browserCalculations = calculationsSource.replace(/^export\s+/gm, "");
const browserModel = withoutModuleImport(modelSource, "calculations").replace(/^export\s+/gm, "");
const browserNavigation = navigationSource.replace(/^export\s+/gm, "");
const browserDesktop = desktopSource.replace(/^export\s+/gm, "");
const browserGraph = graphSource.replace(/^export\s+/gm, "");
const browserIntrinsicValues = intrinsicValuesSource.replace(/^export\s+/gm, "");
let browserApp = appSource;
for (const moduleName of ["calculations", "model", "navigation", "desktop", "graph", "intrinsic-values"]) browserApp = withoutModuleImport(browserApp, moduleName);

if (browserApp === appSource) {
  throw new Error("Could not locate Clade's module imports in src/app.js.");
}

const banner = [
  "/*",
  " * Generated browser bundle for Clade.",
  " * Edit the modules in src/, then run npm run build:preview.",
  " */",
  "",
].join("\n");

await writeFile(bundleUrl, `${banner}${browserCalculations}\n${browserModel}\n${browserNavigation}\n${browserDesktop}\n${browserGraph}\n${browserIntrinsicValues}\n${browserApp}`, "utf8");
console.log("Built src/bundle.js");
