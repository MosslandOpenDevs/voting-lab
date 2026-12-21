const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
(async () => {
  require("node:fs").mkdirSync("output", { recursive: true });
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1200, height: 1000 },
      reducedMotion: "no-preference",
    });
    const url = pathToFileURL(process.cwd() + "/commons.html").href;
    const requests = [];
    p.on("request", (r) => {
      if (r.url().startsWith("http")) requests.push(r.url());
    });
    await p.goto(url);
    assert.equal(requests.length, 0);
    assert.match(await p.innerText("#source"), /저장본/);
    assert.equal(await p.locator("#history button").count(), 16);
    const cases = await p.evaluate(() => {
      let checked = 0;
      for (let total = 1; total <= 650; total++) {
        for (const option of document.querySelectorAll("#limit option")) {
          const limit = Number(option.value);
          const thresholds = cutoffs(total, limit);
          for (let a = 0; a <= total; a++) {
            for (let i = 0; i < 2; i++) {
              const passes = (x) =>
                i ? 100 * x >= limit * total : 2 * x > total;
              const delta = reversal(a, thresholds[i]);
              const end = a + delta;
              if (
                end < 0 ||
                end > total ||
                passes(end) === passes(a) ||
                passes(end - Math.sign(delta)) !== passes(a)
              )
                throw Error([total, limit, a, i, delta].join(","));
              checked++;
            }
          }
        }
      }
      return checked;
    });
    assert.equal(cases, 2122250);
    await p.click("#play");
    await p.waitForFunction(() => index === 1);
    await p.click("#play");
    await p.click("#next");
    assert.match(await p.innerText("#clock"), /2523/);
    assert.equal(await p.innerText("#majority"), "가결");
    assert.equal(await p.innerText("#flipHalf"), "찬성 → 반대 106표");
    assert.equal(
      await p.innerText("#flipHalfAfter"),
      "찬성 218 · 반대 218 → 동률 · 부결",
    );
    assert.equal(await p.innerText("#flipLimit"), "반대 → 찬성 25표");
    assert.equal(await p.innerText("#switchLimit"), "25표");
    assert.equal(await p.innerText("#addLimit"), "124표");
    assert.deepEqual(
      await p
        .locator("#differences option")
        .evaluateAll((os) => os.map((o) => o.value)),
      ["", "2523", "2524"],
    );
    await p.selectOption("#differences", "2524");
    assert.match(await p.innerText("#clock"), /2524/);
    await p.selectOption("#limit", "60");
    assert.ok(await p.isDisabled("#differences"));
    assert.equal(await p.innerText("#decision"), "가결");
    await p.selectOption("#limit", "80");
    await p.selectOption("#differences", "2523");
    await p.screenshot({ path: "output/commons-pc.png", fullPage: true });
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForSelector("#play", { state: "hidden", timeout: 2000 });
    await p.setViewportSize({ width: 360, height: 1280 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.selectOption("#differences", "2524");
    assert.equal(await p.innerText("#aye"), "찬성 357표");
    await p.selectOption("#differences", "2523");
    await p.screenshot({ path: "output/commons-mobile.png", fullPage: true });
    await p.evaluate(() => {
      const sample = (a, n) => [{ ...savedVotes[0], AyeCount: a, NoCount: n }];
      load(sample(5, 5), "합성 동률");
      for (const [a, n] of [
        [0, 0],
        [325, 326],
      ]) {
        let rejected = false;
        try {
          normalize(sample(a, n));
        } catch {
          rejected = true;
        }
        if (!rejected) throw Error("Invalid total accepted");
      }
    });
    assert.ok(await p.isDisabled("#differences"));
    assert.match(await p.innerText("#majority"), /동률/);
    assert.equal(await p.innerText("#flipHalfAfter"), "찬성 6 · 반대 4 → 가결");
    assert.deepEqual(await p.locator("tbody td").allTextContents(), [
      "1표",
      "3표",
      "1표",
      "15표",
    ]);
    await p.evaluate(() =>
      load([{ ...savedVotes[0], AyeCount: 520, NoCount: 130 }], "합성 경계"),
    );
    assert.equal(await p.innerText("#decision"), "가결");
    assert.equal(await p.innerText("#addLimit"), "0표");
    assert.equal(await p.innerText("#flipLimit"), "찬성 → 반대 1표");
    await p.selectOption("#limit", "90");
    assert.equal(await p.innerText("#addLimit"), "650표 (한도 초과)");
    await p.click("#saved");
    if (process.argv.includes("--online")) {
      await p.click("#fetch");
      await p.waitForFunction(() => !document.querySelector("#fetch").disabled);
      console.log(await p.innerText("#source"), await p.innerText("#status"));
      assert.match(await p.innerText("#source"), /공식 API/);
      assert.deepEqual(requests, [
        "https://commonsvotes-api.parliament.uk/data/divisions.json/search?take=16",
      ]);
      assert.ok(
        await p.evaluate(
          () =>
            rows.every((r) => Object.keys(r).length === 6) && rows.length > 0,
        ),
      );
      await p.click("#saved");
    }
    await p.route("https://commonsvotes-api.parliament.uk/**", (r) =>
      r.abort(),
    );
    await p.click("#fetch");
    await p.waitForFunction(() => !document.querySelector("#fetch").disabled);
    assert.match(await p.innerText("#status"), /실패/);
    assert.match(await p.innerText("#source"), /저장본/);
    console.log(
      "Replay, comparison, mobile, reduced motion and failure checks passed",
    );
  } finally {
    await browser.close();
  }
})();
