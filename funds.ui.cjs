const { chromium } = require("playwright-core"),
  { pathToFileURL } = require("node:url"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const errors = [];
  try {
    for (const [width, height] of [
      [320, 740],
      [390, 844],
      [820, 1180],
      [844, 390],
      [1366, 768],
      [1440, 900],
    ]) {
      for (const lang of ["ko", "en", "ja"]) {
        const touch = width < 1000;
        const p = await browser.newPage({
          viewport: { width, height },
          locale: lang,
          hasTouch: touch,
          colorScheme: [390, 844, 1366].includes(width) ? "dark" : "light",
          reducedMotion: touch ? "reduce" : "no-preference",
        });
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("request", (r) => {
          if (/^https?:/.test(r.url())) errors.push(r.url());
        });
        p.setDefaultTimeout(3000);
        const click = (s) => (touch ? p.tap(s) : p.click(s));
        const scores = async (j) =>
          (await p.locator(".c" + j).allTextContents()).map((x) =>
            Number(x.replace(/[^0-9]/g, "")),
          );
        const layout = async () =>
          assert.deepEqual(
            await p.evaluate(() =>
              [
                ...document.querySelectorAll(
                  "body,main,section,article,button,select,.line,.score,label,output,input:not([type=number])",
                ),
              ]
                .filter(
                  (e) =>
                    (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0) ||
                    e.getBoundingClientRect().right > innerWidth + 1 ||
                    (e.matches("button,select,input") &&
                      e.getBoundingClientRect().height < 40),
                )
                .map((e) => e.id || e.className || e.tagName),
            ),
            [],
            width + lang,
          );
        await p.goto(
          pathToFileURL(process.cwd() + "/funds.html").href +
            (width === 320 ? "" : "?lang=" + lang),
        );
        assert.equal(await p.inputValue("#language"), lang);
        assert.deepEqual(await scores(1), [167, 167, 333, 333]);
        await layout();
        if (lang === "ko")
          await p.screenshot({
            path: "output/funds-" + width + ".png",
            fullPage: true,
          });
        const y = () =>
          p
            .locator("#weights")
            .evaluate((e) => e.getBoundingClientRect().top + scrollY);
        const top = await y();
        await click("#indirect");
        assert.deepEqual(await scores(1), [200, 200, 200, 400]);
        await click("#tools");
        assert.deepEqual(await scores(1), [333, 0, 0, 667]);
        assert.ok(await p.isDisabled("#w2"));
        await p.press("#w0", "Home");
        await p.press("#w3", "Home");
        assert.deepEqual(await scores(2), [500, 0, 0, 500]);
        assert.ok(
          Math.abs((await y()) - top) < 2,
          "shift " + width + " " + lang + " " + ((await y()) - top),
        );
        await p.fill("#budget", "");
        assert.ok(await p.innerText("#error"));
        await p.fill("#budget", "1000000");
        await layout();
        await p.selectOption("#language", lang === "ja" ? "en" : "ja");
        await p.reload();
        assert.equal(await p.inputValue("#budget"), "1000000");
        assert.ok(!(await p.isChecked("#tools")));
        assert.equal(await p.inputValue("#w0"), "0");
        assert.equal(
          await p.inputValue("#language"),
          lang === "ja" ? "en" : "ja",
        );
        await click("#tie");
        assert.deepEqual(await scores(0), [251, 250, 250, 250]);
        assert.match(await p.innerText("#rounding"), /\+1/);
        await layout();
        await click("#reset");
        assert.deepEqual(await scores(2), [200, 100, 300, 400]);
        await p.close();
      }
      console.log(width, "ko en ja");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
