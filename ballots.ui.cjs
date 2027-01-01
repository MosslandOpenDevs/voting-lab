// Walks the ranked ballot page with clicks and keys, straight from the folder.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const layout = require("./layout.cjs");
const address = (hash = "") =>
  pathToFileURL(process.cwd() + "/index.html").href + hash;
const five = "votes=18ADECB.12BEDCA.10CBEDA.9DCEBA.4EBDCA.2ECDBA";
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const errors = [];
  const open = async (hash, options) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "ko-KR",
      permissions: ["clipboard-read", "clipboard-write"],
      ...options,
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(address(hash));
    return page;
  };
  const winners = (page) =>
    page
      .locator("#rules .token")
      .allTextContents()
      .then((t) => t.join(""));
  const marks = (page) => page.locator("#rules .score").allTextContents();
  const why = (page) =>
    page.textContent("#why").then((t) => t.replaceAll("\u2060", ""));
  const counted = (page) =>
    page
      .locator("#ballots input")
      .evaluateAll((fields) => fields.map((f) => Number(f.value)));
  // Ballots drawn inside each row, by the position of each dot.
  const drawn = (page) =>
    page.evaluate(() =>
      [...document.querySelectorAll("#plot .row")].map((row) => {
        const r = row.getBoundingClientRect();
        return [...document.querySelectorAll("#plot i")].filter((dot) => {
          const d = dot.getBoundingClientRect();
          return (
            d.top >= r.top && d.bottom <= r.bottom + 1 && d.right <= r.right
          );
        }).length;
      }),
    );
  try {
    // Five results are on the first screen, before any scrolling.
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 820, height: 1180 },
      { width: 1440, height: 900 },
    ]) {
      const page = await open("", { viewport });
      assert.equal(await page.textContent("h1"), "같은 9표, 당선자는 3명");
      assert.equal(await winners(page), "ABBCC");
      const { bottom } = await page.evaluate(() =>
        $("counting").getBoundingClientRect(),
      );
      assert.ok(bottom <= viewport.height, `count ends at ${bottom}`);
      await page.context().close();
    }

    // Pressing a rule replays its rounds and says why the winner differs.
    let page = await open();
    assert.deepEqual(await drawn(page), [4, 3, 2]);
    await page.click('[data-rule="runoff"]');
    assert.equal(await why(page), "A·B만 결선에 남고 C는 탈락합니다.");
    await page.waitForFunction(() => round === 1);
    await page.waitForTimeout(900);
    assert.equal(await why(page), "C의 2표가 B로 갑니다. B가 5–4로 이깁니다.");
    assert.deepEqual(await drawn(page), [4, 5, 0]);
    await page.click("#followVote");
    assert.equal(await page.locator("#plot i.traced").count(), 2);
    assert.equal(await page.inputValue("#preference"), "CBA");
    assert.match(await page.textContent("#routeVote"), /C → B/);
    await page.selectOption("#preference", "ACB");
    assert.equal(await page.locator("#plot i.traced").count(), 4);
    await page.click("#followVote");
    assert.equal(await page.locator("#plot i.traced").count(), 0);
    await page.click('[data-round="0"]');
    await page.waitForTimeout(900);
    assert.deepEqual(await drawn(page), [4, 3, 2]);
    await page.click('[data-rule="borda"]');
    assert.match(await why(page), /1순위 2표×2점 \+ 2순위 7표×1점 = 11점/);
    await page.click('[data-rule="pairwise"]');
    assert.equal(await why(page), "C가 A를 5–4, B를 6–3으로 모두 이깁니다.");

    // One vote less for A and one more for B. The new winner is marked.
    await page.click('[data-group="1"] [data-step="1"]');
    assert.deepEqual((await marks(page))[0], "동률");
    await page.click('[data-group="0"] [data-step="-1"]');
    assert.equal(await winners(page), "BBBCC");
    assert.equal((await marks(page))[0], "A → B");

    // Holding a button repeats and stops with the finger.
    const more = page.locator('[data-group="2"] [data-step="1"]');
    await more.hover();
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
    const [, , held] = await counted(page);
    assert.ok(held > 4, `held to ${held}`);
    await page.waitForTimeout(300);
    assert.equal((await counted(page))[2], held);

    // Typed numbers are limited to what can be counted, without a dialog.
    const first = page.locator("#ballots input").first();
    await first.fill("99");
    await first.press("Enter");
    assert.equal(
      (await counted(page)).reduce((a, b) => a + b),
      99,
    );
    assert.match(await page.textContent("#notice"), /99표까지/);
    await first.fill("x");
    await first.press("Tab");
    assert.equal(
      (await counted(page)).reduce((a, b) => a + b),
      99,
    );
    await page.selectOption("#example", "three");
    for (const i of [0, 1, 2])
      await page.locator("#ballots input").nth(i).fill("0");
    assert.match(await page.textContent("#notice"), /적어도 한 표/);
    await page.keyboard.press("Tab");
    assert.deepEqual(await counted(page), [0, 0, 1]);

    // Build a ranking by pressing letters. The rest may stay blank.
    await page.selectOption("#example", "three");
    await page.click('[data-group="2"] .ranking');
    await page.click('[data-letter="C"]');
    await page.click('[data-end="done"]');
    assert.equal(await winners(page), "AAACC");
    await page.click('[data-rule="irv"]');
    await page.waitForFunction(() => round === 1);
    assert.equal(
      await why(page),
      "C의 2표는 남은 후보를 적지 않아 소진됩니다. A가 4–3으로 이깁니다.",
    );
    await page.waitForTimeout(900);
    assert.deepEqual(await drawn(page), [4, 3, 0, 2]);
    // Escape leaves everything as it was. A repeated ranking joins its group.
    await page.focus("#add");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    assert.equal(await page.locator(".builder .token.none").count(), 2);
    await page.keyboard.press("Escape");
    assert.deepEqual(await counted(page), [4, 3, 2]);
    assert.ok(await page.evaluate(() => document.activeElement === $("add")));
    await page.click("#add");
    for (const letter of "ACB") await page.click(`[data-letter="${letter}"]`);
    assert.deepEqual(await counted(page), [5, 3, 2]);
    await page.click('[data-group="0"] .ranking');
    await page.click('[data-end="delete"]');
    assert.deepEqual(await counted(page), [3, 2]);

    // More candidates, then fewer again.
    await page.selectOption("#example", "five");
    assert.equal(await winners(page), "ABCDE");
    assert.equal(await page.textContent("h1"), "같은 55표, 당선자는 5명");
    await page.selectOption("#field", "3");
    assert.deepEqual(await counted(page), [18, 16, 21]);
    await page.selectOption("#example", "loop");
    assert.equal(await winners(page), "ABBA–");
    assert.equal((await marks(page))[4], "순환");
    await page.selectOption("#example", "tie");
    assert.equal((await marks(page))[0], "동률");
    await page.selectOption("#example", "majority");
    assert.equal(await winners(page), "AAABA");
    await page.selectOption("#example", "same");
    assert.equal(await page.textContent("h1"), "9표, 어떤 규칙이든 A");

    // The copied link opens the same ballots, rule and language elsewhere.
    await page.selectOption("#example", "blank");
    await page.selectOption("#field", "4");
    await page.click('[data-rule="borda"]');
    await page.selectOption("#language", "ja");
    await page.click("#copy");
    const link = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(
      new URL(link).hash,
      "#lang=ja&votes=4ACB.3BCA.2C&candidates=4&rule=borda",
    );
    await page.waitForFunction((x) => location.href === x, link);
    const other = await open(new URL(link).hash, { locale: "en-US" });
    for (const id of ["headline", "rules", "plot", "why", "ballots"])
      assert.equal(
        await other.locator("#" + id).innerHTML(),
        await page.locator("#" + id).innerHTML(),
        id,
      );
    // Changing the address by hand works too, and broken ballots say so.
    await other.evaluate(() => (location.hash = "#votes=2AB.1BA&rule=irv"));
    await other.waitForFunction(() => $("total").textContent === "3 votes");
    for (const bad of ["9XYZ", "4ABB", "99A.99B", "", "1A.<b>"]) {
      await other.goto("about:blank");
      await other.goto(address("#lang=en&votes=" + encodeURIComponent(bad)));
      assert.match(await other.textContent("#notice"), /could not be read/);
      assert.equal(await winners(other), "ABBCC");
    }
    // A link in the form of the other Mossland sites; the menu still wins.
    await other.goto("about:blank");
    await other.goto(address("?lang=ja"));
    assert.equal(await other.evaluate(() => document.documentElement.lang), "ja");
    await other.selectOption("#language", "ko");
    await other.waitForFunction(() => location.hash.includes("ko"));
    await other.reload();
    assert.equal(await other.evaluate(() => document.documentElement.lang), "ko");
    await other.context().close();

    // Downloads and paper.
    await page.goto("about:blank");
    await page.goto(address("#ko"));
    const saved = async () => {
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.click("#save"),
      ]);
      return [
        download.suggestedFilename(),
        JSON.parse(fs.readFileSync(await download.path(), "utf8")),
      ];
    };
    const ballots = "4ACB.3BCA.2CBA";
    const start = { A: 4, B: 3, C: 2 };
    assert.deepEqual(await saved(), [
      "plurality.json",
      { rule: "plurality", winner: "A", rounds: [start], ballots },
    ]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.click('[data-rule="runoff"]');
    // Without motion the last round is there at once.
    assert.equal(await why(page), "C의 2표가 B로 갑니다. B가 5–4로 이깁니다.");
    assert.deepEqual(await saved(), [
      "runoff.json",
      { rule: "runoff", winner: "B", rounds: [start, { A: 4, B: 5 }], ballots },
    ]);
    for (const hash of ["#ko", "#en", "#ja", "#" + five]) {
      await page.goto("about:blank");
      await page.goto(address(hash));
      const pdf = await page.pdf({ format: "A4", printBackground: true });
      assert.equal(pdf.toString("latin1").match(/\/Type \/Page\b/g).length, 1);
    }

    // Ninety-nine ballots for one candidate still fit its row at 320 pixels.
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("about:blank");
    await page.goto(address("#votes=99ACB"));
    assert.deepEqual(await drawn(page), [99, 0, 0]);
    assert.ok(
      await page.evaluate(
        () => document.querySelector("#plot i").offsetWidth >= 6,
      ),
    );
    await page.context().close();

    // Six taps on one place reach one ranking, also in browsers that do not
    // hold the scroll position when the texts above change length.
    for (const lang of ["ko", "en", "ja"]) {
      page = await open("#" + lang, { viewport: { width: 320, height: 640 } });
      await page.addStyleTag({ content: "html { overflow-anchor: none }" });
      const plus = page.locator('[data-group="2"] [data-step="1"]');
      await plus.evaluate((e) => e.scrollIntoView({ block: "center" }));
      const box = await plus.boundingBox();
      for (let i = 0; i < 6; i++)
        await page.mouse.click(box.x + 22, box.y + 22, { delay: 20 });
      assert.deepEqual(await counted(page), [4, 3, 8], lang);
      await page.context().close();
    }

    const paused = await open("#lang=en&" + five);
    await paused.click('[data-rule="irv"]');
    await paused.click("#flowToggle");
    await paused.waitForTimeout(1450);
    assert.equal(await paused.evaluate(() => round), 0);
    await paused.context().close();

    // Follow the source of each transfer, including split and exhausted groups.
    for (const [lang,width,height] of [["ko",390,844],["en",820,1180],["ja",1440,900]]) {
      const tracePage = await open("#lang="+lang+"&"+five, {
        viewport: { width,height }, reducedMotion:"reduce", hasTouch:true,
      });
      await tracePage.click('[data-rule="irv"]');
      await tracePage.click("#flowToggle");
      const steps = tracePage.locator("#flows button");
      assert.match(await steps.nth(1).innerText(), /E → B 4.*C 2/);
      await steps.first().press("Enter");
      assert.equal(await tracePage.evaluate(()=>round),0);
      await steps.nth(2).click();
      assert.equal(await steps.nth(2).getAttribute("aria-pressed"),"true");
      assert.match(await steps.nth(2).innerText(), /D → C 9/);
      await tracePage.selectOption("#flowCandidate","B");
      await steps.nth(1).tap();
      const balance = () => tracePage.innerText("#flowBalance");
      assert.match(await balance(), /12.*16.*E → B 4/s);
      const groups = tracePage.locator("#flowRanks button");
      assert.equal(await groups.count(),1);
      assert.match(await groups.first().innerText(),/E › B › D › C › A × 4/);
      await layout(tracePage,lang,"transfer steps");
      await tracePage.tap("#flowExit");
      assert.equal(await tracePage.evaluate(()=>round),3);
      assert.match(await balance(), /B → C 16/);
      assert.deepEqual(await groups.evaluateAll(nodes => nodes.map(b => b.value)),["BEDCA","EBDCA"]);
      await groups.last().tap();
      assert.equal(await tracePage.locator("#plot i.traced").count(),4);
      assert.match(await tracePage.innerText("#routeVote"), /E → B → B → C/);
      assert.equal(await groups.last().getAttribute("aria-pressed"),"true");
      await layout(tracePage,lang,"traced transfer group");
      await groups.first().press("Enter");
      assert.equal(await tracePage.locator("#plot i.traced").count(),12);
      await groups.first().press("Space");
      assert.equal(await tracePage.locator("#plot i.traced").count(),0);
      await tracePage.selectOption("#flowCandidate","E");
      await tracePage.locator("#flowExit").press("Enter");
      assert.match(await balance(), /E → B 4.*E → C 2/);
      assert.equal(await tracePage.evaluate(()=>document.activeElement.id),"flowCandidate");
      assert.equal(await tracePage.evaluate(() =>
        new Set([...document.querySelectorAll("#plot i")].map(dot =>
          getComputedStyle(dot).backgroundColor)).size), 5);
      await tracePage.click('[data-rule="runoff"]');
      if (await tracePage.isHidden("#flows")) await tracePage.click("#flowToggle");
      assert.match(await steps.last().innerText(), /C → B 10.*D → B 9.*E → B 6/s);
      const impact = tracePage.locator("#runoffImpact");
      const impactRows = impact.locator(".impactRow");
      await tracePage.selectOption("#flowCandidate","B");
      await tracePage.locator('#flowRanks button[value="CBEDA"]').press("Enter");
      const chips = impact.locator(".impactLane i");
      const equations = impact.locator(".impactRow small");
      const sums = () => equations.evaluateAll(lines =>
        lines.map(line => line.textContent.match(/\d+/g).map(Number)));
      assert.equal(await chips.count(),10);
      assert.deepEqual(await sums(), [[30,25,55],[45,10,0,55],[55,0,0,55]]);
      assert.match(await impact.innerText(), /선두 유지|Same leader|首位維持/);
      assert.match(await impactRows.nth(1).innerText(), /A 18.*B 27/s);
      assert.match(await impactRows.last().innerText(), /A 18.*B 37/s);
      await tracePage.selectOption("#example","three");
      await tracePage.selectOption("#flowCandidate","B");
      await groups.first().tap();
      assert.equal(await groups.first().getAttribute("value"),"CBA");
      assert.equal(await tracePage.locator("#plot i.traced").count(),2);
      assert.match(await tracePage.innerText("#routeVote"), /C → B/);
      assert.match(await impact.innerText(), /선두 역전|Lead reversed|首位逆転/);
      assert.match(await impactRows.nth(1).innerText(), /A 4.*B 3/s);
      assert.match(await impactRows.last().innerText(), /A 4.*B 5/s);
      assert.equal(await chips.count(),2);
      assert.deepEqual(await sums(), [[7,2,9],[7,2,0,9],[9,0,0,9]]);
      assert.equal(await impact.evaluate(el => el.getAnimations({subtree:true}).length),0);
      await layout(tracePage,lang,"runoff transfer impact");
      const choice = tracePage.locator("#nextChoice");
      const original = () => tracePage.evaluate(() => JSON.stringify([ballots,results.runoff,location.hash]));
      // The example picker writes its URL after the debounce interval.
      await tracePage.waitForFunction(() => !site.pending);
      const snapshot = await original();
      await groups.first().focus();
      await tracePage.keyboard.press("Tab");
      assert.equal(await tracePage.evaluate(()=>document.activeElement.id),"nextChoice");
      await choice.selectOption("blank");
      assert.equal(await choice.inputValue(),"blank");
      assert.equal(await tracePage.evaluate(()=>document.activeElement.id),"nextChoice");
      assert.deepEqual(await sums(),[[9,0,9],[8,1,9]]);
      assert.match(await impactRows.last().innerText(),/A 4.*B 4/s);
      assert.match(await impact.innerText(),/B → A/);
      assert.equal(await chips.count(),1);
      await layout(tracePage,lang,"single ballot");
      await choice.selectOption("A");
      assert.match(await impactRows.last().innerText(),/A 5.*B 4/s);
      await choice.selectOption("B");
      assert.match(await impactRows.last().innerText(),/A 4.*B 5/s);
      assert.equal(await original(),snapshot);
      await choice.selectOption("");
      assert.equal(await chips.count(),2);
      await groups.first().press("Space");
      assert.ok(await impact.isHidden());
      assert.equal(await chips.count(),0);
      await tracePage.selectOption("#example","tie");
      await groups.first().tap();
      assert.match(await impact.innerText(), /동률 해소|Tie broken|同票から決着/);
      await tracePage.selectOption("#example","blank");
      await tracePage.click('[data-rule="runoff"]');
      if (await tracePage.isHidden("#flows")) await tracePage.click("#flowToggle");
      assert.match(await steps.last().innerText(), /C → (소진|Exhausted|移譲先なし) 2/);
      assert.match(await balance(), /(소진|Exhausted|移譲先なし) 2/);
      assert.equal(await groups.count(),1);
      assert.match(await groups.first().innerText(), /C → (소진|Exhausted|移譲先なし)/);
      await groups.first().tap();
      assert.match(await impact.innerText(), /격차 변화 없음|no change in margin|票差の変化なし/);
      assert.equal(await impact.locator(".stopped i").count(),2);
      assert.deepEqual(await sums(), [[7,2,9],[7,0,2,9],[7,0,2,9]]);
      await choice.selectOption("B");
      assert.deepEqual(await sums(),[[7,2,9],[8,1,9]]);
      assert.match(await impactRows.last().innerText(),/A 4.*B 4/s);
      await tracePage.goto(address("#lang="+lang+"&rule=runoff&votes=4ABC.3BAC.1CB.1C"));
      await tracePage.reload();
      if (await tracePage.isHidden("#flows")) await tracePage.tap("#flowToggle");
      await tracePage.tap('#flowRanks button[value="CB"]');
      assert.match(await impact.innerText(), /동률 발생|Resulting tie|同票に変化/);
      assert.deepEqual(await sums(), [[7,2,9],[7,1,1,9],[8,0,1,9]]);
      await tracePage.tap('#flowRanks button[value="C"]');
      assert.equal(await impact.locator(".stopped i").count(),1);
      assert.deepEqual(await sums(), [[7,2,9],[8,0,1,9],[8,0,1,9]]);
      await tracePage.tap("#flowToggle");
      assert.equal(await chips.count(),0);
      await tracePage.click('[data-rule="borda"]');
      assert.ok(await tracePage.isHidden("#candidateFlow"));
      if (lang === "ko") {
        const checked = await tracePage.evaluate(() => {
          let checks = 0;
          for (const input of [...Object.values(examples),"4ABC.3BAC.1CB.1C","5A.4B.2C.1D"]) {
            load(input);
            for (const m of ["irv","runoff"]) {
              const { rounds } = results[m];
              const paths = trace(rounds);
              for (let i=1; i<rounds.length; i++) {
                let lost = 0;
                if (m === "runoff") {
                  for (const c of rounds[0].out) {
                    for (const group of changedGroups(paths,i,c)) {
                      const {a,b,without,before,after} = runoffImpact(rounds,group);
                      for (const to of [a,b,"blank"]) {
                        const trial = oneBallotRunoff(rounds[1],group.to,to);
                        const copy = structuredClone(ballots);
                        copy.find(row => row.ranking === group.ranking).count--;
                        copy.push({ranking:c + (to==="blank" ? "" : to),count:1});
                        const recount = countElection({candidates,ballots:copy},"runoff");
                        const full = recount.rounds[1];
                        if (trial.totals[a]!==full.totals[a] || trial.totals[b]!==full.totals[b] ||
                            trial.exhausted!==full.exhausted || rankBy(trial.totals,candidates)[0]!==recount.winner)
                          throw Error("Single ballot mismatch: "+input);
                      }
                      const other = ballots.filter(x => x.ranking !== group.ranking);
                      const expected = tallyStanding(other,a+b).totals;
                      if (without[a] !== expected[a] || without[b] !== expected[b] ||
                          after-before !== (group.to===a ? group.count : group.to===b ? -group.count : 0))
                        throw Error("Transfer margin mismatch: "+input);
                    }
                  }
                }
                for (const c of candidates) {
                  const {kept,sent,received,exhausted} = candidateBalance(paths,i,c);
                  const changed = changedGroups(paths,i,c);
                  const count = rows => sum(rows.map(r=>r.count));
                  if (count(changed.filter(r=>r.to==="blank")) !== exhausted ||
                      count(changed.filter(r=>r.to===c)) !== sum(Object.values(received)) ||
                      count(changed.filter(r=>r.from===c && r.to!=="blank")) !== sum(Object.values(sent)))
                    throw Error("Group mismatch: "+input);
                  lost += exhausted;
                  if (kept + sum(Object.values(sent)) + exhausted !== (rounds[i-1].totals[c] ?? 0) ||
                      kept + sum(Object.values(received)) !== (rounds[i].totals[c] ?? 0))
                    throw Error([input,m,i,c].join(" "));
                  checks++;
                }
                if (lost !== rounds[i].exhausted - rounds[i-1].exhausted)
                  throw Error("Exhaustion mismatch");
              }
            }
          }
          return checks;
        });
        assert.equal(checked, 74);
      }
      await tracePage.context().close();
    }
    // Switching comparison columns must leave both ballots and playback intact.
    for (const [lang,width,height] of [["ko",390,844],["en",820,1180],["ja",1440,900]]) {
      const view = await open("#lang=" + lang, {
        viewport: {width,height}, hasTouch:true, reducedMotion:"reduce",
      });
      await view.tap("#compareTitle");
      const state = () => view.evaluate(() => JSON.stringify([ballots,rule,round]));
      const original = await state();
      await view.tap("#batchFirst");
      assert.match(await view.innerText("#comparison"), /4\/9/);
      await view.locator("#batchNext").press("Enter");
      assert.match(await view.innerText("#comparison"), /7\/9/);
      assert.equal(await view.locator(".batchRoute").count(), 0);
      assert.equal(await view.locator("#preferenceSplit").count(), 0);
      await view.tap("#batchNext");
      assert.match(await view.innerText("#comparison th:last-child"), /A →.*B/s);
      const routes = view.locator(".batchRoute");
      assert.equal(await routes.count(), 1);
      await view.tap(".batchRoute summary");
      assert.match(await view.innerText(".priorCount"), /A 4 · B 3 · C 2/);
      assert.equal(await view.innerText(".routeRanks b"), "B");
      assert.match(await view.innerText(".routeBody"), /3 \+ 2 = 5/);
      await view.waitForFunction(() => {
        const rules = $("rules");
        const top = getComputedStyle(rules).position === "sticky" ? rules.offsetHeight : 0;
        return document.querySelector("#comparison table").getBoundingClientRect().top >= top &&
          document.querySelector(".batchRoute").getBoundingClientRect().bottom <= innerHeight;
      }, null, {timeout:3000});
      await layout(view,lang,"expanded route");
      assert.ok(await view.evaluate(() =>
        document.querySelector(".batchRoute").getBoundingClientRect().top >=
        document.querySelector("#comparison table").getBoundingClientRect().bottom));
      assert.equal(await view.locator("#compare").evaluate(el =>
        el.getAnimations({subtree:true}).length),0);
      await view.tap("#batchBack");
      await view.tap("#batchLast");
      assert.equal(await state(), original);
      const elected = () => view.locator("#comparison .elected").allTextContents();
      assert.match(await view.innerText("#preferenceSplit"), /A 4.*B 5/);
      await view.selectOption("#ruleRight","borda");
      assert.equal(await routes.count(),0);
      assert.match(await view.innerText("#preferenceSplit"), /A 4.*C 5/);
      assert.match((await elected()).join(" "), /4.*11/);
      await view.selectOption("#ruleLeft","pairwise");
      assert.equal(await view.locator("#preferenceSplit").count(),0);
      assert.equal(await state(),original);
      await view.selectOption("#example","loop");
      assert.equal((await elected()).length,1);
      assert.equal(await view.locator("#preferenceSplit").count(),0);
      await view.selectOption("#example","blank");
      await view.selectOption("#ruleLeft","plurality");
      await view.selectOption("#ruleRight","runoff");
      assert.match(await view.innerText("#comparison"), /(소진|Exhausted|移譲先なし).*2/);
      await view.locator(".batchRoute summary").press("Enter");
      assert.match(await view.innerText(".routeBody"), /0 \+ 2 = 2/);
      assert.equal(await view.locator(".routeRanks b").count(),0);
      await view.selectOption("#example","tie");
      assert.match(await routes.textContent(), /동률|tie-break|同票/);
      assert.match(await view.innerText("#comparison"), /동률|tie-break|同数/);
      await view.selectOption("#example","five");
      assert.equal((await elected()).length,2);
      assert.equal(await routes.count(),3);
      assert.match(await routes.first().textContent(), /12 \+ 25 = 37/);
      await view.selectOption("#ruleRight","irv");
      assert.equal(await routes.count(),4);
      assert.match(await routes.last().textContent(), /#2 .*× 12.*#5 .*× 4/s);
      await layout(view,lang,"comparison");
      await view.context().close();
    }
    // Every language: nothing moves below the count while exploring, nothing
    // is cut off, targets are large enough and no other language is left over.
    for (const lang of ["ko", "en", "ja"])
      for (const width of [320, 390, 820, 1440])
        for (const votes of ["", "&" + five]) {
          page = await open(`#lang=${lang}${votes}`, {
            viewport: { width, height: 900 },
            reducedMotion: "reduce",
          });
          const label = `${lang} ${width} ${votes ? "five" : "three"}`;
          const names = await page.locator("#rules .name").evaluateAll((all) =>
            all.map(({ firstChild }) => {
              const lines = [];
              let top;
              for (let i = 0; i < firstChild.length; i++) {
                const range = document.createRange();
                range.setStart(firstChild, i);
                range.setEnd(firstChild, i + 1);
                const { width, y } = range.getBoundingClientRect();
                if (width && (top === undefined || y > top + 4)) lines.push("");
                if (width) top = y;
                if (lines.length) lines[lines.length - 1] += firstChild.data[i];
              }
              return lines.map((line) => line.replace(/[\s\u200b]/g, ""));
            }),
          );
          if (lang === "ja" && names[2].length > 1)
            assert.deepEqual(names[2], ["最下位", "除外"], label);
          const top = () =>
            page.evaluate(
              () => $("editor").getBoundingClientRect().top + scrollY,
            );
          const before = await top();
          for (const m of ["runoff", "irv", "borda", "pairwise", "plurality"]) {
            await page.click(`[data-rule="${m}"]`);
            for (const button of await page.locator("#rounds button").all()) {
              await button.click();
              assert.equal(await top(), before, `${label} ${m} jumps`);
            }
            assert.equal(await top(), before, `${label} ${m} jumps`);
            const spill = await page.evaluate(() =>
              [
                ...document.querySelectorAll(
                  "#rules button, #legend, #plot td, #plot th, .bar span",
                ),
              ]
                .filter((e) => e.scrollWidth > e.clientWidth + 1)
                .map((e) => e.outerHTML.slice(0, 90)),
            );
            assert.deepEqual(spill, [], `${label} ${m}`);
          }
          await layout(page, lang, label);
          await page.context().close();
        }
    // Without a language in the link the browser decides.
    for (const [locale, title] of [
      ["en-GB", "Same 9 ballots, 3 winners"],
      ["ja-JP", "同じ9票で当選者は3人"],
      ["fr-FR", "Same 9 ballots, 3 winners"],
    ]) {
      page = await open("", { locale });
      assert.equal(await page.textContent("h1"), title);
      await page.context().close();
    }
    assert.deepEqual(errors, []);
    console.log(
      "Ranked ballot page: rules, editing, links, paper and layout pass",
    );
  } finally {
    await browser.close();
  }
})();
