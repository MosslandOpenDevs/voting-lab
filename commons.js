const api =
  "https://commonsvotes-api.parliament.uk/data/divisions.json/search?take=16";
const requestedCount = Number(new URL(api).searchParams.get("take"));
const byId = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let rows = [],
  index = 0,
  timer = null;
// Only expose locally defined diagnostics, never raw response bodies.
class DivisionError extends Error {}
function normalize(data) {
  if (!Array.isArray(data)) throw new DivisionError("배열 형식 오류");
  if (!data.length) throw new DivisionError("빈 목록");
  const ids = new Set();
  return data
    .map((record, i) => {
      const {
        DivisionId: id,
        Date: date,
        Title: title,
        AyeCount: a,
        NoCount: n,
      } = record ?? {};
      const fail = (reason) => {
        throw new DivisionError(`응답 ${i + 1}행 · ${reason}`);
      };
      if (!Number.isSafeInteger(id) || id < 1) fail("DivisionId 오류");
      if (ids.has(id)) fail(`ID ${id} 중복`);
      if (
        typeof date !== "string" ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(date) ||
        !Number.isFinite(Date.parse(date))
      )
        fail("Date 오류");
      if (typeof title !== "string" || !title.trim()) fail("Title 오류");
      for (const [field, value] of [
        ["AyeCount", a],
        ["NoCount", n],
      ]) {
        if (!Number.isInteger(value) || value < 0 || value > 650)
          fail(field + " 오류");
      }
      if (a + n === 0 || a + n > 650) fail("찬반 합계 범위 오류");
      ids.add(id);
      return { id, date, title: title.trim(), a, n, total: a + n };
    })
    .sort((x, y) => x.date.localeCompare(y.date) || x.id - y.id)
    .slice(-requestedCount);
}
function stop() {
  clearInterval(timer);
  timer = null;
  byId("play").textContent = "▶ 기록 재생";
}
// A switch leaves the denominator fixed. Each new yes also increases it by one.
function cutoffs(total, limit) {
  return [Math.floor(total / 2) + 1, Math.ceil((limit * total) / 100)];
}
function reversal(a, cutoff) {
  // Reach the cutoff to pass, or fall one vote below it to fail.
  return a < cutoff ? cutoff - a : cutoff - 1 - a;
}
function showReversal(id, row, cutoff) {
  const delta = reversal(row.a, cutoff);
  const yes = row.a + delta,
    no = row.n - delta;
  const direction = delta > 0 ? "반대 → 찬성" : "찬성 → 반대";
  const result = delta > 0 ? "가결" : yes === no ? "동률 · 부결" : "부결";
  byId(id).textContent = direction + " " + Math.abs(delta) + "표";
  byId(id + "After").textContent =
    "찬성 " + yes + " · 반대 " + no + " → " + result;
}
function requiredVotes({ a, n, total }, limit) {
  const [half, selected] = cutoffs(total, limit);
  return [
    [Math.max(0, half - a), Math.max(0, n - a + 1)],
    [
      Math.max(0, selected - a),
      Math.max(0, Math.ceil((limit * total - 100 * a) / (100 - limit))),
    ],
  ];
}
const passes = (row, limit) => 100 * row.a >= limit * row.total;
const thresholdButtons = Array.from(byId("limit").options, (option) => {
  const button = document.createElement("button");
  button.value = option.value;
  button.append(option.textContent, document.createElement("b"));
  button.onclick = () => {
    byId("limit").value = button.value;
    jump(index);
  };
  byId("thresholds").append(button);
  return button;
});
const base = byId("base");
for (const option of byId("limit").options)
  base.add(new Option(option.textContent + " 이상", option.value));
const basePasses = (r) =>
  base.value ? passes(r, Number(base.value)) : r.a > r.n;
let differencesByLimit;
let outcome = 0;
const outcomeButtons = byId("outcomes").querySelectorAll("button");
for (const button of outcomeButtons) {
  button.onclick = () => {
    outcome = Number(button.value);
    jump(index);
  };
}
function transitionLabel(previous, current, limit) {
  if (!previous) return "표시 구간 첫 표결 · 이전 비교 없음";
  if (previous.date === current.date) return "동일 시각 표결 · 선후 비교 보류";
  const rate = (r) => (100 * r.a) / r.total;
  const change = Number((rate(current) - rate(previous)).toFixed(1));
  const pair = (test) =>
    [previous, current].map((r) => (test(r) ? "가결" : "부결")).join(" → ");
  return [
    `표시 구간 내 서로 다른 표결 · ID ${previous.id} → ${current.id}`,
    `찬성률 ${change > 0 ? "+" : ""}${change.toFixed(1)}%p`,
    `모의 과반 ${pair((r) => r.a > r.n)}`,
    `${limit}% ${pair((r) => passes(r, limit))}`,
  ].join(" · ");
}
function updateTransitions(limit) {
  const menu = byId("transitions");
  if (menu.dataset.limit !== String(limit)) {
    const options = [];
    for (let i = 1; i < rows.length; i++) {
      const before = rows[i - 1],
        after = rows[i];
      if (
        before.date === after.date ||
        passes(before, limit) === passes(after, limit)
      )
        continue;
      const direction = passes(after, limit) ? "부결 → 가결" : "가결 → 부결";
      options.push(
        new Option(
          `${direction} · ID ${before.id} → ${after.id}`,
          String(after.id),
        ),
      );
    }
    menu.replaceChildren(
      new Option(`${limit}% · 시간순 판정 전환 ${options.length}건`, ""),
      ...options,
    );
    menu.disabled = !options.length;
    menu.dataset.limit = String(limit);
  }
  menu.value = String(rows[index].id);
  if (menu.selectedIndex < 0) menu.value = "";
}
// Compare only validated API responses within this tab, never the bundled sample.
let lastSuccess = null,
  failures = 0,
  recovery = null;
function showRecovery(limit) {
  const panel = byId("recovery");
  panel.hidden = !recovery;
  if (!recovery) return;
  const { previous, attempts } = recovery;
  const prefix = `조회 재개 · 연속 실패 ${attempts}회 · `;
  if (!previous) {
    panel.textContent = prefix + "이전 정상 응답 없음";
    return;
  }
  const common = rows.filter((row) => previous.has(row.id));
  const changed = common.filter(
    (row) => passes(previous.get(row.id), limit) !== passes(row, limit),
  );
  const coverage = `동일 ID ${common.length}건 · 이전에만 ${previous.size - common.length}건 · 현재에만 ${rows.length - common.length}건`;
  panel.textContent =
    prefix +
    coverage +
    (common.length
      ? ` · ${limit}% 모의 판정 변경 ${changed.length}건` +
        (changed.length
          ? " · ID " + changed.map((row) => row.id).join(", ")
          : "")
      : " · 판정 비교 불가");
}
const slider = byId("moveVotes");
let trialRow;
function showTrial(row, half, selected, limit) {
  const retained = trialRow === row ? slider.valueAsNumber : 0;
  trialRow = row;
  byId("trialTitle").textContent =
    `ID ${row.id} · 과반 / ${limit}% 반전 실험 · 총 ${row.total}표`;
  const percent = (votes) => (100 * votes) / row.total + "%";
  const zone = byId("zone");
  // Each integer tally occupies the interval halfway to its neighbours.
  zone.firstElementChild.style.left = percent(half - 0.5);
  zone.firstElementChild.style.width = percent(selected - half);
  byId("boundary").textContent =
    half === selected
      ? "판정 차이 없음 · 찬성 " + half + "표부터 모두 가결"
      : `판정 불일치 · 찬성 ${half}~${selected - 1}표 (과반만 가결)`;
  function plot(label, bar, name, a) {
    const n = row.total - a;
    const result = a === n ? "동률 · 과반 미달" : a > n ? "가결" : "부결";
    byId(label).textContent =
      `${name} · 찬성 ${a} / 반대 ${n} · ${Math.abs(a - n)}표 차 · ${result}`;
    byId(bar).style.setProperty("--yes", (100 * a) / row.total + "%");
  }
  function update(count) {
    slider.value = count;
    const a = row.a + count;
    plot("trialVotes", "trialBar", "가정", a);
    zone.lastElementChild.style.left = percent(a);
    const movement =
      count === 0
        ? "원본 · 이동 없음"
        : (count > 0 ? "반대 → 찬성" : "찬성 → 반대") +
          " · " +
          Math.abs(count) +
          "표 이동";
    byId("moveLabel").textContent = movement;
    slider.setAttribute("aria-valuetext", movement);
    const compare = (name, cutoff) => {
      const vote = (x) => (x >= cutoff ? "가결" : "부결");
      return `${name} (찬성 ${cutoff}표부터) · ${vote(row.a)} → ${vote(a)}`;
    };
    byId("verdict").textContent =
      compare("과반", half) + "\n" + compare(limit + "%", selected);
    byId("undoMove").disabled = count === 0;
  }
  plot("originalVotes", "originalBar", "원본", row.a);
  slider.min = -row.a;
  slider.max = row.n;
  slider.oninput = () => {
    stop();
    update(slider.valueAsNumber);
  };
  for (const [id, name, cutoff] of [
    ["toFlip", "과반", half],
    ["toLimit", limit + "%", selected],
  ]) {
    const delta = reversal(row.a, cutoff);
    byId(id).textContent =
      name + " 반전 · 찬성 " + (delta > 0 ? "+" : "") + delta + "표";
    byId(id).onclick = () => {
      stop();
      update(delta);
    };
  }
  byId("undoMove").onclick = () => update(0);
  update(retained);
}
function draw() {
  const row = rows[index],
    limit = Number(byId("limit").value);
  showRecovery(limit);
  const audit = byId("audit");
  if (!audit.hidden && audit.dataset.limit !== String(limit))
    compareSaved(rows);
  for (const button of thresholdButtons) {
    button.setAttribute("aria-pressed", Number(button.value) === limit);
  }
  byId("counter").textContent = index + 1 + " / " + rows.length;
  byId("clock").textContent =
    row.date.slice(0, 16).replace("T", " ") + " · ID " + row.id;
  byId("title").textContent = row.title;
  updateTransitions(limit);
  byId("transition").textContent = transitionLabel(rows[index - 1], row, limit);
  byId("aye").textContent = "찬성 " + row.a + "표";
  byId("no").textContent = "반대 " + row.n + "표";
  const pct = (100 * row.a) / row.total;
  byId("yes").style.width = pct + "%";
  byId("mark").style.left = limit + "%";
  byId("ratio").textContent = row.total + "표 중 찬성 " + pct.toFixed(1) + "%";
  const [[switchHalf, addHalf], [switchLimit, addLimit]] = requiredVotes(
    row,
    limit,
  );
  byId("majority").textContent =
    row.a === row.n ? "동률 · 과반 미달" : switchHalf ? "부결" : "가결";
  byId("decision").textContent = passes(row, limit) ? "가결" : "부결";
  const [half, selected] = cutoffs(row.total, limit);
  showTrial(row, half, selected, limit);
  showReversal("flipHalf", row, half);
  showReversal("flipLimit", row, selected);
  byId("threshold").textContent = limit + "% 이상";
  byId("switches").textContent = switchHalf + "표";
  byId("switchLimit").textContent = switchLimit + "표";
  const added = (count) =>
    count + "표" + (row.total + count > 650 ? " (한도 초과)" : "");
  byId("addHalf").textContent = added(addHalf);
  byId("addLimit").textContent = added(addLimit);
  const margins = byId("margins");
  const budget = byId("budget").value;
  const key = [limit, budget, outcome].join(":");
  if (margins.dataset.limit !== key) {
    const withinBudget = rows
      .map((r) => ({
        row: r,
        delta: reversal(r.a, cutoffs(r.total, limit)[1]),
      }))
      .filter(({ delta }) => !budget || Math.abs(delta) <= Number(budget))
      .sort(
        (x, y) => Math.abs(x.delta) - Math.abs(y.delta) || x.row.id - y.row.id,
      );
    const matchesDirection = (sign) =>
      withinBudget.filter(({ delta }) => Math.sign(delta) === sign);
    const groups = new Map([
      [0, withinBudget],
      [-1, matchesDirection(-1)],
      [1, matchesDirection(1)],
    ]);
    for (const button of outcomeButtons) {
      const sign = Number(button.value);
      button.setAttribute("aria-pressed", sign === outcome);
      button.querySelector("b").textContent = groups.get(sign).length;
    }
    const ranked = groups.get(outcome);
    const days = new Map();
    const selected = new Set(ranked.map(({ row }) => row.id));
    for (const r of rows) {
      const date = r.date.slice(0, 10);
      if (!days.has(date)) days.set(date, { total: 0, count: 0 });
      const day = days.get(date);
      day.total++;
      if (selected.has(r.id)) day.count++;
    }
    byId("dailyMargins").replaceChildren(
      ...Array.from(days, ([date, { count, total }]) => {
        const line = document.createElement("div");
        const meter = document.createElement("meter");
        meter.max = total;
        meter.value = count;
        meter.setAttribute("aria-hidden", "true");
        line.append(
          date + " ",
          meter,
          " " +
            count +
            "/" +
            total +
            "건 · " +
            Math.round((100 * count) / total) +
            "%",
        );
        return line;
      }),
    );
    margins.replaceChildren(
      ...ranked.map(({ row: r, delta }) => {
        const direction = delta > 0 ? "반대 → 찬성" : "찬성 → 반대";
        return new Option(
          `${Math.abs(delta)}표 · ${direction} · ID ${r.id} · ${r.title}`,
          String(r.id),
        );
      }),
    );
    byId("marginCount").textContent =
      ranked.length + " / " + rows.length + "건";
    margins.disabled = !ranked.length;
    if (budget || outcome) {
      const prompt = new Option(
        ranked.length ? "안건 선택" : "해당 안건 없음",
        "",
      );
      prompt.disabled = true;
      margins.prepend(prompt);
    }
    margins.dataset.limit = key;
  }
  margins.value = String(row.id);
  if (margins.selectedIndex < 0) margins.value = "";
  const differences = byId("differences");
  const matches = differencesByLimit.get(limit);
  const changed = matches.length;
  differences.replaceChildren(
    new Option(
      changed
        ? limit + "% 기준 · " + changed + "건 중 선택"
        : limit + "% 기준 · 해당 안건 없음",
      "",
    ),
  );
  differences.disabled = !changed;
  for (const r of matches) {
    const change = basePasses(r) ? "가결 → 부결" : "부결 → 가결";
    const option = new Option(
      change + " · ID " + r.id + " · " + r.title,
      String(r.id),
    );
    differences.add(option);
    option.selected = r.id === row.id;
  }
  byId("summary").textContent =
    base.selectedOptions[0].textContent +
    " → " +
    limit +
    "% 이상 · 표시 중인 " +
    rows.length +
    "건 중 " +
    changed +
    "건에서 두 판정이 다릅니다.";
  [...byId("history").children].forEach((button, i) =>
    button.setAttribute("aria-current", i === index),
  );
  byId("prev").disabled = index === 0;
  byId("next").disabled = index === rows.length - 1;
  if (index === rows.length - 1) stop();
}
function jump(i) {
  stop();
  index = i;
  draw();
}
function compareSaved(records) {
  const saved = new Map(savedVotes.map((v) => [v.DivisionId, v]));
  const changes = [];
  const limit = Number(byId("limit").value);
  const audit = byId("audit");
  let majorityChanges = 0,
    thresholdChanges = 0;
  const switchMargin = ({ a, total }) => {
    const delta = reversal(a, cutoffs(total, limit)[1]);
    return (delta > 0 ? "반대→찬성 " : "찬성→반대 ") + Math.abs(delta) + "표";
  };
  let matched = 0;
  for (const [position, { id, a, n, date }] of records.entries()) {
    const old = saved.get(id);
    if (!old) continue;
    matched++;
    if (old.AyeCount !== a || old.NoCount !== n) {
      const entry = document.createElement("li");
      entry.textContent = `ID ${id} · 찬성 ${old.AyeCount} → ${a} · 반대 ${old.NoCount} → ${n}`;
      const before = { a: old.AyeCount, total: old.AyeCount + old.NoCount };
      const after = { a, total: a + n };
      const movement = (from, to) =>
        from === to ? "유지" : from ? "가결 → 부결" : "부결 → 가결";
      const wasMajority = old.AyeCount > old.NoCount;
      const wasPassing = passes(before, limit);
      const nowPassing = passes(after, limit);
      if (wasMajority !== a > n) majorityChanges++;
      if (wasPassing !== nowPassing) thresholdChanges++;
      const detail = document.createElement("div");
      detail.textContent = `과반 ${movement(wasMajority, a > n)} · ${limit}% ${movement(wasPassing, nowPassing)}`;
      const tiedBefore = old.AyeCount === old.NoCount;
      const tiedAfter = a === n;
      if (tiedBefore || tiedAfter) {
        const boundary = (tied) => (tied ? "동률" : "비동률");
        detail.textContent += ` · 찬반 ${boundary(tiedBefore)} → ${boundary(tiedAfter)}`;
      }
      const comparison = document.createElement("div");
      comparison.textContent = `${limit}% 반전 최소 이동 · 저장본 ${switchMargin(before)} / 조회본 ${switchMargin(after)}`;
      entry.append(detail, comparison);
      const shift = 100 * (a / after.total - before.a / before.total);
      const open = document.createElement("button");
      open.textContent =
        date.slice(0, 16).replace("T", " ") + " · ID " + id + " 보기";
      open.onclick = () => {
        jump(position);
        byId("timeline").scrollIntoView({ block: "start" });
      };
      entry.append(
        "찬성률 변화 " + (shift > 0 ? "+" : "") + shift.toFixed(2) + "%p ",
        open,
      );
      changes.push({
        entry,
        threshold: wasPassing !== nowPassing,
        majority: wasMajority !== a > n,
        magnitude: Math.abs(shift),
      });
    }
  }
  byId("coverage").textContent =
    `저장본 대비 · 동일 ID ${matched}건 · 비교 불가 ${records.length - matched}건 · ` +
    (matched ? `찬반 차이 ${changes.length}건` : "대조할 집계 없음");
  byId("coverage").textContent +=
    ` · 저장본 중 미대조 ${savedVotes.length - matched}건`;
  changes.sort(
    (x, y) =>
      y.threshold - x.threshold ||
      y.majority - x.majority ||
      y.magnitude - x.magnitude,
  );
  byId("changes").replaceChildren(...changes.map((c) => c.entry));
  byId("reviewOrder").hidden = !changes.length;
  if (matched) {
    byId("coverage").textContent +=
      ` · 모의 판정 변경: 과반 ${majorityChanges}건 / ${limit}% ${thresholdChanges}건`;
  }
  if (audit.hidden) audit.open = changes.length > 0;
  audit.dataset.limit = String(limit);
  audit.hidden = false;
}
function compareThresholds() {
  differencesByLimit = new Map();
  for (const button of thresholdButtons) {
    const limit = Number(button.value);
    const different = rows.filter((r) => basePasses(r) !== passes(r, limit));
    differencesByLimit.set(limit, different);
    button.lastElementChild.textContent = different.length + "건";
  }
}
base.onchange = () => {
  compareThresholds();
  jump(index);
};
function load(data, source) {
  const fresh = normalize(data);
  recovery = null;
  stop();
  byId("bookmark").hidden = data !== savedVotes;
  byId("audit").hidden = true;
  rows = fresh;
  delete byId("transitions").dataset.limit;
  delete byId("margins").dataset.limit;
  compareThresholds();
  index = 0;
  byId("source").textContent = source;
  const start = rows[0].date.slice(0, 16).replace("T", " ");
  const end = rows.at(-1).date.slice(0, 16).replace("T", " ");
  const period = start === end ? start : start + " ~ " + end;
  const sparse = data !== savedVotes && rows.length < requestedCount;
  byId("scope").textContent =
    "표결 시각(영국) " +
    period +
    " · " +
    (sparse
      ? `요청 상한 ${requestedCount}건 중 ${rows.length}건 수신 · 수신분만 분석`
      : `${rows.length}건 분석`);
  byId("play").disabled = rows.length < 2;
  byId("history").replaceChildren();
  rows.forEach((r, i) => {
    const b = document.createElement("button"),
      bar = document.createElement("span");
    b.title = r.date.slice(0, 10) + " · " + r.title;
    b.setAttribute("aria-label", b.title);
    bar.style.height = (100 * r.a) / r.total + "%";
    b.append(bar);
    b.onclick = () => jump(i);
    byId("history").append(b);
  });
  draw();
}
function reset() {
  load(
    savedVotes,
    "실측 저장본 · " + savedAt.slice(0, 16).replace("T", " ") + " UTC",
  );
}
byId("saved").onclick = () => {
  byId("status").textContent = "";
  reset();
};
byId("prev").onclick = () => jump(index - 1);
byId("next").onclick = () => jump(index + 1);
byId("transitions").onchange =
  byId("margins").onchange =
  byId("differences").onchange =
    (event) => {
      const target = rows.findIndex((r) => r.id === Number(event.target.value));
      if (target >= 0) jump(target);
      else draw();
    };
byId("budget").onchange = byId("limit").onchange = () => jump(index);
byId("play").onclick = () => {
  if (timer) return stop();
  if (index === rows.length - 1) jump(0);
  if (rows.length < 2) return;
  byId("play").textContent = "Ⅱ 일시정지";
  timer = setInterval(() => {
    index++;
    draw();
  }, 2600);
};
function motion() {
  stop();
  byId("play").hidden = reduced.matches;
}
reduced.addEventListener("change", motion);
byId("fetch").onclick = async () => {
  stop();
  byId("saved").disabled = byId("fetch").disabled = true;
  byId("status").textContent = "공식 API 조회 중 · 기존 기록 표시";
  try {
    const response = await fetch(api, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new DivisionError("HTTP " + response.status);
    load(
      await response.json(),
      "공식 API 실측 · 조회 " +
        new Date().toISOString().slice(0, 19).replace("T", " ") +
        " UTC",
    );
    compareSaved(rows);
    if (failures) recovery = { previous: lastSuccess, attempts: failures };
    lastSuccess = new Map(rows.map((row) => [row.id, row]));
    failures = 0;
    showRecovery(Number(byId("limit").value));
    byId("status").textContent = "조회 완료 · 자동 갱신 없음";
  } catch (error) {
    failures++;
    recovery = null;
    byId("recovery").hidden = true;
    const reason =
      error instanceof DivisionError
        ? error.message
        : error.name === "TimeoutError"
          ? "시간 초과 (10초)"
          : error instanceof SyntaxError
            ? "JSON 형식 오류"
            : "네트워크 또는 브라우저 오류";
    byId("status").textContent = "조회 실패 · " + reason + " · 이전 기록 유지";
  } finally {
    byId("saved").disabled = byId("fetch").disabled = false;
  }
};
function restoreBookmark() {
  if (!location.hash) return;
  const params = new URLSearchParams(location.hash.slice(1));
  const target = rows.findIndex((r) => String(r.id) === params.get("division"));
  const limit = params.get("limit");
  const baseline = params.get("base") ?? "";
  const budget = params.get("budget") ?? "";
  const move = params.get("move") ?? "0";
  const direction = params.get("outcome") ?? "0";
  const button = Array.from(outcomeButtons).find((b) => b.value === direction);
  if (
    target < 0 ||
    !/^(0|-?[1-9]\d{0,2})$/.test(move) ||
    Number(move) < -rows[target].a ||
    Number(move) > rows[target].n ||
    !button ||
    !Array.from(base.options).some((o) => o.value === baseline) ||
    !Array.from(byId("budget").options).some((o) => o.value === budget) ||
    ["division", "limit", "budget", "outcome", "base", "move"].some(
      (k) => params.getAll(k).length > 1,
    ) ||
    !Array.from(byId("limit").options).some((o) => o.value === limit)
  ) {
    byId("pinStatus").textContent =
      "저장본에 없는 안건 또는 잘못된 기준입니다.";
    return;
  }
  base.value = baseline;
  compareThresholds();
  byId("limit").value = limit;
  byId("budget").value = budget;
  outcome = Number(direction);
  jump(target);
  slider.value = move;
  slider.oninput();
  byId("pinStatus").textContent = [
    "새로고침 시 ID " + rows[target].id,
    byId("moveLabel").textContent,
    limit + "%",
    budget && byId("budget").selectedOptions[0].textContent,
    outcome && button.firstChild.textContent.trim(),
  ]
    .filter(Boolean)
    .join(" · ");
}
byId("pin").onclick = () => {
  stop();
  const params = new URLSearchParams({
    division: rows[index].id,
    limit: byId("limit").value,
  });
  if (byId("budget").value) params.set("budget", byId("budget").value);
  if (base.value) params.set("base", base.value);
  if (outcome) params.set("outcome", String(outcome));
  if (slider.valueAsNumber) params.set("move", slider.value);
  window.history.replaceState(null, "", "#" + params);
  restoreBookmark();
};
reset();
restoreBookmark();
motion();
