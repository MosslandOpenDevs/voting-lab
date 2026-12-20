const $ = (id) => document.getElementById(id),
  colors = ["var(--a, #ac99ff)", "var(--b, #67f2ce)", "var(--c, #ffab61)"],
  abc = "ABC";
let w = sample,
  t = 0,
  frame;

let layout;
function renderHeadline(p, r) {
  if (document.body.classList.contains("movie")) {
    $("intro").innerHTML = tr(
      "아무도 마음을<br>바꾸지 않았는데",
      "Same preferences.",
    );
    $("headline").textContent =
      p.winner === r.winner
        ? tr("결과도 같을까요?", "Same winner.")
        : tr("당선자가 바뀌었습니다.", "Different winners.");
    return;
  }
  const [first, last] = r.rounds;
  const tied = r.rounds.some(
    (round) => new Set(Object.values(round)).size < Object.keys(round).length,
  );
  const votes = last[r.winner];
  $("intro").textContent = tr("같은 표,", "Same ballots,");
  $("headline").textContent =
    p.winner === r.winner
      ? tr("같은 당선자", "same winner")
      : tr("다른 당선자", "different winners");
  $("dek").textContent =
    tr(
      `최다 득표 당선자는 ${p.winner}(${first[p.winner]}표), 결선 당선자는 ${r.winner}(${votes}표)입니다.`,
      `${p.winner} wins by plurality (${first[p.winner]}). ${r.winner} wins the runoff (${votes}).`,
    ) +
    (tied
      ? tr(
          " 동률은 A → B → C 순으로 처리합니다.",
          " Ties favor A, then B, then C.",
        )
      : "");
}
function prepareLayout() {
  const p = count(w, "plurality"),
    r = count(w, "runoff"),
    [a, b] = r.rounds;
  const out = [...abc].find((k) => !(k in b));
  const total = w.reduce((a, b) => a + b);
  $("total").textContent = total;
  $("unit").textContent = tr("명", total === 1 ? " voter" : " voters");
  renderHeadline(p, r);
  $("plot").innerHTML = [...abc]
    .map(
      (k, j) =>
        '<div class="row" style="color:' +
        colors[j] +
        '"><span>' +
        k +
        "</span><span>" +
        a[k] +
        "</span></div>",
    )
    .join("");

  const { positions, transfer } = createDots(a, b, out);
  renderComparison(p, r, a, b, transfer);
  layout = { p, r, a, b, out, transfer, positions };
}
function createDots(a, b, out) {
  const positions = [];
  const start = { A: 0, B: 0, C: 0 },
    end = { ...a },
    moves = {};
  const width = $("plot").clientWidth - 100,
    h = $("plot").clientHeight / 3;
  const maximum = Math.max(...Object.values(b));
  const rows =
    maximum <= 9
      ? 1
      : Math.min(
          maximum,
          Math.max(1, Math.round(Math.sqrt((maximum * (h - 16)) / width))),
        );
  const cols = Math.ceil(maximum / rows);
  const step = Math.min(64, width / cols, (h - 16) / rows),
    size = step * 0.78;
  ranks.forEach((rank, j) => {
    const from = rank[0],
      to = from === out ? rank[1] : from;
    for (let i = 0; i < w[j]; i++) {
      const s = start[from]++,
        e = from === to ? s : end[to]++;
      if (from !== to) moves[to] = (moves[to] || 0) + 1;
      const dot = document.createElement("i");

      dot.setAttribute("aria-hidden", "true");
      if (size >= 23 && document.body.classList.contains("paper"))
        dot.textContent = from;
      const position = (candidate, index) => ({
        left: 50 + step * (index % cols),
        top:
          h * (abc.indexOf(candidate) + 0.5) -
          size / 2 +
          step * (Math.floor(index / cols) - (rows - 1) / 2),
      });
      Object.assign(dot.style, {
        width: size + "px",
        height: size + "px",
        background: colors[abc.indexOf(from)],
      });
      $("plot").append(dot);
      positions.push({ dot, start: position(from, s), end: position(to, e) });
    }
  });
  const transfer =
    Object.entries(moves)
      .map(([k, n]) => out + " → " + k + "　" + n + tr("표", ""))
      .join("  /  ") || tr("이동 없음", "No transfers");

  return { positions, transfer };
}
function renderComparison(p, r, a, b, transfer) {
  $("audit").textContent = ranks.map((v, i) => v + " × " + w[i]).join(" · ");
  $("counts").innerHTML = [
    [p, a, tr("최다 득표", "Plurality")],
    [r, b, tr("결선", "Runoff")],
  ]
    .map(
      ([result, totals, label]) =>
        "<tr><th scope='row'>" +
        label +
        "</th>" +
        [...abc]
          .map((k) => "<td>" + (totals[k] ?? tr("제외", "Out")) + "</td>")
          .join("") +
        "<td>" +
        result.winner +
        "</td></tr>",
    )
    .join("");
  $("legend").textContent =
    tr(
      "점 색은 첫 선택을 나타냅니다. 결선 표 이동 · ",
      "Colors show first choices. Runoff transfers · ",
    ) + transfer;
}

function updateStatus(x) {
  const { p, r, a, b, out, transfer } = layout;
  const final = x === 1;
  $("first").setAttribute("aria-pressed", x === 0);
  $("second").setAttribute("aria-pressed", x > 0);
  $("first").className = x === 0 ? "active" : "";
  $("second").className = x > 0 ? "active" : "";
  document.querySelectorAll("#plot .row").forEach((row, i) => {
    row.lastElementChild.textContent = (final ? b : a)[abc[i]] ?? "–";
  });
  $("note").textContent = x
    ? transfer
    : tr("첫 번째 선호만 집계", "First choices only");
  $("result").textContent =
    x === 0
      ? p.winner + tr(" 당선", " wins")
      : final
        ? tr("최다 ", "Plurality ") +
          p.winner +
          tr("  →  결선 ", " → Runoff ") +
          r.winner +
          tr(" 당선", "")
        : out + tr(" 제외 · 다음 선호로 이동", " eliminated");
}
function draw(x) {
  const phase = x === 0 ? "first" : x === 1 ? "final" : "moving";
  if (layout.phase !== phase) {
    updateStatus(x);
    layout.phase = phase;
  }
  t = x;
  for (const { dot, start, end } of layout.positions) {
    const left = start.left + (end.left - start.left) * x;
    const top = start.top + (end.top - start.top) * x;
    dot.style.transform = "translate(" + left + "px," + top + "px)";
  }
}
function refresh(x = t) {
  prepareLayout();
  draw(x);
}
function set(v) {
  cancelAnimationFrame(frame);
  w = v;
  $("inputs").innerHTML = ranks
    .map(
      (rank, i) =>
        "<label>" +
        [...rank]
          .map((k) => `<b style="color:var(--${k.toLowerCase()})">${k}</b>`)
          .join(" › ") +
        '<input type="number" min="0" max="99" value="' +
        w[i] +
        '"></label>',
    )
    .join("");
  refresh(0);
}
$("inputs").onchange = () => {
  try {
    const v = Array.from(
      document.querySelectorAll("input"),
      (el) => el.valueAsNumber,
    );
    count(v, "plurality");
    cancelAnimationFrame(frame);
    w = v;
    refresh(0);
  } catch {
    alert(
      tr(
        "음이 아닌 정수로 총 1~99명을 입력하세요.",
        "Enter whole numbers of zero or more, totaling 1–99.",
      ),
    );
    set(w);
  }
};
$("reset").onclick = () => set(smallest());
$("tie").onclick = () => set(smallest({ allowTies: true }));
$("same").onclick = () => set([5, 3, 1, 0, 0, 0]);
$("first").onclick = () => {
  cancelAnimationFrame(frame);
  refresh(0);
};
$("play").onclick = $("second").onclick = () => {
  cancelAnimationFrame(frame);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return draw(1);
  const start = performance.now();
  function tick() {
    const u = Math.min(1, (performance.now() - start) / 1600);
    draw(u * u * (3 - 2 * u));
    if (u < 1) frame = requestAnimationFrame(tick);
  }
  tick();
};
$("save").onclick = () => {
  const link = document.createElement("a"),
    rule = t ? "runoff" : "plurality";
  link.download = rule + ".json";
  link.href =
    "data:application/json," +
    encodeURIComponent(JSON.stringify(count(w, rule)));
  link.click();
};
let selectedBeforePrint;
window.onbeforeprint = () => {
  selectedBeforePrint = t === 0 ? 0 : 1;
  cancelAnimationFrame(frame);
  draw(1);
};
window.onafterprint = () => refresh(selectedBeforePrint);
window.onresize = () => refresh();
let english = location.hash === "#en";
const tr = (ko, en) => (english ? en : ko);
const labels = {
  "#language": "한국어",
  "#candidate": "Candidate",
  "#scale": "One dot per vote",
  "#votes": "Votes",
  "#synthetic": "Synthetic",

  "#first": "01  Plurality",
  "#second": "02  Runoff",
  "aside strong": "Voters by ranking",
  "aside small": "1–99 total",
  "#reset": "Smallest tie-free reversal · 9",
  "#tie": "Three-way tie · 3",
  "#same": "Same winner",
  "#play": "▶ Trace votes",
  "#save": "Export JSON",
  "footer button:last-child": "Print comparison",
  "thead th:first-child": "Rule",
  "thead th:last-child": "Winner",
  "#rules":
    "Ties favor A, then B, then C. Each voter supports their preferred option among the top two in the runoff.",
};
const translations = Object.entries(labels).map(([key, en]) => {
  const element = document.querySelector(key);
  return { element, ko: element.textContent, en };
});
function translate() {
  document.documentElement.lang = tr("ko", "en");
  $("dao").href = english ? "dao.html#en" : "dao.html";
  for (const { element, ko, en } of translations)
    element.textContent = tr(ko, en);
  refresh();
}
$("language").onclick = () => {
  english = !english;
  translate();
};
set(sample);
translate();
