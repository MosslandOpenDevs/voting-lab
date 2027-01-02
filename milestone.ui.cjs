const assert = require("node:assert/strict"),
  { chromium } = require("playwright-core"),
  { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({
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
        const p = await b.newPage({
          viewport: { width, height },
          locale: lang,
          hasTouch: touch,
          reducedMotion: touch ? "reduce" : "no-preference",
          colorScheme: [390, 844, 1366].includes(width) ? "dark" : "light",
        });
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("request", (r) => {
          if (/^http/.test(r.url())) errors.push(r.url());
        });
        p.setDefaultTimeout(3000);
        const click = (s) => (touch ? p.tap(s) : p.click(s));
        const paid = async () =>
          Number((await p.innerText("#figures div+div b")).replace(",", ""));
        const layout = async () =>
          assert.deepEqual(
            await p.evaluate(() =>
              [
                ...document.querySelectorAll(
                  "body,header,section,button,main,select,svg,.stage,#status",
                ),
              ]
                .filter(
                  (e) =>
                    e.scrollWidth > e.clientWidth + 1 ||
                    e.getBoundingClientRect().right > innerWidth + 1 ||
                    (e.matches("button,select") &&
                      e.getBoundingClientRect().height < 40),
                )
                .map((e) => e.id || e.tagName),
            ),
            [],
            width + lang,
          );
        await p.goto(
          pathToFileURL(process.cwd() + "/milestone.html").href +
            (width === 320 ? "" : "?lang=" + lang),
        );
        assert.equal(await p.inputValue("#language"), lang);
        assert.equal(await paid(), 400);
        await layout();
        await p.selectOption("#until","8");
        assert.match(await p.innerText(".schedule:nth-child(2) .breakdown"),/750/);
        await p.selectOption("#from","10");
        assert.equal(await p.inputValue("#until"),"10");
        await p.selectOption("#until","6");
        assert.equal(await p.inputValue("#from"),"6");
        await p.selectOption("#from","5");
        await p.press("#runRange","Enter");
        await click("#runRange");
        for (const [key, result] of Object.entries({
          complete: 1000,
          missing: 400,
          duplicate: 1000,
          repair: 1000,
          self: 400,
          limit: 750,
        })) {
          await p.selectOption("#scenario", key);
          await click("#finish");
          assert.equal(await paid(), result);
          assert.equal(
            await p.locator(".done").count(),
            result === 400 ? 1 : result === 750 ? 2 : 3,
          );
          await layout();
        }
        await p.selectOption("#scenario", "repair");
        await p.press("#time", "Home");
        assert.equal(await paid(), 0);
        await click("#next");
        await click("#next");
        assert.equal(await paid(), 400);
        await click("#prev");
        assert.equal(await paid(), 0);
        await click("#events button:nth-child(7)");
        assert.equal(await paid(), 750);
        await p.selectOption("#language", lang === "ja" ? "en" : "ja");
        await p.reload();
        assert.equal(await paid(), 750);
        assert.equal(await p.inputValue("#scenario"), "repair");
        if (lang === "ko") {
          await click("#play");
          await p.waitForFunction(
            () => document.querySelector("#time").value === "9",
          );
          await click("#play");
          assert.equal(await p.inputValue("#time"), "9");
          await click("#restart");
          assert.equal(await paid(), 0);
        }
        await p.close();
      }
      console.log(width, "ko en ja");
    }
    const p = await b.newPage({ locale: "en", reducedMotion: "reduce" });
    await p.clock.install();
    await p.goto(
      pathToFileURL(process.cwd() + "/milestone.html").href +
        "?lang=ko&case=repair&day=0",
    );
    assert.equal(await p.inputValue("#language"), "ko");
    await p.click("#play");
    await p.clock.runFor(17000);
    assert.equal(await p.inputValue("#time"), "12");
    assert.equal(await p.innerText("#play"), "재생");
    assert.equal(await p.innerText("#balance b"), "0 MOC");
    await p.click("#play");
    assert.equal(await p.inputValue("#time"), "0");
    assert.equal(await p.innerText("#balance b"), "1,000 MOC");
    await p.clock.runFor(4300);
    await p.selectOption("#until","9");
    await p.press("#runRange","Enter");
    await p.clock.runFor(1500);
    assert.match(await p.innerText("#timingResult"),/350 MOC/);
    await p.clock.runFor(5000);
    assert.doesNotMatch(await p.innerText("#timingResult"),/350 MOC/);
    await p.press("#runRange","Enter");
    await p.clock.runFor(6000);
    assert.equal(await p.locator(".schedule:last-child .breakdown b").nth(2).innerText(),"750");
    assert.equal(await p.innerText("#balance b"), "600 MOC");
    assert.equal(
      await p
        .locator(".rail i")
        .evaluate((el) => getComputedStyle(el).transitionDuration),
      "0s",
    );
    await p.close();
    assert.deepEqual(errors, []);
    console.log(
      "Autostop, restart, language override and reduced motion passed",
    );
  } finally {
    await b.close();
  }
})();
