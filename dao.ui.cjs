const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 920 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(pathToFileURL(process.cwd() + "/index.html").href);
    await page.click("#language");
    await page.click("#dao");
    const results = () => page.locator("#bars b").allTextContents();
    assert.deepEqual(await results(), [
      "B leads",
      "A leads",
      "A leads",
      "B leads",
    ]);
    await page.screenshot({ path: "output/dao.png", fullPage: true });
    await page.fill("#whale", "100");
    assert.equal((await results())[1], "B leads");
    await page.click("#delegate");
    assert.deepEqual(await results(), Array(4).fill("B leads"));
    await page.click("#baseline");
    await page.locator(".member select").first().selectOption("2");
    assert.equal((await results())[1], "No quorum");
    await page.fill("#quorum", "0");
    assert.equal((await results())[1], "B leads");
    await page.click("#fixture");
    assert.equal((await results())[1], "A leads");
    const upload = async (votes) =>
      page.setInputFiles("#file", {
        name: "votes.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify({ data: { votes } })),
      });
    const v = {
      voter: "test",
      choice: 2,
      vp: 100,
      proposal: { id: "id", type: "single-choice", choices: ["A", "B"] },
    };
    await upload([v]);
    await page.waitForFunction(() =>
      document.querySelector("#source").textContent.startsWith("Imported"),
    );
    assert.equal((await results())[1], "B leads");
    await upload([v, v]);
    await page.waitForSelector("#error:not(:empty)");
    await page.click("#baseline");
    await page.setViewportSize({ width: 320, height: 740 });
    for (let i = 0; i < 2; i++) {
      await page.click("#lang");
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page.click("#back");
    await page.waitForSelector("#plot i");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
