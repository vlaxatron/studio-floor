import { build } from "esbuild";
import fs from "node:fs";
const js = (
  await build({
    entryPoints: ["web/app.js"],
    bundle: true,
    minify: true,
    write: false,
    loader: { ".glb": "base64" },
    legalComments: "inline",
  })
).outputFiles[0].text;
const font = (p) =>
  "data:font/woff2;base64," +
  fs.readFileSync("node_modules/" + p).toString("base64");
const css = fs
  .readFileSync("web/style.css", "utf8")
  .replace(
    "MANROPE",
    font("@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2"),
  )
  .replace(
    "PLEX",
    font(
      "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
    ),
  );
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync(
  "dist/index.html",
  fs
    .readFileSync("web/page.html", "utf8")
    .replace("/*CSS*/", () => css)
    .replace("/*JS*/", () => js.replace(/[ \t]+$/gm, "")),
);
