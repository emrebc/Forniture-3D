import { readFileSync as read, writeFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
const dir = resolve("dist/portable");
const txt = (f) => read(resolve(dir, f), "utf8");
const data = (f, type) =>
  "data:" + type + ";base64," + read(resolve(dir, f)).toString("base64");
const assets = readdirSync(resolve(dir, "assets"));
const files = (type) => assets.filter((n) => n.endsWith(type));
if (files(".js").length !== 1 || files(".css").length !== 1)
  throw Error("Expected a single JS and CSS file");
const all = Object.fromEntries(
  readdirSync(resolve(dir, "models")).map((n) => [
    n.split(".")[0],
    data("models/" + n, "image/webp"),
  ]),
);
const script = txt("assets/" + files(".js")[0]).replace(
  /<\/script/gi,
  "<\\/script",
);
const styles = txt("assets/" + files(".css")[0]).replace(
  /url\(["']?(?:\.\/)?([\w-]+\.woff2)["']?\)/g,
  (_, font) => "url(" + data("assets/" + font, "font/woff2") + ")",
);
const logo = data("forniture-3d.svg", "image/svg+xml");
const html = txt("index.html")
  .replace(/<script [^>]*><\/script>/, "")
  .replace(
    /<link rel="stylesheet"[^>]*>/,
    () => "<style>" + styles + "</style>",
  )
  .replace("./forniture-3d.svg", logo)
  .replace(
    "</body>",
    () =>
      '<script type="module">window.forniture3DAssets=' +
      JSON.stringify({ ...all, logo }) +
      ";\n" +
      script +
      "</script></body>",
  );
const credits = txt("THIRD-PARTY-NOTICES.txt")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;");
writeFileSync(
  resolve("dist/Forniture-3D.html"),
  html.replace(
    "</body>",
    () =>
      '<template id="third-party-notices">' + credits + "</template></body>",
  ),
);

// Standalone review copy opens directly on the furnished 110 m² project.
writeFileSync(
  resolve("dist/Forniture-3D-110.html"),
  read(resolve("dist/Forniture-3D.html"), "utf8").replace(
    "<head>",
    '<head><meta name="forniture-3d-daire" content="110">',
  ),
);
