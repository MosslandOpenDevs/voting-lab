const { chromium } = require("playwright-core");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const fs = require("node:fs");
fs.mkdirSync("output", { recursive: true });
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 920 },
    });
    await page.goto(
      new URL("index.html", "file://" + process.cwd() + "/").href,
    );
    await page.click("#play");
    await page.waitForFunction(() => t === 1);
    assert.equal(await page.locator("i").count(), 9);
    assert.match(await page.innerText("#result"), /결선 B/);
    await page.screenshot({ path: "output/demo.png", fullPage: true });
    await page.click("#same");
    await page.locator("input").first().fill("6");
    await page.keyboard.press("Tab");
    assert.equal(await page.innerText("#total"), "10");
    await page.click("#reset");
    await page.setViewportSize({ width: 540, height: 960 });
    await page.evaluate(() => {
      window.onresize = null;
      document.body.className = "movie";
    });
    for (let i = 0; i < 180; i++) {
      const u = Math.min(1, Math.max(0, (i - 60) / 35));
      await page.evaluate(
        ({ u, i }) => {
          draw(u * u * (3 - 2 * u));
          if (i < 60) $("headline").textContent = "결과가 달라질까요?";
          if (i >= 35 && i <= 60)
            $("note").textContent = "3위 C 제외 · 두 표는 어디로?";
          if (i >= 135) $("note").textContent = "같은 9명 · 같은 선호 순위";
        },
        { u, i },
      );
      const file = "output/" + i + ".png";
      if (i === 0 || i === 35 || (i >= 61 && i <= 95) || i === 135)
        await page.screenshot({ path: file });
      else fs.copyFileSync("output/" + (i - 1) + ".png", file);
    }
  } finally {
    await browser.close();
  }
  const run = (...args) =>
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-y",
      "-filter_threads",
      "1",
      "-threads",
      "1",
      "-framerate",
      "10",
      "-i",
      "output/%d.png",
      ...args,
    ]);
  run(
    "-c:v",
    "libx264",
    "-threads",
    "1",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "output/short.mp4",
  );
  run("-ss", "5", "-t", "6", "-vf", "scale=324:-1", "output/preview.gif");
})();
