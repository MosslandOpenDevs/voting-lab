const api =
  "https://commonsvotes-api.parliament.uk/data/divisions.json/search?take=16";
const byId = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let rows = [],
  index = 0,
  timer = null;
function normalize(data) {
  if (!Array.isArray(data) || !data.length) throw Error("Empty");
  const ids = new Set();
  return data
    .map(
      ({
        DivisionId: id,
        Date: date,
        Title: title,
        AyeCount: a,
        NoCount: n,
      }) => {
        if (
          !Number.isSafeInteger(id) ||
          id < 1 ||
          ids.has(id) ||
          typeof date !== "string" ||
          !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(date) ||
          !Number.isFinite(Date.parse(date)) ||
          typeof title !== "string" ||
          !title.trim() ||
          ![a, n].every((x) => Number.isInteger(x) && x >= 0 && x <= 650) ||
          a + n === 0 ||
          a + n > 650
        )
          throw Error("Invalid division");
        ids.add(id);
        return { id, date, title: title.trim(), a, n, total: a + n };
      },
    )
    .sort((x, y) => x.date.localeCompare(y.date) || x.id - y.id)
    .slice(-16);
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
function draw() {
  const row = rows[index],
    limit = Number(byId("limit").value);
  const passes = (r) => 100 * r.a >= limit * r.total;
  byId("counter").textContent = index + 1 + " / " + rows.length;
  byId("clock").textContent =
    row.date.slice(0, 16).replace("T", " ") + " · ID " + row.id;
  byId("title").textContent = row.title;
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
  byId("decision").textContent = passes(row) ? "가결" : "부결";
  const [half, selected] = cutoffs(row.total, limit);
  showReversal("flipHalf", row, half);
  showReversal("flipLimit", row, selected);
  byId("threshold").textContent = limit + "% 이상";
  byId("switches").textContent = switchHalf + "표";
  byId("switchLimit").textContent = switchLimit + "표";
  const added = (count) =>
    count + "표" + (row.total + count > 650 ? " (한도 초과)" : "");
  byId("addHalf").textContent = added(addHalf);
  byId("addLimit").textContent = added(addLimit);
  const differences = byId("differences");
  const matches = rows.filter((r) => r.a > r.n !== passes(r));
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
    const option = new Option("ID " + r.id + " · " + r.title, String(r.id));
    differences.add(option);
    option.selected = r.id === row.id;
  }
  byId("summary").textContent =
    "전체 " + rows.length + "건 중 " + changed + "건에서 두 판정이 다릅니다.";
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
function load(data, source) {
  const fresh = normalize(data);
  stop();
  rows = fresh;
  index = 0;
  byId("source").textContent = source;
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
byId("differences").onchange = (event) => {
  const target = rows.findIndex((r) => r.id === Number(event.target.value));
  if (target >= 0) jump(target);
  else draw();
};
byId("limit").onchange = () => jump(index);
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
    if (!response.ok) throw Error();
    load(
      await response.json(),
      "공식 API 실측 · 조회 " +
        new Date().toISOString().slice(0, 19).replace("T", " ") +
        " UTC",
    );
    byId("status").textContent = "조회 완료 · 자동 갱신 없음";
  } catch {
    byId("status").textContent = "연결 실패 또는 응답 오류 · 이전 기록 유지";
  } finally {
    byId("saved").disabled = byId("fetch").disabled = false;
  }
};
reset();
motion();
