// Renders the README pictures into output/. Review them before copying.
const { chromium } = require("playwright-core");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const address = (file) => pathToFileURL(process.cwd() + "/").href + file;
fs.mkdirSync("output", { recursive: true });
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 800 },
    });
    for (const [file, en, ko] of [
      ["index.html", "ranked-en", "ranked-ko"],
      ["dao.html", "dao-preview", "dao-preview-ko"],
      ["commons.html", "commons-preview", "commons-preview-ko"],
    ])
      for (const [lang, name] of Object.entries({ en, ko })) {
        await page.goto("about:blank");
        await page.goto(address(file + "#" + lang));
        await page.screenshot({ path: `output/${name}.png` });
      }
    // One pass through the rules on a phone, five frames a second.
    await page.setViewportSize({ width: 480, height: 660 });
    await page.goto("about:blank");
    await page.goto(address("index.html#en"));
    let frame = 0;
    const hold = async (seconds) => {
      for (let i = 0; i < seconds * 5; i++) {
        await page.screenshot({
          path: `output/frame${String(frame++).padStart(3, "0")}.png`,
        });
        await page.waitForTimeout(120);
      }
    };
    await hold(2);
    for (const rule of ["runoff", "borda", "pairwise"]) {
      await page.click(`[data-rule="${rule}"]`);
      await hold(rule === "runoff" ? 4 : 2.4);
    }
  } finally {
    await browser.close();
  }
  execFileSync("ffmpeg", [
    ..."-loglevel error -y -framerate 5 -i output/frame%03d.png".split(" "),
    "-filter_complex",
    "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none",
    "output/overview.gif",
  ]);
})();
