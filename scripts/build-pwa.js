#!/usr/bin/env node
/**
 * Package the static export as a PWA distribution.
 *
 * With `output: "export"` (see next.config.ts), `next build` already produces a
 * complete static site in `out/`: HTML for every route, `_next/` assets,
 * `public/` assets (including `manifest.json` and the generated `sw.js`).
 * Packaging is therefore a copy of `out/` plus build metadata.
 *
 * The previous implementation copied `public/` and `.next/static/` instead,
 * which produced a directory with **no HTML at all** - uploading it served 404s
 * everywhere - and it shelled out to `cp -r`, which only works where Git's Unix
 * tools happen to be on PATH (so it broke on plain Windows).
 */

const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "out");
const distDir = path.join(root, "pwa-dist");

console.log("🚀 Building PWA static assets...\n");

console.log("📦 Building the static export...");
// `pnpm` is a shell shim on Windows (.cmd), so this has to go through the shell.
execSync("pnpm build", { cwd: root, stdio: "inherit" });

const indexPath = path.join(outDir, "index.html");
if (!fs.existsSync(indexPath)) {
  console.error(
    "❌ out/index.html is missing. Is `output: \"export\"` still set in next.config.ts?",
  );
  process.exit(1);
}

console.log("\n📂 Creating pwa-dist...");
fs.rmSync(distDir, { recursive: true, force: true });
fs.cpSync(outDir, distDir, { recursive: true });

// A missing route or service worker here would only surface after deployment.
const required = [
  "index.html",
  "character.html",
  "character-cards.html",
  "404.html",
  "manifest.json",
  "sw.js",
];
const missing = required.filter((file) => !fs.existsSync(path.join(distDir, file)));
if (missing.length > 0) {
  console.error(`❌ pwa-dist is missing: ${missing.join(", ")}`);
  process.exit(1);
}

const version = require("../package.json").version;
const builtAt = new Date().toISOString();

fs.writeFileSync(
  path.join(distDir, "pwa-info.json"),
  JSON.stringify(
    {
      name: require("../package.json").name,
      version,
      type: "PWA static export",
      buildDate: builtAt,
      entryPoints: ["index.html", "character.html", "character-cards.html"],
      files: {
        serviceWorker: "sw.js",
        manifest: "manifest.json",
        icons: [
          "icon-48x48.png",
          "icon-72x72.png",
          "icon-96x96.png",
          "icon-144x144.png",
          "icon-192x192.png",
          "icon.png",
        ],
      },
      instructions: {
        deployment: "Upload everything in this directory to the web root.",
        requirements: "HTTPS is required for service workers and installation.",
        routing:
          "Extensionless paths must map to the matching .html file (e.g. /character -> character.html).",
      },
    },
    null,
    2,
  ),
);

fs.writeFileSync(
  path.join(distDir, "README.md"),
  `# ${require("../package.json").name} PWA distribution

Static export packaged for hosting as a PWA.

- \`*.html\` - prerendered pages (\`/\`, \`/character\`, \`/character-cards\`, 404)
- \`_next/\` - compiled JS/CSS
- \`manifest.json\`, \`sw.js\`, \`workbox-*.js\` - PWA plumbing
- \`pwa-info.json\` - build metadata

## Deploy

1. Upload the contents of this directory to your web root.
2. Serve over HTTPS (service workers require it).
3. Map extensionless paths to their \`.html\` file, otherwise deep links 404.
   Example nginx: \`try_files $uri $uri.html $uri/ =404;\`

## Verify

Open the deployed URL over HTTPS, then check DevTools -> Application ->
Service Workers / Manifest.

Build date: ${builtAt}
Version: ${version}
`,
);

const bytes = (dir) => {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? bytes(full) : fs.statSync(full).size;
  }
  return total;
};

console.log(`\n🎉 pwa-dist ready: ${(bytes(distDir) / 1024 / 1024).toFixed(1)} MB`);
console.log(`📁 ${distDir}`);
