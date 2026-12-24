// Walks the DAO page with clicks, drags and keys, straight from the folder.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const layout = require("./layout.cjs");
const address = (link) => {
  const [file, hash] = link.split("#");
  return pathToFileURL(process.cwd() + "/" + file).href + "#" + (hash ?? "");
};
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const errors = [];
  const open = async (file, options) => {
    const context = await browser.newContext({
      viewport: { width: 1200, height: 920 },
      locale: "en-US",
      permissions: ["clipboard-read", "clipboard-write"],
      ...options,
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(address(file));
    return page;
  };
  try {
    let page = await open("index.html#en");
    await page.click('#pages [href^="dao.html"]');
    const results = () => page.locator("#bars b").allTextContents();
    const text = (id) =>
      page.textContent(id).then((t) => t.replaceAll("\u2060", ""));
    const start = ["B leads", "A leads", "A leads", "B leads"];
    assert.deepEqual(await results(), start);
    await page.screenshot({ path: "output/dao.png", fullPage: true });
    await page.fill("#whale", "100");
    assert.equal((await results())[1], "B leads");
    assert.equal(await text("h1"), "Every rule picks B");
    await page.click("#delegate");
    assert.deepEqual(await results(), Array(4).fill("B leads"));
    // Account 3 holds 10,000 + 100 + 100 of 10,400 tokens.
    assert.match(await text("#insight"), /Account 3 controls 98\.1%/);
    // One step only: a delegate cannot pass its votes on, and nobody can pick
    // an account that already delegates.
    const third = page.locator("[data-account='2'] [data-field='delegate']");
    assert.ok(await third.isDisabled());
    assert.deepEqual(
      await page
        .locator("[data-account='4'] [data-field='delegate'] option")
        .evaluateAll((os) => os.map((o) => o.disabled)),
      [true, true, false, false, false],
    );
    await page.click("#baseline");
    await page.locator(".member select").first().selectOption("2");
    assert.equal((await results())[1], "No quorum");
    assert.match(await text("#insight"), /Only 3\.8% took part/);
    await page.fill("#quorum", "0");
    assert.equal((await results())[1], "B leads");

    // Balances can be typed in the table as well as above it.
    await page.click("#baseline");
    await page.locator("[data-account='1'] input").fill("9800");
    assert.equal((await results())[1], "B leads");
    await page.locator("[data-account='0'] input").fill("400");
    assert.equal(await page.inputValue("#whale"), "400");
    await page.locator("[data-account='1'] input").fill("100");
    assert.equal((await results())[1], "Tie");
    assert.match(await text("#insight"), /level at 400–400/);
    // Something that is not a balance says so and leaves the results alone.
    await page.fill("#whale", "0");
    assert.match(await text("#insight"), /from 1 to 20,000/);
    assert.equal((await results())[1], "Tie");
    await page.press("#whale", "Tab");
    assert.equal(await page.inputValue("#whale"), "400");
    assert.match(await text("#insight"), /level at 400–400/);

    // Next to a turning point the numbers still tell the two sides apart.
    await page.click("#baseline");
    await page.click('[data-rule="2"]');
    assert.match(await text("#turning"), /A leads from 1,601$/);
    await page.fill("#whale", "1601");
    assert.match(await text("#insight"), /^A leads 40\.01–40\./);
    assert.match(await text("#tally"), /A 40\.01Turnout 100%40 B/);
    assert.equal(
      await page.textContent('[data-rule="2"] .score'),
      "50.01%",
    );
    await page.locator(".member select").first().selectOption("2");
    assert.match(
      await text("#insight"),
      /^Only 49\.99% took part, short of the 50% quorum/,
    );
    assert.match(await text("#tally"), /Turnout 49\.99%/);
    await page.fill("#whale", "1600");
    assert.match(await text("#insight"), /^B leads 40–0/);

    // Ten thousand tokens in five wallets win where one account could not.
    await page.click("#baseline");
    await page.click('[data-rule="0"]');
    assert.equal(await text("#splitting"), "From 5 wallets: A leads");
    await page.fill("#wallets", "5");
    assert.deepEqual(await results(), Array(4).fill("A leads"));
    assert.match(await text("#insight"), /A leads 5–4\..*Account 1 .* 55\.6%/);

    // The link carries accounts, limits, rule and language.
    await page.locator("[data-account='4'] select").last().selectOption("1");
    await page.fill("#cap", "250");
    await page.selectOption("#language", "ja");
    await page.click("#copy");
    const link = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(
      new URL(link).hash,
      "#lang=ja&accounts=10000A.100B.100B.100B.100B2&cap=250&quorum=50&wallets=5&rule=equal",
    );
    const other = await open("dao.html" + new URL(link).hash);
    for (const id of ["title", "bars", "turning", "tally", "insight", "rows"])
      assert.equal(
        await other.locator("#" + id).innerHTML(),
        await page.locator("#" + id).innerHTML(),
        id,
      );
    for (const id of ["whale", "wallets", "cap", "quorum"])
      assert.equal(
        await other.inputValue("#" + id),
        await page.inputValue("#" + id),
      );
    for (const bad of ["accounts=1A", "wallets=0", "cap=-1", "quorum=101"]) {
      await other.evaluate((x) => (location.hash = "#lang=en&" + x), bad);
      await other.waitForFunction(() =>
        $("source").textContent.includes("could not be read"),
      );
      assert.deepEqual(
        await other.locator("#bars b").allTextContents(),
        start,
        bad,
      );
    }
    await other.evaluate(() => (location.hash = "#en"));
    await other.waitForFunction(() =>
      $("source").textContent.startsWith("Five made-up"),
    );
    await other.context().close();

    // Imported votes.
    await page.selectOption("#language", "en");
    await page.click("#fixture");
    assert.equal((await results())[1], "A leads");
    assert.ok(await page.isHidden("#copy"));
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
      proposal: { id: "id", type: "single-choice", choices: ["A", "<i>B"] },
    };
    await upload([v]);
    await page.waitForFunction(() =>
      document.querySelector("#source").textContent.startsWith("Imported"),
    );
    assert.equal((await results())[1], "B leads");
    // Votes stay in the browser, also when the page writes its address.
    await page.fill("#cap", "7");
    await page.waitForTimeout(300);
    assert.doesNotMatch(page.url(), /accounts|cap/);
    await upload([v, v]);
    await page.waitForSelector("#error:not(:empty)");
    assert.match(await text("#source"), /^Imported votes · A.=.A · B.=.<i>B$/);
    // The file button works with the keyboard and shows where it is.
    await page.focus("#fixture");
    await page.keyboard.press("Shift+Tab");
    assert.equal(
      await page.evaluate(() => getComputedStyle($("choose")).outlineStyle),
      "solid",
    );
    await page.click("#baseline");
    assert.deepEqual(await results(), start);
    assert.equal(await text("#error"), "");
    await page.click("#queryTitle");
    await page.click("#copyQuery");
    assert.match(
      await page.evaluate(() => navigator.clipboard.readText()),
      /^query Votes/,
    );
    await page.setViewportSize({ width: 320, height: 740 });
    await page.click('#pages [href^="index.html"]');
    await page.waitForSelector("#plot i");
    await page.context().close();

    // Results and controls share the first screen of a phone, and dragging the
    // balance changes the results without moving anything.
    for (const [lang, viewport] of [
      ["ko", { width: 390, height: 664 }],
      ["en", { width: 390, height: 664 }],
      ["ja", { width: 390, height: 664 }],
      ["en", { width: 820, height: 1180 }],
      ["en", { width: 1440, height: 900 }],
    ]) {
      page = await open("dao.html#" + lang, { viewport });
      const seen = await page.evaluate(() =>
        ["bars", "whale", "dial", "wallets", "cap", "quorum"].every(
          (id) => $(id).getBoundingClientRect().bottom <= innerHeight,
        ),
      );
      assert.ok(seen, "controls below the fold at " + viewport.width);
      const bottom = () =>
        page.evaluate(() => $("import").getBoundingClientRect().top + scrollY);
      const before = await bottom();
      const box = await page.locator("#dial").boundingBox();
      const y = box.y + box.height / 2;
      await page.mouse.move(box.x + box.width * 0.93, y);
      await page.mouse.down();
      const winners = [];
      for (const x of [0.55, 0.3]) {
        await page.mouse.move(box.x + box.width * x, y, { steps: 5 });
        winners.push(
          await page
            .locator("#bars b")
            .evaluateAll((bs) => bs.map((b) => b.textContent[0]).join("")),
        );
        assert.equal(await bottom(), before, "moves at " + viewport.width);
      }
      await page.mouse.up();
      assert.deepEqual(winners, ["BABB", "BBBB"]);
      await page.context().close();
    }

    for (const lang of ["ko", "en", "ja"])
      for (const width of [320, 390, 820, 1440]) {
        page = await open("dao.html#" + lang, {
          viewport: { width, height: 900 },
        });
        await page.click("#queryTitle");
        for (const id of ["baseline", "delegate", "fixture"]) {
          await page.click("#" + id);
          for (const rule of [0, 1, 2, 3]) {
            await page.click(`[data-rule="${rule}"]`);
            await layout(page, lang, `${lang} ${width} ${id} ${rule}`);
          }
        }
        await page.context().close();
      }
    assert.deepEqual(errors, []);
    console.log("DAO page: controls, links, import and layout pass");
  } finally {
    await browser.close();
  }
})();
