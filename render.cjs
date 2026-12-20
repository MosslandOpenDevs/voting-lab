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
    async function verifyDownload(expected) {
      const pending = page.waitForEvent("download");
      await page.click("#save");
      const download = await pending;
      assert.equal(download.suggestedFilename(), expected.rule + ".json");
      assert.deepEqual(
        JSON.parse(fs.readFileSync(await download.path(), "utf8")),
        expected,
      );
    }
    const first = { A: 4, B: 3, C: 2 };
    await verifyDownload({ rule: "plurality", winner: "A", rounds: [first] });
    const printCard = async () => {
      const pdf = await page.pdf({ format: "A4", printBackground: true });
      assert.equal(pdf.toString("latin1").match(/\/Type \/Page\b/g).length, 1);
    };
    await printCard();
    assert.equal(await page.innerText("#result"), "A 당선");
    await verifyDownload({ rule: "plurality", winner: "A", rounds: [first] });
    await page.click("#play");
    await page.waitForFunction(() => t === 1);
    assert.equal(await page.locator("i").count(), 9);
    assert.match(await page.innerText("#result"), /결선 B/);
    await page.screenshot({ path: "output/demo.png", fullPage: true });
    await verifyDownload({
      rule: "runoff",
      winner: "B",
      rounds: [first, { A: 4, B: 5 }],
    });
    await printCard();
    assert.match(await page.innerText("#result"), /결선 B/);
    await verifyDownload({
      rule: "runoff",
      winner: "B",
      rounds: [first, { A: 4, B: 5 }],
    });
    await page.setViewportSize({ width: 320, height: 700 });
    await page.evaluate(() => set([99, 0, 0, 0, 0, 0]));
    assert.equal(await page.locator("i").count(), 99);
    assert.ok(
      await page.evaluate(() => {
        const plot = $("plot").getBoundingClientRect();
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("i")].every((dot) => {
            const box = dot.getBoundingClientRect();
            return (
              box.width >= 6 &&
              box.left >= plot.left &&
              box.right <= plot.right &&
              box.top >= plot.top &&
              box.bottom <= plot.top + plot.height / 3
            );
          })
        );
      }),
    );
    await page.click("#same");
    await page.locator("input").first().fill("6");
    await page.keyboard.press("Tab");
    assert.equal(await page.innerText("#total"), "10");
    await page.click("#reset");
    await page.click("#language");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.click("#second");
    assert.match(await page.innerText("#result"), /Plurality A → Runoff B/);
    assert.doesNotMatch(
      (await page.innerText("body")).replace("한국어", ""),
      /[가-힣]/,
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.click("#tie");
    assert.equal(await page.innerText("#total"), "3");
    await page.click("#second");
    await verifyDownload({
      rule: "runoff",
      winner: "B",
      rounds: [
        { A: 1, B: 1, C: 1 },
        { A: 1, B: 2 },
      ],
    });
    await page.evaluate(() => set([1, 0, 0, 0, 0, 0]));
    assert.match(await page.innerText("header"), /1 voter$/);
    await page.click("#language");
    await page.click("#reset");
    assert.equal(await page.innerText("#total"), "9");
    await page.click("#first");
    if (process.argv.includes("--check")) return;
    await page.setViewportSize({ width: 540, height: 960 });
    await page.evaluate(() => {
      window.onresize = null;
      document.body.className = "movie";
      refresh(0);
    });
    for (let i = 0; i < 180; i++) {
      const u = Math.min(1, Math.max(0, (i - 60) / 35));
      await page.evaluate(
        ({ u, i }) => {
          draw(u * u * (3 - 2 * u));
          $("headline").textContent =
            i < 60 ? "결과가 달라질까요?" : "당선자가 바뀌었습니다.";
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
    await page.evaluate(() => {
      document.body.className = "paper";
      english = true;
      translate();
      refresh(0);
    });
    for (let i = 0; i < 30; i++) {
      const u = Math.max(0, Math.min(1, (i - 8) / 10));
      await page.evaluate((x) => draw(x), u * u * (3 - 2 * u));
      await page
        .locator("section")
        .screenshot({ path: "output/en" + i + ".png" });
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
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-threads",
    "1",
    "-filter_complex_threads",
    "1",
    "-framerate",
    "5",
    "-i",
    "output/en%d.png",
    "-filter_complex",
    "split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none",
    "output/overview.gif",
  ]);
  run("-ss", "5", "-t", "6", "-vf", "scale=324:-1", "output/preview.gif");
})();
