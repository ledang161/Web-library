// Reproduce the locally served font/icon assets. No CDN is used at runtime.
const fs = require("node:fs/promises");
const path = require("node:path");
async function main() {
  const root = path.join(__dirname, "..");
  const assets = path.join(root, "public/assets");
  await fs.mkdir(path.join(assets, "fonts"), { recursive: true });
  await fs.mkdir(path.join(assets, "icons"), { recursive: true });
  let css = "";
  for (const weight of [400, 500, 600, 700]) {
    let rules = await fs.readFile(
      path.join(
        root,
        "node_modules/@fontsource/be-vietnam-pro",
        weight + ".css",
      ),
      "utf8",
    );
    rules = rules
      .replace(/, url\([^)]*\.woff\) format\('woff'\)/g, "")
      .replaceAll("./files/", "../assets/fonts/");
    css += rules + "\n";
    for (const subset of ["latin", "latin-ext", "vietnamese"]) {
      const name = `be-vietnam-pro-${subset}-${weight}-normal.woff2`;
      await fs.copyFile(
        path.join(root, "node_modules/@fontsource/be-vietnam-pro/files", name),
        path.join(assets, "fonts", name),
      );
    }
  }
  await fs.writeFile(path.join(root, "public/css/fonts.css"), css);
  await fs.copyFile(
    path.join(root, "node_modules/@fontsource/be-vietnam-pro/LICENSE"),
    path.join(assets, "fonts/LICENSE.txt"),
  );
  const names = [
    "book-open",
    "library",
    "search",
    "arrow-right",
    "arrow-up-right",
    "chevron-right",
    "chevron-left",
    "menu",
    "x",
    "layout-dashboard",
    "books",
    "book-copy",
    "users",
    "clipboard-list",
    "book-check",
    "calendar-clock",
    "bookmark",
    "bell",
    "chart-no-axes-combined",
    "settings",
    "log-out",
    "eye",
    "eye-off",
    "sliders-horizontal",
    "layout-grid",
    "list",
    "plus",
    "check",
    "clock",
    "upload",
    "image",
    "circle-alert",
    "circle-check",
    "info",
    "shield-check",
    "refresh-cw",
    "graduation-cap",
    "file-text",
    "archive",
    "circle-help",
    "heart-handshake",
    "check-check",
  ];
  const symbols = [];
  for (const name of names) {
    let svg;
    try {
      svg = await fs.readFile(
        path.join(root, "node_modules/lucide-static/icons", name + ".svg"),
        "utf8",
      );
    } catch {
      continue;
    }
    symbols.push(
      `<symbol id="${name}" viewBox="0 0 24 24">${svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>[\s\S]*$/, "")}</symbol>`,
    );
  }
  await fs.writeFile(
    path.join(assets, "icons/sprite.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join("\n")}</svg>`,
  );
  await fs.copyFile(
    path.join(root, "node_modules/lucide-static/LICENSE"),
    path.join(assets, "icons/LICENSE.txt"),
  );
  console.log("Local font and icon assets prepared.");
}
if (require.main === module)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
