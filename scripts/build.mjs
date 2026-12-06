import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { build, context } from "esbuild";

const shared = {
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  sourcemap: true,
  // ws is CommonJS and needs require() inside an ES module bundle.
  banner: { js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" },
};

// The main plugin, and the separate "Fluxer Local" plugin (own UUID, so main-plugin updates never replace it).
const targets = [
  { ...shared, entryPoints: ["src/plugin.ts"], outfile: "net.opland.fluxer.sdPlugin/bin/plugin.js" },
  { ...shared, entryPoints: ["src/plugin-local.ts"], outfile: "net.opland.fluxerlocal.sdPlugin/bin/plugin.js" },
];

// Fluxer Local reuses the main plugin's images; they are copied, not committed twice.
function copySharedAssets() {
  cpSync("net.opland.fluxer.sdPlugin/imgs", "net.opland.fluxerlocal.sdPlugin/imgs", { recursive: true });
}

// Fluxer Local's keys use Stream Deck states: write one SVG per state from the same glyphs the plugin draws with.
async function writeStateImages() {
  const out = await build({ entryPoints: ["src/render.ts"], bundle: true, format: "esm", platform: "node", write: false });
  const { stateImages } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`);
  const dir = "net.opland.fluxerlocal.sdPlugin/imgs/states";
  mkdirSync(dir, { recursive: true });
  for (const [name, svg] of Object.entries(stateImages())) writeFileSync(`${dir}/${name}.svg`, svg);
}

copySharedAssets();
await writeStateImages();
if (process.argv.includes("--watch")) {
  for (const options of targets) await (await context(options)).watch();
  console.log("watching…");
} else {
  await Promise.all(targets.map((options) => build(options)));
  for (const { outfile } of targets) console.log(`built ${outfile}`);
}
