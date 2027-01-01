const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  layout = require("./layout.cjs"),
  { pathToFileURL } = require("node:url"),
  fs = require("node:fs");
const root = pathToFileURL(process.cwd() + "/").href;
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
        const mobile = width < 1000;
        const p = await browser.newPage({
          viewport: { width, height },
          locale: lang,
          hasTouch: mobile,
          reducedMotion: mobile ? "reduce" : "no-preference",
          colorScheme: [390, 844, 1366].includes(width) ? "dark" : "light",
        });
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("request", (r) => {
          if (/^http/.test(r.url())) errors.push(r.url());
        });
        p.setDefaultTimeout(3500);
        const tap = (s) => (mobile ? p.tap(s) : p.click(s));
        const save = async (s) => {
          const [d] = await Promise.all([p.waitForEvent("download"), tap(s)]);
          return fs.readFileSync(await d.path(), "utf8");
        };
        await p.goto(root + "index.html");
        await tap("#tryEvidence");
        for (const c of ["network", "participation", "pass"]) {
          await p.waitForURL("**/evidence.html?case=" + c + "#" + lang);
          assert.ok(
            p.url().endsWith("evidence.html?case=" + c + "#" + lang),
            p.url(),
          );
          assert.equal(await p.inputValue("#language"), lang);
          await layout(p, lang, width + c);
          if (lang === "ko")
            await p.screenshot({
              path: "output/" + c + width + ".png",
              fullPage: true,
            });
          if (c === "network") {
            assert.match(await p.innerText(".hero"), /5,042/);
            await tap("#prev");
            assert.equal(await p.inputValue("#day"), "24");
            await p.press("#week", "Home");
            assert.equal(await p.inputValue("#day"), "0");
            await tap(".actual .plot");
            assert.ok([12, 13].includes(+(await p.inputValue("#day"))));
            assert.equal(await p.locator(".chosen").count(), 2);
            await p.selectOption("#owners", "1");
            await layout(p, lang, width + " owner");
            await p.press("#equal", "End");
            await p.selectOption("#top", "1");
            await p.selectOption("#day", "0");
            assert.equal(await p.locator(".trend i").count(), 26);
            assert.equal((await save("#csv")).split(/\r?\n/).length, 27);
            await tap("#reset");
            await tap(".checkTraffic summary");
            const json = await save("#trafficSample");
            const inspect = (raw) =>
              p.setInputFiles("#trafficFile", {
                name: "network.json",
                mimeType: "application/json",
                buffer: Buffer.from(raw),
              });
            await inspect(json);
            await p.waitForSelector('#trafficVerdict[data-match="true"]');
            await inspect(json.replace("2026-07-06", "2026-07-07"));
            await p.waitForSelector('#trafficVerdict[data-match="false"]');
            await layout(p, lang, width + " input check");
            assert.ok(await p.isDisabled("#recoverTraffic"));
            await tap("#missingDemo");
            await p.waitForSelector("#recoverTraffic:enabled");
            assert.equal(await p.locator("#weekStrip .gap").count(), 1);
            assert.equal(await save("#recoverTraffic"), json);
            assert.equal(await p.locator("#weekStrip .gap").count(), 0);
            const miss = JSON.parse(json);
            miss.days.splice(5, 2);
            await inspect(JSON.stringify(miss));
            await p.waitForSelector("#recoverTraffic:enabled");
            assert.equal(await p.locator("#weekStrip .gap").count(), 2);
            miss.days[0].bytes++;
            await inspect(JSON.stringify(miss));
            await p.waitForSelector("#recoverTraffic:disabled");
            await layout(p, lang, width + " archive");
            await tap("#cases a:nth-child(2)");
          } else if (c === "participation") {
            await p.selectOption("#proposal", "1");
            await p.selectOption("#absent", "3");
            await p.press("#quorum", "Home");
            assert.equal(await p.locator(".record").count(), 0);
            await tap("#reveal");
            assert.equal(await p.locator(".record").count(), 2);
            assert.doesNotMatch(await p.innerText(".hint"), /0 \/ 2/);
            await layout(p, lang, width + " revealed");
            if (lang === "ko")
              await p.screenshot({
                path: "output/compared" + width + ".png",
                fullPage: true,
              });
            await p.selectOption("#base", "totalSupply");
            await tap("#reset");
            await tap("#cases a:nth-child(3)");
          } else {
            for (const [id, count] of [
              ["normal", 3],
              ["retry", 4],
              ["timeout", 3],
            ]) {
              await tap("#" + id);
              assert.equal(await p.locator(".steps span").count(), count);
              assert.equal(await p.locator(".shared").count(), 2);
              assert.equal(await p.locator(".private").count(), 3);
              const aligned = await p
                .locator(".pass-fields")
                .evaluate((table) => {
                  const cols = [...table.rows[0].cells].map((c) =>
                    c.getBoundingClientRect(),
                  );
                  return (
                    cols.length === 3 &&
                    cols.every((c) => c.width > 50) &&
                    [...table.rows].slice(1).every((row) =>
                      [...row.cells].every((cell, i) => {
                        const box = cell.getBoundingClientRect();
                        return (
                          Math.abs(box.left - cols[i].left) < 1 &&
                          Math.abs(box.width - cols[i].width) < 1 &&
                          box.top >= cols[i].bottom - 0.5
                        );
                      }),
                    )
                  );
                });
              assert.ok(
                aligned,
                "pass headings must line up with all five rows",
              );
              if (lang === "ko" && id === "retry")
                await p.screenshot({
                  path: "output/retry" + width + ".png",
                  fullPage: true,
                });
              await tap("#reset");
            }
            for (const a of ["issue", "other", "show", "use", "use"])
              await tap("#" + a);
            assert.equal(await p.locator("li").count(), 5);
            await p.selectOption("#scope", "1");
            assert.match(await p.innerText(".hint"), /5 \/ 5/);
            assert.equal(await p.locator(".shared").count(), 5);
            await layout(p, lang, width + " redeemed");
            const log = await save("#saveLog");
            await tap("#reset");
            const file = (content) =>
              p.setInputFiles("#logFile", {
                name: "log.json",
                mimeType: "application/json",
                buffer: Buffer.from(content),
              });
            await file(log);
            await p.waitForSelector("li:nth-child(5)");
            await file("{}");
            await p.waitForSelector("#error:not(:empty)");
            assert.equal(await p.locator("li").count(), 5);
            await tap("#reset");
            for (const a of ["issue", "expire", "show"]) await tap("#" + a);
            await p.selectOption("#language", lang === "ko" ? "ja" : "ko");
            await tap("#back");
            await p.waitForSelector("#headline");
          }
        }
        await p.close();
        console.log(width, lang);
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
