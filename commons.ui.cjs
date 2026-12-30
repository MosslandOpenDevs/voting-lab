// Walks the first view of the Commons page: one vote, six pass marks. The
// comparison tools below it are covered by commons.test.cjs.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const layout = require("./layout.cjs");
const address = (hash = "") =>
  pathToFileURL(process.cwd() + "/commons.html").href + hash;
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const errors = [],
    requests = [];
  const open = async (hash, options) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 664 },
      locale: "ko-KR",
      permissions: ["clipboard-read", "clipboard-write"],
      ...options,
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (r.url().startsWith("http")) requests.push(r.url());
    });
    await page.goto(address(hash));
    return page;
  };
  const results = (page) =>
    page
      .locator("#marks .token")
      .allTextContents()
      .then((t) => t.join(" "));
  const needed = (page) =>
    page
      .locator("#marks .score")
      .evaluateAll((es) => es.map((e) => parseInt(e.textContent)));
  const text = (page, id) => page.textContent(id);
  try {
    // The question, the vote, the pass marks, the bar and the answer share the
    // first screen. 324 of 436 is 74.3%: it passes at 67% (from 293) and is
    // three votes short of 327, the first tally of 75%.
    for (const [lang, viewport] of [
      ["ko", { width: 390, height: 664 }],
      ["en", { width: 390, height: 664 }],
      ["ja", { width: 390, height: 664 }],
      ["ko", { width: 820, height: 1180 }],
      ["ko", { width: 1440, height: 900 }],
    ]) {
      const page = await open("#" + lang, { viewport });
      assert.deepEqual(await needed(page), [106, 63, 32, 3, 25, 69]);
      const { bottom } = await page.evaluate(() =>
        $("answer").getBoundingClientRect(),
      );
      // The runner's fallback font is a fifth wider than the fonts of phones.
      if (process.platform !== "linux")
        assert.ok(
          bottom <= viewport.height,
          `${lang} answer ends at ${bottom}`,
        );
      await page.context().close();
    }

    let page = await open();
    assert.equal(await text(page, "#question"), "찬성률 기준에 따라 가결 여부가 달라질까요?");
    assert.equal(await page.getAttribute("#marks", "aria-label"), "가결에 필요한 찬성률");
    assert.equal(await results(page), "가결 가결 가결 부결 부결 부결");
    assert.match(
      await text(page, "#answer"),
      /찬성률은 74\.3%입니다\. 75% 기준에서는 부결입니다\. 반대 3표가 찬성으로/,
    );
    // Another mark moves the line and says what it would take there.
    await page.click('#marks [value="90"]');
    assert.match(await text(page, "#answer"), /90% 기준에서는 부결입니다\. 반대 69표가/);
    assert.equal(await text(page, "#mark"), "90%");
    await page.click('#marks [value=""]');
    assert.match(
      await text(page, "#answer"),
      /과반 기준에서는 가결입니다\. 찬성 106표가/,
    );
    assert.equal(await text(page, "#mark"), "50%");
    // The list names the mark its verdicts follow.
    assert.equal(await text(page, "#others"), "과반 기준 결과");
    await page.click('#marks [value="90"]');
    assert.equal(await text(page, "#others"), "90% 기준 결과");
    await page.click('#marks [value=""]');
    // 401 of 535 is not printed as the 75% it misses.
    assert.deepEqual(
      await page.evaluate(() =>
        [
          [401, 535],
          [3, 4],
          [2, 3],
        ].map(([a, total]) => shareOf({ a, total })),
      ),
      ["74.95%", "75.0%", "66.7%"],
    );

    // The border between ayes and noes can be dragged. Nothing else moves.
    const top = () =>
      page.evaluate(() => $("others").getBoundingClientRect().top + scrollY);
    const before = await top();
    const bar = await page.locator("#bar").boundingBox();
    const y = bar.y + bar.height / 2;
    const at = (a) => bar.x + (bar.width * a) / 436;
    await page.mouse.move(at(324), y);
    await page.mouse.down();
    await page.mouse.move(at(360), y, { steps: 6 });
    assert.equal(await results(page), "가결 가결 가결 가결 가결 부결");
    assert.equal(await page.locator("#marks .score.mark").count(), 2);
    assert.equal(await top(), before);
    await page.mouse.move(at(200), y, { steps: 6 });
    assert.equal(await results(page), Array(6).fill("부결").join(" "));
    assert.match(await text(page, "#answer"), /과반이 아닙니다/);
    assert.equal(await top(), before);
    await page.mouse.up();
    await page.click("#undoMove");
    assert.deepEqual(await needed(page), [106, 63, 32, 3, 25, 69]);
    // The fewest votes that turn a result, and one vote less.
    await page.click('#marks [value="75"]');
    await page.click("#toLimit");
    assert.equal(await text(page, "#aye"), "찬성 327표");
    assert.equal(await results(page), "가결 가결 가결 가결 부결 부결");
    await page.press("#moveVotes", "ArrowLeft");
    assert.equal(await results(page), "가결 가결 가결 부결 부결 부결");

    // From the list on a phone the page returns to the vote that was picked.
    await page.click("#rejected summary");
    const row = page.locator("#failing button").last();
    await row.scrollIntoViewIfNeeded();
    await row.click();
    assert.equal(
      await text(page, "#title"),
      "Opposition day: Defence spending",
    );
    assert.equal(await results(page), Array(6).fill("부결").join(" "));
    const place = await page.evaluate(
      () => $("vote").getBoundingClientRect().top,
    );
    assert.ok(place >= 0 && place < 20, `vote at ${place}`);
    assert.equal(await page.locator('.votes [aria-current="true"]').count(), 1);
    await page.click('#marks [value="80"]');
    // At 80% two of the four that had a majority still pass.
    assert.deepEqual(await page.locator("#passing i").allTextContents(), [
      "부결",
      "부결",
      "가결",
      "가결",
    ]);

    // The link keeps the vote, the rule, the moved votes and the language.
    await page.selectOption("#language", "ja");
    await page.click("#passing button");
    await page.click('#marks [value=""]');
    await page.click("#toFlip");
    await page.click("#pin");
    const link = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(link, page.url());
    assert.equal(
      new URL(link).hash,
      "#lang=ja&division=2523&limit=80&move=-106&rule=majority",
    );
    const other = await open(new URL(link).hash, { locale: "en-US" });
    for (const id of ["title", "marks", "answer", "aye", "no", "moveLabel"])
      assert.equal(
        await other.locator("#" + id).innerHTML(),
        await page.locator("#" + id).innerHTML(),
        id,
      );
    assert.ok(await other.evaluate(() => !$("more").open));
    // A link made with the filters opens them.
    await other.evaluate(() => {
      location.hash = "#division=2524&limit=80&budget=25&outcome=1";
    });
    await other.waitForFunction(() => $("more").open);
    assert.equal(await other.inputValue("#budget"), "25");
    assert.match(await text(other, "#title"), /^Draft Adult Social Care/);
    await other.evaluate(
      () => (location.hash = "#lang=en&division=1&limit=75"),
    );
    await other.waitForSelector("#pinStatus:not(.spoken)");
    assert.match(await text(other, "#pinStatus"), /not in the saved copy/);
    assert.match(await text(other, "#clock"), /2523/);
    await other.context().close();
    await page.context().close();
    assert.deepEqual(requests, []);

    // Every language and width: the vote changes without moving the marks,
    // also with the longest titles, and the words follow the language, also in
    // reports about an answer or a failure of the official API.
    const titles = () => rows.map((r) => r.title);
    for (const lang of ["ko", "en", "ja"])
      for (const width of [320, 390, 820, 1440]) {
        page = await open("#" + lang, { viewport: { width, height: 900 } });
        const label = `${lang} ${width}`;
        assert.match(
          await text(page, "footer"),
          /Contains Parliamentary information licensed under the Open\s+Parliament Licence v3\.0\./,
        );
        const marksTop = () =>
          page.evaluate(() => $("marks").getBoundingClientRect().top + scrollY);
        const start = await marksTop();
        await page.click("#prev");
        await page.click("#prev");
        for (let i = 1; i < (await page.evaluate(titles)).length; i++) {
          assert.equal(await marksTop(), start, `${label} vote ${i}`);
          await page.click("#next");
        }
        await layout(page, lang, label);
        await page.click("#moreTitle");
        await page.click("#dailyTitle");
        await layout(page, lang, label + " tools");
        const reply = async (response) => {
          await page.route(
            "https://commonsvotes-api.parliament.uk/**",
            (route) => route.fulfill(response),
            { times: 1 },
          );
          await page.click("#fetch");
          await page.waitForFunction(() => !$("fetch").disabled);
        };
        const [first, second] = await page.evaluate(() => savedVotes);
        for (const response of [
          { json: [{ ...first, AyeCount: 75, NoCount: 25 }, second] },
          { status: 503 },
          { json: [first, first] },
          { json: [first, { ...second, AyeCount: 279 }] },
        ]) {
          await reply(response);
          await layout(page, lang, `${label} ${JSON.stringify(response)}`);
        }
        await page.context().close();
      }
    assert.deepEqual(errors, []);
    console.log(
      "Commons first view: marks, moved votes, links and layout pass",
    );
  } finally {
    await browser.close();
  }
})();
