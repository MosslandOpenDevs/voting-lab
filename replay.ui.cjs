const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const layout = require("./layout.cjs");
const { stationFixture, ballots } = require("./replay.test.cjs");
const url = pathToFileURL(process.cwd() + "/replay.html").href;
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const errors = [];
  try {
    for (const [width, height] of [
      [320, 800],
      [390, 844],
      [820, 1180],
      [1440, 900],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        locale: "ko-KR",
        hasTouch: width < 1000,
        reducedMotion: width === 390 ? "reduce" : "no-preference",
      });
      p.setDefaultTimeout(4000);
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (r) => {
        if (/^https?:/.test(r.url())) errors.push(r.url());
      });
      const click = (s) => (width < 1000 ? p.tap(s) : p.click(s));
      const upload = async (data) => {
        await p.setInputFiles("#replayFile", {
          name: "sample.json",
          mimeType: "application/json",
          buffer: Buffer.isBuffer(data)
            ? data
            : Buffer.from(JSON.stringify(data)),
        });
      };
      const save = async (s) => {
        const [file] = await Promise.all([
          p.waitForEvent("download"),
          click(s),
        ]);
        return JSON.parse(readFileSync(await file.path(), "utf8"));
      };
      await p.goto(url.replace("replay.html", "index.html"));
      await click('#pages a[href^="replay.html"]');
      assert.equal(await p.inputValue("#language"), "ko");
      for (const lang of ["ko", "en", "ja"]) {
        await p.goto(url + "#" + lang);
        await p.reload();
        const label = lang + " " + width;
        assert.equal(await p.inputValue("#language"), lang);
        assert.match(
          await p.innerText("#summary"),
          /A · 15.*B · 12.*A · 1.*B · 2/s,
        );
        assert.equal(await p.locator(".districtMargins span").count(), 3);
        assert.match(
          await p.innerText(".districtMargins"),
          /G1.*A.*7.*G2.*B.*2.*G3.*B.*2/s,
        );
        await layout(p, lang, label);
        if (lang === "ko")
          await p.screenshot({
            path: "output/replay-" + width + ".png",
            fullPage: true,
          });
        await click("#chart button:nth-child(2)");
        await p.locator("#omit").press("Enter");
        assert.match(
          await p.innerText("#summary"),
          /A · 14.*B · 9.*A · 1.*B · 1/s,
        );
        const edited = await save("#save");
        assert.deepEqual(edited.rows, [
          ["G1", 12, 5],
          ["G2", 2, 4],
        ]);
        assert.deepEqual(await save("#original"), ballots);
        await upload(edited);
        await p.waitForFunction(
          () => document.querySelector("#chart").children.length === 2,
        );
        await p.fill("#countA", "");
        assert.ok(await p.isDisabled("#save"));
        await p.fill("#countA", "5000001");
        assert.ok(await p.isDisabled("#save"));
        await p.fill("#countA", "5");
        assert.match(await p.innerText("#summary"), /A · 7.*B · 9/s);
        assert.equal((await save("#save")).rows[0][1], 5);
        await click("#reset");
        assert.equal(await p.inputValue("#countA"), "12");
        const file = stationFixture();
        await upload(file);
        await p.waitForSelector("#cap");
        assert.equal(await p.locator("#gaps i").count(), 52);
        assert.match(await p.innerText("#reason"), /130.*100.*26.*0/s);
        assert.match(
          await p.innerText("#summary"),
          /132,600.*57,200.*2,730.*2,860/s,
        );
        await p.selectOption("#cap", "275");
        assert.match(await p.innerText("#summary"), /6,630.*2,860/s);
        await click("#chart button:nth-child(52)");
        assert.match(await p.innerText("#detail"), /100 × 5% → 5/);
        await layout(p, lang, label + " stations");
        if (lang === "ko")
          await p.screenshot({
            path: "output/stations-synthetic-" + width + ".png",
            fullPage: true,
          });
        await upload(Buffer.from("{"));
        await p.waitForSelector("#error:not(:empty)");
        assert.deepEqual(await save("#original"), file);
        assert.deepEqual(await save("#save"), { ...file, limit: 275 });
        await upload(file);
        await p.waitForFunction(
          () => document.querySelector("#cap").value === "100",
        );
        assert.equal(await p.innerText("#error"), "");
        assert.equal(await p.locator("#days button").count(), 0);
        const trial = stationFixture();
        trial.rows = trial.rows.map(([date], i) => [
          date,
          i === 0 ? 40 : i === 2 ? 20 : 0,
          i === 1 ? 40 : 0,
        ]);
        await upload(trial);
        await p.waitForSelector("#days button");
        assert.equal(await p.locator("#chart .sensitive").count(), 2);
        await click("#days button:first-child");
        assert.match(await p.innerText("#dayResult"), /A 3 : B 2.*A 1 : B 2/s);
        assert.equal(await p.locator("#gaps .active.lower").count(), 1);
        await p.locator("#days button:last-child").press("Enter");
        assert.equal(await p.locator("#gaps .active.level").count(), 1);
        assert.match(await p.innerText("#dayResult"), /A 2 : B 2/);
        assert.deepEqual(await save("#save"), trial);
        await click("#restoreDay");
        assert.equal(await p.locator("#chart .excluded").count(), 0);
        await click("#omitDay");
        assert.equal(await p.locator("#chart .excluded").count(), 1);
        await click("#example");
        assert.ok(await p.isHidden("#sensitivity"));
      }
      await p.close();
    }
    assert.deepEqual(errors, []);
    console.log(
      "Replay navigation, local round trips, errors and layouts passed",
    );
  } finally {
    await browser.close();
  }
})();
