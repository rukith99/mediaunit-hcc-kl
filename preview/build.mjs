// Builds preview/dist/index.html: the whole app in one self-contained page.
// Run with: node preview/build.mjs   (after `npm run build`, which produces the Tailwind CSS)
import { build } from "esbuild"
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs"

const res = await build({
  entryPoints: ["preview/entry.tsx"],
  bundle: true, minify: true, write: false, format: "iife", target: "es2020",
  jsx: "automatic", tsconfig: "tsconfig.json",
  loader: { ".webp": "dataurl", ".jpg": "dataurl", ".woff2": "dataurl" },
  alias: { "next/link": "./preview/shims/link.tsx", "next/image": "./preview/shims/image.tsx", "next/dynamic": "./preview/shims/dynamic.tsx" },
  define: { "process.env.NEXT_PUBLIC_DONATIONS_URL": '""', "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
  plugins: [{
    name: "preview-slip-reader",
    setup(b) {
      b.onResolve({ filter: /lib\/lab\/slip-reader-client$/ }, () => ({ path: new URL("./shims/slip-reader-client.ts", import.meta.url).pathname }))
      b.onResolve({ filter: /^server-only$/ }, () => ({ path: "server-only", namespace: "empty" }))
      b.onLoad({ filter: /.*/, namespace: "empty" }, () => ({ contents: "" }))
    },
  }],
})
const js = res.outputFiles[0].text.replace(/<\/script/g, "<\\/script")
const cssDir = ".next/static/chunks"
const css = readdirSync(cssDir).filter((f) => f.endsWith(".css")).map((f) => readFileSync(`${cssDir}/${f}`, "utf8")).join("\n")
  .replace(/@font-face\{[^}]*\}/g, "")
const html = `<!DOCTYPE html>
<html lang="en" class="h-full">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Crusaders' Media Lab · Holy Cross College, Kalutara</title>
<style>${css}</style>
</head>
<body class="min-h-full font-sans">
<div id="root"></div>
<script>${js}</script>
</body>
</html>`
mkdirSync("preview/dist", { recursive: true })
writeFileSync("preview/dist/index.html", html)
console.log("preview/dist/index.html", Math.round(html.length / 1024), "KB")
