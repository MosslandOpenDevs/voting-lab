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
      locale: "ko-KR",
    });
    const url = pathToFileURL(process.cwd() + "/commons.html").href;
    const requests = [];
    p.on("request", (r) => {
      if (r.url().startsWith("http")) requests.push(r.url());
    });
    // The tools below the vote are folded unless the address uses them.
    const tools = async () => {
      if (!(await p.evaluate(() => document.querySelector("#more").open)))
        await p.click("#moreTitle");
    };
    const reload = async () => {
      await p.reload();
      await tools();
    };
    await p.goto(url);
    assert.equal(requests.length, 0);
    assert.match(await p.innerText("#clock"), /2523/);
    assert.equal(await p.inputValue("#limit"), "75");
    // Start the comparison from the first vote at 80%.
    await tools();
    await p.selectOption("#limit", "80");
    await p.click("#prev");
    await p.click("#prev");
    assert.match(await p.innerText("#source"), /저장본/);
    assert.equal(await p.locator("#history button").count(), 16);
    const counts = () => p.locator("#thresholds b").allTextContents();
    const savedCounts = ["0건", "0건", "1건", "2건", "3건"];
    assert.deepEqual(await counts(), savedCounts);
    const transition = () => p.innerText("#transition");
    assert.match(await transition(), /이전 결과와 비교할 수 없습니다/);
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
    const transitions = () =>
      p
        .locator("#transitions option")
        .evaluateAll((opts) => opts.slice(1).map((o) => o.value));
    assert.deepEqual(await transitions(), ["2531", "2532", "2537"]);
    await p.click("#play");
    await p.waitForFunction(() => index === 1);
    await p.click("#play");
    await p.click("#next");
    assert.match(await p.innerText("#clock"), /2523/);
    assert.match(
      await transition(),
      /2522 → 2523 · 찬성률 \+71.9%p · 모의 과반 부결 → 가결 · 80% 부결 → 부결/,
    );
    await p.selectOption("#limit", "60");
    assert.match(await transition(), /60% 부결 → 가결/);
    assert.deepEqual(await transitions(), [
      "2523",
      "2525",
      "2531",
      "2532",
      "2537",
    ]);
    assert.equal(await p.inputValue("#transitions"), "2523");
    await p.selectOption("#limit", "80");
    assert.equal(await p.innerText("#majority"), "가결");
    assert.equal(await p.innerText("#flipHalf"), "찬성 → 반대 106표");
    assert.equal(
      await p.innerText("#flipHalfAfter"),
      "찬성 218 · 반대 218 → 동률 · 부결",
    );
    const original = await p.evaluate(() => JSON.stringify([rows, savedVotes]));
    for (const width of [360, 768, 1200]) {
      await p.setViewportSize({ width, height: 1000 });
      assert.match(
        await p.innerText("#originalVotes"),
        /324 .*112 · 212표 차 · 가결/,
      );
      await p.click("#toFlip");
      assert.equal(await p.inputValue("#moveVotes"), "-106");
      assert.match(
        await p.innerText("#trialVotes"),
        /218 .*218 · 0표 차 · 동률 · 과반 미달/,
      );
      assert.ok(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.querySelector("#trial").scrollWidth <=
              document.querySelector("#trial").clientWidth,
        ),
      );
      await p
        .locator("#trial")
        .screenshot({ path: "output/trial-" + width + ".png" });
      assert.match(await p.innerText("#verdict"), /과반 .*가결 → 부결/);
      assert.match(await p.innerText("#boundary"), /219~348/);
      assert.match(await p.innerText("#moveLabel"), /찬성 → 반대/);
      await p.press("#moveVotes", "ArrowRight");
      assert.match(await p.innerText("#trialVotes"), /2표 차 · 가결/);
      await p.press("#moveVotes", "ArrowLeft");
      await p.press("#moveVotes", "ArrowLeft");
      assert.match(await p.innerText("#trialVotes"), /2표 차 · 부결/);
      await p.click("#toLimit");
      assert.equal(await p.inputValue("#moveVotes"), "25");
      assert.match(await p.innerText("#moveLabel"), /반대 → 찬성/);
      assert.match(await p.innerText("#trialVotes"), /349 .*87 /);
      assert.match(await p.innerText("#verdict"), /80% .*부결 → 가결/);
      await p.press("#moveVotes", "ArrowLeft");
      assert.match(await p.innerText("#verdict"), /80% .*부결 → 부결/);
      await p.selectOption("#limit", "75");
      assert.equal(await p.inputValue("#moveVotes"), "24");
      assert.match(await p.innerText("#verdict"), /75% .*부결 → 가결/);
      await p.selectOption("#limit", "80");
      assert.equal(
        await p.evaluate(() => JSON.stringify([rows, savedVotes])),
        original,
      );
      await p.click("#undoMove");
      assert.equal(await p.inputValue("#moveVotes"), "0");
      assert.match(
        await p.innerText("#trialVotes"),
        /324 .*112 · 212표 차 · 가결/,
      );
    }
    assert.equal(await p.innerText("#flipLimit"), "반대 → 찬성 25표");
    assert.equal(await p.innerText("#switchLimit"), "25표");
    assert.equal(await p.innerText("#addLimit"), "124표");
    assert.deepEqual(
      await p
        .locator("#differences option")
        .evaluateAll((os) => os.map((o) => o.value)),
      ["", "2523", "2524"],
    );
    const nearest = p.locator("#margins option").first();
    assert.equal(await p.locator("#margins option").count(), 16);
    assert.match(await nearest.innerText(), /^8표 · 찬성 → 반대 · ID 2531/);
    await p.selectOption("#margins", "2531");
    assert.equal(await p.innerText("#flipLimit"), "찬성 → 반대 8표");
    await p.selectOption("#differences", "2524");
    assert.match(await p.innerText("#clock"), /2524/);
    await p.selectOption("#limit", "60");
    assert.ok(await p.isDisabled("#differences"));
    assert.equal(await p.innerText("#decision"), "가결");
    await p.selectOption("#limit", "80");
    await p.selectOption("#differences", "2523");
    await p.selectOption("#budget", "25");
    assert.equal(await p.innerText("#marginCount"), "3 / 16건");
    assert.equal(await p.inputValue("#margins"), "2523");
    const split = () => p.locator("#outcomes b").allTextContents();
    assert.deepEqual(await split(), ["3", "1", "2"]);
    await p.click('#outcomes button[value="-1"]');
    assert.equal(await p.innerText("#marginCount"), "1 / 16건");
    assert.equal(await p.inputValue("#margins"), "");
    await p.selectOption("#margins", "2531");
    assert.equal(await p.innerText("#decision"), "가결");
    await p.click('#outcomes button[value="1"]');
    assert.equal(await p.innerText("#marginCount"), "2 / 16건");
    await p.selectOption("#margins", "2523");
    assert.equal(await p.innerText("#decision"), "부결");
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
    assert.match(await transition(), /2523 → 2524/);
    await p.selectOption("#differences", "2523");
    await p.selectOption("#transitions", "2532");
    assert.match(await transition(), /2531 → 2532 .*80% 가결 → 부결/);
    await p.selectOption("#transitions", "2531");
    assert.match(await transition(), /2530 → 2531 .*80% 부결 → 가결/);
    await p.selectOption("#differences", "2523");
    await p.selectOption("#base", "75");
    assert.deepEqual(await counts(), ["1건", "1건", "0건", "1건", "2건"]);
    assert.match(
      await p.innerText("#differences option:last-child"),
      /가결 → 부결 · ID 2524/,
    );
    await p.selectOption("#base", "90");
    assert.match(
      await p.innerText("#differences option:last-child"),
      /부결 → 가결 · ID 2531/,
    );
    await p.click("#pin");
    await reload();
    assert.equal(await p.inputValue("#base"), "90");
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.selectOption("#base", "80");
    assert.ok(await p.isDisabled("#differences"));
    await p.selectOption("#base", "");
    assert.deepEqual(await counts(), savedCounts);
    await p.screenshot({ path: "output/commons-mobile.png", fullPage: true });
    await p.click('#outcomes button[value="-1"]');
    await p.selectOption("#budget", "5");
    assert.deepEqual(await split(), ["0", "0", "0"]);
    assert.equal(await p.innerText("#marginCount"), "0 / 16건");
    assert.ok(await p.isDisabled("#margins"));
    await p.click('#thresholds button[value="90"]');
    assert.deepEqual(await split(), ["1", "0", "1"]);
    assert.ok(await p.isDisabled("#margins"));
    await p.click('#outcomes button[value="0"]');
    assert.equal(await p.innerText("#marginCount"), "1 / 16건");
    await p.click("#dailyTitle");
    const daily = p.locator("#dailyMargins meter");
    const dailyCounts = () =>
      daily.evaluateAll((ms) => ms.map((m) => [m.value, m.max]));
    assert.deepEqual(await dailyCounts(), [
      [0, 3],
      [0, 3],
      [0, 3],
      [1, 7],
    ]);
    assert.match(await p.innerText("#dailyMargins"), /12-16.*1\/7건 · 14%/);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.click('#outcomes button[value="-1"]');
    assert.deepEqual(await dailyCounts(), [
      [0, 3],
      [0, 3],
      [0, 3],
      [0, 7],
    ]);
    await p.click('#outcomes button[value="0"]');
    await p.click("#dailyTitle");
    assert.equal(await p.inputValue("#margins"), "");
    await p.selectOption("#margins", "2531");
    assert.match(await p.innerText("#clock"), /2531/);
    await p.selectOption("#budget", "");
    await p.selectOption("#differences", "2523");
    assert.equal(await p.inputValue("#limit"), "90");
    assert.equal(await p.locator("#differences option").count(), 4);
    assert.match(await p.innerText("#clock"), /2523/);
    assert.match(await nearest.innerText(), /^4표 · 반대 → 찬성 · ID 2531/);
    await p.selectOption("#margins", "2531");
    assert.equal(await p.innerText("#flipLimit"), "반대 → 찬성 4표");
    await p.selectOption("#limit", "75");
    assert.match(await nearest.innerText(), /^3표 · 반대 → 찬성 · ID 2523/);
    await p.selectOption("#margins", "2523");
    assert.equal(
      await p
        .locator('#thresholds [aria-pressed="true"]')
        .getAttribute("value"),
      "75",
    );
    await p.click("#pin");
    assert.equal(p.url(), url + "#division=2523&limit=75");
    await p.click("#next");
    await p.selectOption("#limit", "90");
    await reload();
    assert.match(await p.innerText("#clock"), /2523/);
    assert.equal(await p.inputValue("#limit"), "75");
    assert.equal(await p.innerText("#switchLimit"), "3표");
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.selectOption("#budget", "5");
    await p.click('#outcomes button[value="1"]');
    await p.click("#pin");
    assert.equal(p.url(), url + "#division=2523&limit=75&budget=5&outcome=1");
    await p.selectOption("#budget", "");
    await p.click('#outcomes button[value="-1"]');
    await reload();
    assert.equal(await p.inputValue("#budget"), "5");
    assert.equal(await p.inputValue("#margins"), "2523");
    assert.equal(await p.innerText("#marginCount"), "1 / 16건");
    assert.match(await p.innerText("#pinStatus"), /5표 이내 · 부결→가결/);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.click('#outcomes button[value="-1"]');
    await p.click("#pin");
    await reload();
    assert.ok(await p.isDisabled("#margins"));
    assert.match(await p.innerText("#clock"), /2523/);
    for (const bad of ["budget=2", "outcome=7", "budget=5&budget=10"]) {
      await p.goto(url + "#division=2524&limit=90&" + bad);
      await reload();
      assert.match(await p.innerText("#pinStatus"), /잘못된/);
      assert.equal(await p.inputValue("#limit"), "75");
      assert.equal(await p.inputValue("#budget"), "");
    }
    await p.goto(url + "#division=0&limit=101");
    await reload();
    assert.match(await p.innerText("#pinStatus"), /잘못된/);
    assert.equal(await p.inputValue("#limit"), "75");
    await p.selectOption("#limit", "80");
    assert.equal(requests.length, 0);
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
    assert.ok(await p.isHidden("#bookmark"));
    assert.match(await p.innerText("#majority"), /동률/);
    await p.click("#toFlip");
    assert.equal(await p.inputValue("#moveVotes"), "1");
    assert.match(await p.innerText("#trialVotes"), /6 .*4 · 2표 차 · 가결/);
    assert.match(await p.innerText("#originalVotes"), /동률/);
    await p.click("#toLimit");
    assert.match(await p.innerText("#trialVotes"), /8 .*2 /);
    await p.evaluate(() =>
      load([{ ...savedVotes[0], AyeCount: 1, NoCount: 0 }], "경계"),
    );
    assert.equal(await p.inputValue("#moveVotes"), "0");
    assert.match(await p.innerText("#boundary"), /판정 차이 없음/);
    await p.click("#toLimit");
    assert.match(await p.innerText("#trialVotes"), /0 .*1 /);
    await p.evaluate(() =>
      load([{ ...savedVotes[0], AyeCount: 5, NoCount: 5 }], "합성 동률"),
    );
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
      console.log(await p.innerText("#coverage"));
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
    const endpoint = "https://commonsvotes-api.parliament.uk/**";
    const checkResponse = async (records, reply = { json: records }) => {
      await p.route(endpoint, (route) => route.fulfill(reply), {
        times: 1,
      });
      await p.click("#fetch");
      await p.waitForFunction(() => !document.querySelector("#fetch").disabled);
    };
    const [first, second] = await p.evaluate(() => savedVotes.slice(0, 2));
    const unknown = { ...first, DivisionId: 999999 };
    const recovery = () => p.innerText("#recovery");
    if (!process.argv.includes("--online")) {
      await checkResponse([]);
      await checkResponse([first]);
      assert.match(await recovery(), /이전 정상 응답 없음/);
    }
    await checkResponse([{ ...first, AyeCount: 70, NoCount: 30 }, second]);
    assert.ok(await p.isHidden("#recovery"));
    await checkResponse(null, { status: 503 });
    await checkResponse([]);
    await p.click("#saved");
    await checkResponse([{ ...first, AyeCount: 80, NoCount: 20 }, unknown]);
    assert.match(
      await recovery(),
      /연속 실패 2회 · 동일 ID 1건 · 이전에만 1건 · 현재에만 1건/,
    );
    await p.selectOption("#limit", "80");
    assert.match(await recovery(), /80% 모의 판정 변경 1건 · ID 2537/);
    await p.selectOption("#limit", "90");
    assert.match(await recovery(), /90% 모의 판정 변경 0건/);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await checkResponse([{ ...unknown, AyeCount: 1, NoCount: 99 }, first]);
    assert.ok(await p.isDisabled("#transitions"));
    await p.click("#next");
    assert.match(await transition(), /표결 시각이 같아 순서를 알 수 없습니다/);
    await checkResponse([first, second]);
    assert.deepEqual(await transitions(), ["2537"]);
    await p.click("#next");
    assert.match(await transition(), /2536 → 2537/);
    await checkResponse([
      unknown,
      second,
      { ...first, AyeCount: 274, NoCount: 3 },
    ]);
    assert.match(
      await p.innerText("#coverage"),
      /동일 ID 2건 · 비교 불가 1건 · 찬반 차이 1건/,
    );
    assert.equal(
      (await p.innerText("#changes li")).split("\n90% 반전")[0],
      "ID 2537 · 찬성 275 → 274 · 반대 2 → 3\n과반 유지 · 90% 유지",
    );
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(await counts(), Array(5).fill("0건"));
    // Same ID, different denominator. A 75% tally passes exactly at 75%.
    await checkResponse([
      unknown,
      { ...first, AyeCount: 75, NoCount: 25 },
      { ...second, AyeCount: 51, NoCount: 49 },
    ]);
    assert.match(await p.innerText("#coverage"), /과반 1건 \/ 90% 1건/);
    assert.match(await p.innerText("#changes"), /90% 가결 → 부결/);
    assert.match(await p.innerText("#changes"), /과반 부결 → 가결/);
    const topChange = p.locator("#changes li").first();
    assert.match(await topChange.innerText(), /ID 2537 · 찬성/);
    assert.match(await topChange.innerText(), /-24\.28%p/);
    assert.match(
      await topChange.innerText(),
      /90% 반전 최소 이동 · 저장본 찬성→반대 26표 \/ 조회본 반대→찬성 15표/,
    );
    await topChange.locator("button").click();
    assert.match(await p.innerText("#clock"), /2537/);
    await p.selectOption("#limit", "75");
    assert.match(await topChange.innerText(), /ID 2536 · 찬성/);
    assert.match(
      await p.locator("#changes li").last().innerText(),
      /75% 반전 최소 이동 · 저장본 찬성→반대 68표 \/ 조회본 찬성→반대 1표/,
    );
    assert.match(await p.innerText("#coverage"), /과반 1건 \/ 75% 0건/);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await checkResponse([
      { ...first, AyeCount: 80, NoCount: 20 },
      { ...second, AyeCount: 80, NoCount: 278 },
    ]);
    assert.match(await topChange.innerText(), /ID 2537 · 찬성/);
    // Reaching a tie from below does not change a strict-majority result.
    await checkResponse([{ ...second, AyeCount: 325, NoCount: 325 }]);
    assert.match(
      await topChange.innerText(),
      /과반 유지 · 75% 유지 · 찬반 비동률 → 동률/,
    );
    assert.match(await p.innerText("#coverage"), /과반 0건 \/ 75% 0건/);
    await checkResponse([{ ...second, AyeCount: 324, NoCount: 325 }]);
    assert.doesNotMatch(await topChange.innerText(), /동률/);
    await checkResponse([{ ...first, AyeCount: 50, NoCount: 50 }]);
    assert.match(await topChange.innerText(), /찬반 비동률 → 동률/);
    assert.match(await p.innerText("#changes"), /과반 가결 → 부결/);
    assert.match(await p.innerText("#coverage"), /저장본 중 미대조 15건/);
    const scope = await p.innerText("#scope");
    assert.match(scope, /16건 중 1건 수신/);
    assert.ok(scope.includes(first.Date.slice(0, 16).replace("T", " ")));
    assert.ok(await p.isDisabled("#play"));
    assert.match(await p.innerText("#summary"), /표시 중인 1건/);
    assert.match(await transition(), /이전 결과와 비교할 수 없습니다/);
    assert.ok(await p.isDisabled("#transitions"));
    const lastGood = await p.innerText("#clock");
    for (const [payload, reason] of [
      [{ status: 503, body: "private-body" }, "HTTP 503"],
      [{ body: "private-body" }, "JSON 형식 오류"],
      [{ json: [] }, "빈 목록"],
      [{ json: [first, null] }, "응답 2행 · DivisionId 오류"],
      [{ json: [second, second] }, "응답 2행 · ID 2536 중복"],
      [
        { json: [first, { ...second, NoCount: "private-body" }] },
        "응답 2행 · NoCount 오류",
      ],
      [
        { json: [{ ...first, AyeCount: 650 }] },
        "응답 1행 · 찬반 합계 범위 오류",
      ],
    ]) {
      await checkResponse(null, payload);
      assert.equal(
        await p.innerText("#status"),
        "조회 실패 · " + reason + " · 이전 기록 유지",
      );
      assert.equal(await p.innerText("#clock"), lastGood);
      assert.equal(await p.innerText("#scope"), scope);
      assert.equal(await p.locator("#changes li").count(), 1);
    }
    await checkResponse([unknown]);
    assert.match(await recovery(), /판정 비교 불가/);
    assert.match(await p.innerText("#status"), /조회 완료/);
    assert.match(await p.innerText("#coverage"), /대조할 집계 없음/);
    assert.doesNotMatch(await p.innerText("#coverage"), /모의 판정 변경/);
    assert.match(await p.innerText("#coverage"), /저장본 중 미대조 16건/);
    assert.equal(await p.innerText("#marginCount"), "1 / 1건");
    assert.equal(await p.locator("#margins option").count(), 1);
    assert.equal(await p.inputValue("#margins"), "999999");
    assert.equal(await p.locator("#changes li").count(), 0);
    assert.ok(await p.isHidden("#reviewOrder"));
    await checkResponse(await p.evaluate(() => savedVotes));
    assert.match(await p.innerText("#coverage"), /저장본 중 미대조 0건/);
    assert.doesNotMatch(await p.innerText("#scope"), /수신분만/);
    assert.ok(await p.isEnabled("#play"));
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.click("#saved");
    assert.ok(await p.isHidden("#audit"));
    assert.deepEqual(await counts(), savedCounts);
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
