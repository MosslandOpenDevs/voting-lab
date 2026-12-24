const api =
  "https://commonsvotes-api.parliament.uk/data/divisions.json/search?take=16";
const requestedCount = Number(new URL(api).searchParams.get("take"));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
// The vote the page opens with: 324 to 112, three votes short of 75%.
const opening = 2523;
let rows = [],
  index = 0,
  timer = null,
  // The rule explained above the bar: "" is a simple majority.
  mark = "75",
  outcome = 0;

// ---- Words -----------------------------------------------------------------
const verdict = (passed) =>
  passed ? tr("가결", "Pass", "可決") : tr("부결", "Fail", "否決");
const turn = (from, to) => verdict(from) + " → " + verdict(to);
const direction = (delta) =>
  delta > 0
    ? tr("반대 → 찬성", "No → aye", "反対 → 賛成")
    : tr("찬성 → 반대", "Aye → no", "賛成 → 反対");
const ballots = (n) =>
  tr(`${n}표`, n === 1 ? "1 vote" : `${n} votes`, `${n}票`);
const items = (n) => tr(`${n}건`, String(n), `${n}件`);
const majorityName = () => tr("과반", "Majority", "過半数");
const orMore = (limit) =>
  tr(`${limit}% 이상`, `${limit}% or more`, `${limit}%以上`);
const stamp = (date) => date.slice(0, 16).replace("T", " ");
const rate = ({ a, total }) => (100 * a) / total;
// A share just off a pass mark takes the decimals that tell the two apart.
function shareOf(row) {
  let digits = 1;
  const alike = (limit) =>
    Number(rate(row).toFixed(digits)) === limit &&
    100 * row.a !== limit * row.total;
  while (marks.some((limit) => alike(Number(limit) || 50))) digits++;
  return rate(row).toFixed(digits) + "%";
}

// ---- Records ---------------------------------------------------------------
// Only expose locally defined diagnostics, never raw response bodies. The
// message is a function, so it follows the language of the page.
class DivisionError extends Error {
  constructor(...words) {
    super("Invalid divisions");
    this.words = words;
  }
}
function normalize(data) {
  if (!Array.isArray(data))
    throw new DivisionError(
      "배열 형식 오류",
      "the response is not a list",
      "応答が一覧ではありません",
    );
  if (!data.length)
    throw new DivisionError("빈 목록", "the list is empty", "一覧が空です");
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
      const fail = (ko, en, ja) => {
        throw new DivisionError(
          `응답 ${i + 1}행 · ${ko}`,
          `row ${i + 1}: ${en}`,
          `応答${i + 1}行目 · ${ja}`,
        );
      };
      const wrong = (field) =>
        fail(field + " 오류", "invalid " + field, field + "が不正");
      if (!Number.isSafeInteger(id) || id < 1) wrong("DivisionId");
      if (ids.has(id))
        fail(`ID ${id} 중복`, `ID ${id} appears twice`, `ID ${id}が重複`);
      if (
        typeof date !== "string" ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(date) ||
        !Number.isFinite(Date.parse(date))
      )
        wrong("Date");
      if (typeof title !== "string" || !title.trim()) wrong("Title");
      for (const [field, value] of [
        ["AyeCount", a],
        ["NoCount", n],
      ]) {
        if (!Number.isInteger(value) || value < 0 || value > 650) wrong(field);
      }
      if (a + n === 0 || a + n > 650)
        fail(
          "찬반 합계 범위 오류",
          "total outside 1–650",
          "賛否の合計が範囲外",
        );
      ids.add(id);
      return { id, date, title: title.trim(), a, n, total: a + n };
    })
    .sort((x, y) => x.date.localeCompare(y.date) || x.id - y.id)
    .slice(-requestedCount);
}

// ---- Rules -----------------------------------------------------------------
// A switch leaves the denominator fixed. Each new yes also increases it by one.
function cutoffs(total, limit) {
  return [Math.floor(total / 2) + 1, Math.ceil((limit * total) / 100)];
}
function reversal(a, cutoff) {
  // Reach the cutoff to pass, or fall one vote below it to fail.
  return a < cutoff ? cutoff - a : cutoff - 1 - a;
}
const cutoffFor = (total, rule) => cutoffs(total, Number(rule))[rule ? 1 : 0];
const passes = (row, limit) => 100 * row.a >= limit * row.total;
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

// ---- The vote --------------------------------------------------------------
const slider = $("moveVotes");
const limitNow = () => Number($("limit").value);
const marks = ["", ...Array.from($("limit").options, (o) => o.value)];
$("marks").replaceChildren(
  ...marks.map((rule) => {
    const button = document.createElement("button");
    button.type = "button";
    button.value = rule;
    button.innerHTML =
      '<span></span><b class="token"></b><span class="score"></span>';
    return button;
  }),
);
$("marks").onclick = ({ target }) => {
  const button = target.closest("button");
  if (!button) return;
  stop();
  mark = button.value;
  if (mark) $("limit").value = mark;
  draw();
};
let trialRow;
function showTrial(row, limit) {
  slider.min = -row.a;
  slider.max = row.n;
  slider.value = trialRow === row ? slider.value : 0;
  trialRow = row;
  const [half, selected] = cutoffs(row.total, limit);
  const move = slider.valueAsNumber;
  const a = row.a + move,
    n = row.total - a;

  // One result for each pass mark, with the votes that would turn it.
  for (const button of $("marks").children) {
    const cutoff = cutoffFor(row.total, button.value);
    const [name, token, score] = button.children;
    const passed = a >= cutoff;
    button.ariaPressed = String(button.value === mark);
    name.textContent = button.value
      ? button.value + "%"
      : tr("과반", ">50%", "過半数");
    token.textContent = verdict(passed);
    token.style.setProperty("--tint", passed ? "var(--b)" : "var(--c)");
    const change = Math.abs(reversal(a, cutoff));
    score.textContent = tr(`${change}표`, String(change), `${change}票`);
    score.classList.toggle("mark", passed !== row.a >= cutoff);
  }

  $("aye").textContent = tr(`찬성 ${a}표`, `${a} ayes`, `賛成 ${a}票`);
  $("no").textContent = tr(`반대 ${n}표`, `${n} noes`, `反対 ${n}票`);
  const share = shareOf({ a, total: row.total });
  $("ratio").textContent = tr(
    `${share} / ${row.total}표`,
    `${share} of ${row.total}`,
    `${share} / ${row.total}票`,
  );
  $("yes").style.width = (100 * a) / row.total + "%";
  $("mark").style.left = (mark || 50) + "%";
  $("mark").firstElementChild.textContent = (mark || 50) + "%";

  const delta = reversal(a, cutoffFor(row.total, mark));
  const where = mark ? mark + "%" : majorityName();
  $("answer").innerHTML = `<strong>${
    n === 0
      ? tr(
          "모두 찬성이라 어떤 기준에서도 가결입니다.",
          "Every vote was an aye, so it passes at any mark.",
          "全票が賛成なので、どの基準でも可決です。",
        )
      : a > n
        ? tr(
            `찬성이 ${share}입니다. 기준이 이보다 높았다면 부결입니다.`,
            `Ayes were ${share}. Any higher pass mark would have failed it.`,
            `賛成は${share}。基準がこれより高ければ否決です。`,
          )
        : tr(
            `찬성이 ${share}로 과반이 아닙니다. 여섯 기준에서 모두 부결입니다.`,
            `Ayes were ${share}, not a majority. It fails at all six marks.`,
            `賛成は${share}で過半数ではなく、6つの基準すべてで否決です。`,
          )
  }</strong> ${
    delta > 0
      ? tr(
          `${where} 기준에서는 ${delta}표가 반대에서 찬성으로 옮기면 가결입니다.`,
          `At ${mark ? where : "a simple majority"}, it passes if ${delta} ${delta === 1 ? "no turns" : "noes turn"} into ${delta === 1 ? "an aye" : "ayes"}.`,
          `${where}なら、${delta}票が反対から賛成に移ると可決です。`,
        )
      : tr(
          `${where} 기준에서는 ${-delta}표가 찬성에서 반대로 옮기면 부결입니다.`,
          `At ${mark ? where : "a simple majority"}, it fails if ${-delta} ${delta === -1 ? "aye turns" : "ayes turn"} into ${delta === -1 ? "a no" : "noes"}.`,
          `${where}なら、${-delta}票が賛成から反対に移ると否決です。`,
        )
  }`;
  const movement = move
    ? direction(move) +
      " · " +
      tr(
        `${Math.abs(move)}표 이동`,
        `${ballots(Math.abs(move))} moved`,
        `${Math.abs(move)}票を移動`,
      )
    : tr(
        "막대의 동그라미를 끌면 표가 옮겨 갑니다.",
        "Drag the circle on the bar to move votes.",
        "棒の丸を動かすと票が移ります。",
      );
  $("moveLabel").textContent = movement;
  slider.setAttribute(
    "aria-label",
    tr("옮긴 표", "Votes that change sides", "移した票"),
  );
  slider.setAttribute(
    "aria-valuetext",
    move ? movement : tr("이동 없음", "None moved", "移動なし"),
  );
  for (const [id, name, cutoff] of [
    ["toFlip", majorityName(), half],
    ["toLimit", limit + "%", selected],
  ]) {
    const step = reversal(row.a, cutoff);
    $(id).textContent = tr(
      `${name} 뒤집기 ${Math.abs(step)}표`,
      `Flip ${name.toLowerCase()} (${Math.abs(step)})`,
      `${name}を覆す ${Math.abs(step)}票`,
    );
    $(id).onclick = () => {
      stop();
      slider.value = step;
      draw();
    };
  }
  $("undoMove").disabled = !move;

  // The same comparison in numbers, below.
  $("boundary").textContent =
    half === selected
      ? tr(
          `판정 차이 없음 · 찬성 ${half}표부터 모두 가결`,
          `No difference: both pass from ${half} ayes`,
          `判定の差なし · 賛成${half}票からどちらも可決`,
        )
      : tr(
          `판정 불일치 · 찬성 ${half}~${selected - 1}표 (과반만 가결)`,
          `The two rules disagree from ${half} to ${selected - 1} ayes: only a majority passes`,
          `判定が分かれる範囲 · 賛成${half}〜${selected - 1}票(過半数だけ可決)`,
        );
  const tally = (name, yes) => {
    const no = row.total - yes;
    const result =
      yes === no
        ? tr("동률 · 과반 미달", "tie, not a majority", "同数 · 過半数に不足")
        : verdict(yes > no);
    const gap = Math.abs(yes - no);
    return tr(
      `${name} · 찬성 ${yes} / 반대 ${no} · ${gap}표 차 · ${result}`,
      `${name}: ${yes} ayes / ${no} noes · margin ${gap} · ${result}`,
      `${name} · 賛成 ${yes} / 反対 ${no} · ${gap}票差 · ${result}`,
    );
  };
  $("originalVotes").textContent = tally(tr("원본", "Recorded", "記録"), row.a);
  $("trialVotes").textContent = tally(tr("가정", "Moved", "仮定"), a);
  $("verdict").textContent = [
    [majorityName(), half],
    [limit + "%", selected],
  ]
    .map(([name, cutoff]) =>
      tr(
        `${name} (찬성 ${cutoff}표부터) · ${turn(row.a >= cutoff, a >= cutoff)}`,
        `${name} (from ${cutoff} ayes): ${turn(row.a >= cutoff, a >= cutoff)}`,
        `${name}(賛成${cutoff}票から) · ${turn(row.a >= cutoff, a >= cutoff)}`,
      ),
    )
    .join("\n");
  $("trialVotes").hidden = $("verdict").hidden = !move;
}
slider.oninput = () => {
  stop();
  showTrial(rows[index], limitNow());
};
$("undoMove").onclick = () => {
  slider.value = 0;
  draw();
};

// ---- Every vote ------------------------------------------------------------
// "Bill: Amendment 5" starts with the amendment, so rows can be told apart.
function entry(row, i) {
  const [parent, ...rest] = row.title.split(": ");
  const button = document.createElement("button");
  button.type = "button";
  button.title = row.title;
  button.innerHTML =
    '<span lang="en"><strong></strong> <span class="muted"></span></span><b></b><i></i>';
  const [name, share] = button.children;
  name.firstElementChild.textContent = rest.join(": ") || parent;
  name.lastElementChild.textContent = rest.length ? parent : "";
  share.textContent = shareOf(row);
  button.onclick = () => {
    jump(i);
    // On a phone the vote is above the list.
    if ($("vote").getBoundingClientRect().top < 0)
      $("vote").scrollIntoView({ block: "start" });
  };
  return button;
}
function listVotes() {
  const buttons = rows.map(entry);
  $("passing").replaceChildren(
    ...buttons.filter((_, i) => rows[i].a > rows[i].n),
  );
  $("failing").replaceChildren(
    ...buttons.filter((_, i) => rows[i].a <= rows[i].n),
  );
  buttons.forEach((button, i) => (button.dataset.id = rows[i].id));
}
function showList() {
  // The verdicts below follow the chosen mark, not the recorded result.
  $("others").textContent = tr(
    `${mark ? mark + "%" : majorityName()} 기준 결과`,
    mark ? `Results at ${mark}%` : "Majority results",
    `${mark ? mark + "%" : majorityName()}での結果`,
  );
  const failed = $("failing").children.length;
  const [from, to] = [rows[0], rows.at(-1)].map((r) => r.date.slice(0, 10));
  $("amount").textContent = from === to ? from : `${from} – ${to.slice(5)}`;
  $("rejected").hidden = !failed;
  $("rejected").firstElementChild.textContent = tr(
    `과반에 못 미친 ${failed}건`,
    `${failed} without a majority`,
    `過半数に届かなかった${failed}件`,
  );
  if (rows[index].a <= rows[index].n) $("rejected").open = true;
  rows.forEach((row, i) => {
    const button = document.querySelector(`.votes [data-id="${row.id}"]`);
    const passed = mark ? passes(row, Number(mark)) : row.a > row.n;
    button.setAttribute("aria-current", String(i === index));
    button.style.setProperty("--tint", passed ? "var(--b)" : "var(--c)");
    button.lastElementChild.textContent = verdict(passed);
  });
}

// ---- Comparison tools ------------------------------------------------------
const base = $("base");
const basePasses = (r) =>
  base.value ? passes(r, Number(base.value)) : r.a > r.n;
const thresholdButtons = marks.slice(1).map((value) => {
  const button = document.createElement("button");
  button.type = "button";
  button.value = value;
  button.append(value + "%", document.createElement("b"));
  button.onclick = () => {
    $("limit").value = value;
    $("limit").onchange();
  };
  $("thresholds").append(button);
  return button;
});
const outcomeButtons = [...$("outcomes").children];
for (const button of outcomeButtons)
  button.onclick = () => {
    outcome = Number(button.value);
    jump(index);
  };
const choose = (title, options, disabled) => {
  const prompt = new Option(title, "");
  prompt.disabled = disabled;
  return [prompt, ...options];
};
function showReversal(id, row, cutoff) {
  const delta = reversal(row.a, cutoff);
  const yes = row.a + delta,
    no = row.n - delta;
  const result =
    delta > 0
      ? verdict(true)
      : (yes === no ? tr("동률 · ", "tie, ", "同数 · ") : "") + verdict(false);
  $(id).textContent = direction(delta) + " " + ballots(Math.abs(delta));
  $(id + "After").textContent = tr(
    `찬성 ${yes} · 반대 ${no} → ${result}`,
    `${yes} ayes, ${no} noes → ${result}`,
    `賛成 ${yes} · 反対 ${no} → ${result}`,
  );
}
function transitionLabel(previous, current, limit) {
  if (!previous)
    return tr(
      "표시 구간 첫 표결 · 이전 비교 없음",
      "First vote shown, nothing to compare with",
      "表示範囲の最初の採決 · 前との比較なし",
    );
  if (previous.date === current.date)
    return tr(
      "동일 시각 표결 · 선후 비교 보류",
      "Recorded at the same time, so the order is unknown",
      "同じ時刻の採決 · 前後は比べません",
    );
  const change = Number((rate(current) - rate(previous)).toFixed(1));
  const points = `${change > 0 ? "+" : ""}${change.toFixed(1)}`;
  const majority = turn(previous.a > previous.n, current.a > current.n);
  const chosen = turn(passes(previous, limit), passes(current, limit));
  return tr(
    `서로 다른 표결 · ID ${previous.id} → ${current.id} · 찬성률 ${points}%p · 모의 과반 ${majority} · ${limit}% ${chosen}`,
    `Different votes · ID ${previous.id} → ${current.id} · ayes ${points} points · majority ${majority} · ${limit}% ${chosen}`,
    `別々の採決 · ID ${previous.id} → ${current.id} · 賛成率 ${points}ポイント · 過半数 ${majority} · ${limit}% ${chosen}`,
  );
}
function showTransitions(limit) {
  const options = [];
  for (let i = 1; i < rows.length; i++) {
    const before = rows[i - 1],
      after = rows[i];
    if (
      before.date === after.date ||
      passes(before, limit) === passes(after, limit)
    )
      continue;
    options.push(
      new Option(
        `${turn(!passes(after, limit), passes(after, limit))} · ID ${before.id} → ${after.id}`,
        after.id,
      ),
    );
  }
  const menu = $("transitions");
  menu.replaceChildren(
    new Option(
      tr(
        `${limit}% · 시간순 판정 전환 ${options.length}건`,
        `${limit}% · ${options.length} changes of result in order`,
        `${limit}% · 時系列で判定が変わる ${options.length}件`,
      ),
      "",
    ),
    ...options,
  );
  menu.disabled = !options.length;
  menu.value = String(rows[index].id);
  if (menu.selectedIndex < 0) menu.value = "";
}
function showDifferences(limit) {
  const differing = (value) =>
    rows.filter((r) => basePasses(r) !== passes(r, value));
  for (const button of thresholdButtons) {
    button.ariaPressed = String(Number(button.value) === limit);
    button.lastElementChild.textContent = items(
      differing(Number(button.value)).length,
    );
  }
  const matches = differing(limit);
  const menu = $("differences");
  menu.replaceChildren(
    new Option(
      matches.length
        ? tr(
            `${limit}% 기준 · ${matches.length}건 중 선택`,
            `${limit}% · choose from ${matches.length}`,
            `${limit}% · ${matches.length}件から選ぶ`,
          )
        : tr(
            `${limit}% 기준 · 해당 안건 없음`,
            `${limit}% · no such vote`,
            `${limit}% · 該当なし`,
          ),
      "",
    ),
    ...matches.map(
      (r) =>
        new Option(
          `${turn(basePasses(r), !basePasses(r))} · ID ${r.id} · ${r.title}`,
          r.id,
        ),
    ),
  );
  menu.disabled = !matches.length;
  menu.value = String(rows[index].id);
  if (menu.selectedIndex < 0) menu.value = "";
  $("summary").textContent = tr(
    `${base.selectedOptions[0].textContent} → ${limit}% 이상 · 표시 중인 ${rows.length}건 중 ${matches.length}건에서 두 판정이 다릅니다.`,
    `${base.selectedOptions[0].textContent} → ${limit}% or more: the results differ in ${matches.length} of ${rows.length} votes.`,
    `${base.selectedOptions[0].textContent} → ${limit}%以上: ${rows.length}件のうち${matches.length}件で判定が違います。`,
  );
}
function showMargins(limit) {
  const budget = Number($("budget").value);
  const near = rows
    .map((row) => ({
      row,
      delta: reversal(row.a, cutoffFor(row.total, String(limit))),
    }))
    .filter(({ delta }) => !budget || Math.abs(delta) <= budget)
    .sort(
      (x, y) => Math.abs(x.delta) - Math.abs(y.delta) || x.row.id - y.row.id,
    );
  const group = (sign) =>
    sign ? near.filter(({ delta }) => Math.sign(delta) === sign) : near;
  for (const button of outcomeButtons) {
    const sign = Number(button.value);
    button.ariaPressed = String(sign === outcome);
    button.lastElementChild.textContent = group(sign).length;
  }
  const ranked = group(outcome);
  const options = ranked.map(
    ({ row, delta }) =>
      new Option(
        `${ballots(Math.abs(delta))} · ${direction(delta)} · ID ${row.id} · ${row.title}`,
        row.id,
      ),
  );
  const menu = $("margins");
  menu.replaceChildren(
    ...(budget || outcome
      ? choose(
          ranked.length
            ? tr("안건 선택", "Choose a vote", "採決を選ぶ")
            : tr("해당 안건 없음", "No such vote", "該当なし"),
          options,
          true,
        )
      : options),
  );
  menu.disabled = !ranked.length;
  menu.value = String(rows[index].id);
  if (menu.selectedIndex < 0) menu.value = "";
  $("marginCount").textContent = tr(
    `${ranked.length} / ${rows.length}건`,
    `${ranked.length} of ${rows.length}`,
    `${ranked.length} / ${rows.length}件`,
  );
  const chosen = new Set(ranked.map(({ row }) => row.id));
  const days = new Map();
  for (const r of rows) {
    const date = r.date.slice(0, 10);
    const day = days.get(date) ?? { total: 0, count: 0 };
    day.total++;
    if (chosen.has(r.id)) day.count++;
    days.set(date, day);
  }
  $("dailyMargins").replaceChildren(
    ...Array.from(days, ([date, { count, total }]) => {
      const line = document.createElement("div");
      const meter = document.createElement("meter");
      meter.max = total;
      meter.value = count;
      meter.setAttribute("aria-hidden", "true");
      line.append(
        date + " ",
        meter,
        ` ${count}/${items(total)} · ${Math.round((100 * count) / total)}%`,
      );
      return line;
    }),
  );
}
function showHistory(limit) {
  const chart = $("history");
  chart.style.setProperty("--limit", limit + "%");
  [...chart.children].forEach((button, i) =>
    button.setAttribute("aria-current", String(i === index)),
  );
  $("orderNote").textContent = tr(
    `과거 → 최근 · 막대는 찬성률, 가로선은 ${limit}%`,
    `Oldest to latest · bars show ayes, the line is ${limit}%`,
    `古い順 · 棒は賛成率、横線は${limit}%`,
  );
}

// ---- Latest records --------------------------------------------------------
// Compare only validated API responses within this tab, never the bundled sample.
let lastSuccess = null,
  failures = 0,
  recovery = null,
  source = () => "",
  report = () => "";
function showRecovery(limit) {
  const panel = $("recovery");
  panel.hidden = !recovery;
  if (!recovery) return;
  const { previous, attempts } = recovery;
  const resumed = tr(
    `조회 재개 · 연속 실패 ${attempts}회`,
    `Back after ${attempts} failed ${attempts === 1 ? "request" : "requests"}`,
    `取得を再開 · 連続失敗 ${attempts}回`,
  );
  if (!previous) {
    panel.textContent =
      resumed +
      " · " +
      tr(
        "이전 정상 응답 없음",
        "no earlier response to compare",
        "以前の正常な応答なし",
      );
    return;
  }
  const common = rows.filter((row) => previous.has(row.id));
  const changed = common.filter(
    (row) => passes(previous.get(row.id), limit) !== passes(row, limit),
  );
  const ids = changed.map((row) => row.id).join(", ");
  panel.textContent = [
    resumed,
    tr(
      `동일 ID ${common.length}건`,
      `${common.length} shared IDs`,
      `同じID ${common.length}件`,
    ),
    tr(
      `이전에만 ${previous.size - common.length}건`,
      `${previous.size - common.length} only before`,
      `以前のみ ${previous.size - common.length}件`,
    ),
    tr(
      `현재에만 ${rows.length - common.length}건`,
      `${rows.length - common.length} only now`,
      `今回のみ ${rows.length - common.length}件`,
    ),
    common.length
      ? tr(
          `${limit}% 모의 판정 변경 ${changed.length}건`,
          `${changed.length} results changed at ${limit}%`,
          `${limit}%の判定変更 ${changed.length}件`,
        )
      : tr("판정 비교 불가", "results cannot be compared", "判定の比較不可"),
    ids && "ID " + ids,
  ]
    .filter(Boolean)
    .join(" · ");
}
function compareSaved(limit) {
  const saved = new Map(savedVotes.map((v) => [v.DivisionId, v]));
  const changes = [];
  let matched = 0,
    majorityChanges = 0,
    thresholdChanges = 0;
  const switchMargin = ({ a, total }) => {
    const delta = reversal(a, cutoffs(total, limit)[1]);
    return `${direction(delta).replaceAll(" ", "")} ${ballots(Math.abs(delta))}`;
  };
  const movement = (from, to) =>
    from === to ? tr("유지", "unchanged", "変化なし") : turn(from, to);
  for (const [position, { id, a, n, date }] of rows.entries()) {
    const old = saved.get(id);
    if (!old) continue;
    matched++;
    if (old.AyeCount === a && old.NoCount === n) continue;
    const before = { a: old.AyeCount, total: old.AyeCount + old.NoCount };
    const after = { a, total: a + n };
    const wasMajority = old.AyeCount > old.NoCount,
      majority = wasMajority !== a > n,
      threshold = passes(before, limit) !== passes(after, limit);
    majorityChanges += majority;
    thresholdChanges += threshold;
    const entry = document.createElement("li");
    entry.textContent = tr(
      `ID ${id} · 찬성 ${old.AyeCount} → ${a} · 반대 ${old.NoCount} → ${n}`,
      `ID ${id} · ayes ${old.AyeCount} → ${a} · noes ${old.NoCount} → ${n}`,
      `ID ${id} · 賛成 ${old.AyeCount} → ${a} · 反対 ${old.NoCount} → ${n}`,
    );
    const detail = document.createElement("div");
    detail.textContent = `${majorityName()} ${movement(wasMajority, a > n)} · ${limit}% ${movement(passes(before, limit), passes(after, limit))}`;
    const tiedBefore = old.AyeCount === old.NoCount;
    const tiedAfter = a === n;
    if (tiedBefore || tiedAfter) {
      const tie = (tied) =>
        tied
          ? tr("동률", "tied", "同数")
          : tr("비동률", "not tied", "同数でない");
      detail.textContent += tr(
        ` · 찬반 ${tie(tiedBefore)} → ${tie(tiedAfter)}`,
        ` · ${tie(tiedBefore)} → ${tie(tiedAfter)}`,
        ` · 賛否 ${tie(tiedBefore)} → ${tie(tiedAfter)}`,
      );
    }
    const comparison = document.createElement("div");
    comparison.textContent = tr(
      `${limit}% 반전 최소 이동 · 저장본 ${switchMargin(before)} / 조회본 ${switchMargin(after)}`,
      `Votes to flip ${limit}%: saved ${switchMargin(before)} / latest ${switchMargin(after)}`,
      `${limit}%を覆す最小の票 · 保存版 ${switchMargin(before)} / 取得版 ${switchMargin(after)}`,
    );
    const shift = rate(after) - rate(before);
    const open = document.createElement("button");
    open.type = "button";
    open.textContent = tr(
      `${stamp(date)} · ID ${id} 보기`,
      `Open ${stamp(date)} · ID ${id}`,
      `${stamp(date)} · ID ${id}を開く`,
    );
    open.onclick = () => {
      jump(position);
      $("vote").scrollIntoView({ block: "start" });
    };
    const points = `${shift > 0 ? "+" : ""}${shift.toFixed(2)}`;
    entry.append(
      detail,
      comparison,
      tr(
        `찬성률 변화 ${points}%p `,
        `Ayes ${points} points `,
        `賛成率の変化 ${points}ポイント `,
      ),
      open,
    );
    changes.push({ entry, threshold, majority, magnitude: Math.abs(shift) });
  }
  changes.sort(
    (x, y) =>
      y.threshold - x.threshold ||
      y.majority - x.majority ||
      y.magnitude - x.magnitude,
  );
  $("changes").replaceChildren(...changes.map((c) => c.entry));
  $("reviewOrder").hidden = !changes.length;
  $("coverage").textContent = [
    tr(
      `저장본 대비 · 동일 ID ${matched}건`,
      `Against the saved copy: ${matched} shared IDs`,
      `保存版との照合 · 同じID ${matched}件`,
    ),
    tr(
      `비교 불가 ${rows.length - matched}건`,
      `${rows.length - matched} not in it`,
      `比較不可 ${rows.length - matched}件`,
    ),
    matched
      ? tr(
          `찬반 차이 ${changes.length}건`,
          `${changes.length} with other tallies`,
          `票数の違い ${changes.length}件`,
        )
      : tr("대조할 집계 없음", "nothing to compare", "照合できる集計なし"),
    tr(
      `저장본 중 미대조 ${savedVotes.length - matched}건`,
      `${savedVotes.length - matched} saved votes not checked`,
      `保存版の未照合 ${savedVotes.length - matched}件`,
    ),
    matched &&
      tr(
        `모의 판정 변경: 과반 ${majorityChanges}건 / ${limit}% ${thresholdChanges}건`,
        `changed results: majority ${majorityChanges} / ${limit}% ${thresholdChanges}`,
        `判定の変更: 過半数 ${majorityChanges}件 / ${limit}% ${thresholdChanges}件`,
      ),
  ]
    .filter(Boolean)
    .join(" · ");
  if ($("audit").hidden) $("audit").open = changes.length > 0;
  $("audit").hidden = false;
}
let compared = false;
function showData(limit) {
  $("source").textContent = typeof source === "function" ? source() : source;
  $("status").textContent = report();
  const start = stamp(rows[0].date),
    end = stamp(rows.at(-1).date);
  const period =
    start === end ? start : start + tr(" ~ ", " to ", " 〜 ") + end;
  const sparse = compared && rows.length < requestedCount;
  $("scope").textContent =
    tr("표결 시각(영국) ", "UK time ", "英国時間 ") +
    period +
    " · " +
    (sparse
      ? tr(
          `요청 상한 ${requestedCount}건 중 ${rows.length}건 수신 · 수신분만 분석`,
          `received ${rows.length} of up to ${requestedCount}, only these are used`,
          `上限${requestedCount}件のうち${rows.length}件を受信 · 受信分だけを使用`,
        )
      : tr(
          `${rows.length}건 분석`,
          rows.length === 1 ? "1 vote" : `${rows.length} votes`,
          `${rows.length}件`,
        ));
  showRecovery(limit);
  if (compared) compareSaved(limit);
  else $("audit").hidden = true;
}

// ---- Page ------------------------------------------------------------------
function label() {
  const set = (id, ...words) => {
    $(id).textContent = $(id).dataset.label = tr(...words);
  };
  set(
    "question",
    "통과 기준이 몇\u00a0%\u2060였다면 뒤집혔을까?",
    "What pass mark would have flipped this vote?",
    "可決の基準が何%なら覆った？",
  );
  set(
    "dek",
    "영국 하원의 실제 표결 결과로 계산합니다.",
    "With recorded votes of the UK House of Commons.",
    "英国下院の実際の採決結果で計算します。",
  );
  set(
    "legend",
    "숫자는 결과를 뒤집는 데 필요한 표입니다.",
    "Numbers: votes that must change sides to flip it.",
    "数字は結果を覆すのに必要な票です。",
  );
  set(
    "pin",
    "이 표결 링크 복사",
    "Copy link to this vote",
    "この採決のリンクをコピー",
  );
  set("undoMove", "원래대로", "Reset", "元に戻す");
  set(
    "moreTitle",
    "여러 표결 비교하기",
    "Compare the votes",
    "採決どうしを比べる",
  );
  set("pairTitle", "두 기준 비교", "Compare two rules", "2つの基準を比べる");
  set("baseLabel", "비교 기준", "First rule", "比べる基準");
  set("limitLabel", "선택 기준", "Pass mark", "選んだ基準");
  set(
    "thresholdLabel",
    "비교 기준과 판정이 다른 안건 수",
    "Votes whose result differs from the first rule",
    "比べる基準と判定が違う採決の数",
  );
  set(
    "marginTitle",
    "적은 표로 뒤집히는 순서",
    "Fewest votes to flip",
    "少ない票で覆る順",
  );
  set(
    "dailyTitle",
    "표결일별 일치 비율",
    "Matches by day",
    "採決日ごとの該当割合",
  );
  set("orderTitle", "시간순 기록", "In order of time", "時系列の記録");
  set("workTitle", "계산 내역", "The working", "計算の内訳");
  set("halfName", "단순 과반", "Simple majority", "単純過半数");
  set("halfHead", "과반", "Majority", "過半数");
  set(
    "assume",
    "가결에 필요한 찬성",
    "Ayes needed to pass",
    "可決に必要な賛成",
  );
  set("switchName", "반대에서 옮길 표", "Moved from no", "反対から移る票");
  set("addName", "새로 더할 표", "Added as new", "新しく加える票");
  set("dataTitle", "자료", "Data", "データ");
  set("fetch", "최신 집계 조회", "Get latest tallies", "最新の集計を取得");
  set("saved", "저장본으로", "Use saved copy", "保存版に戻す");
  set(
    "reviewOrder",
    "검토 순서 · 선택 기준 판정 변경 → 과반 판정 변경 → 찬성률 변화 폭",
    "Order: changed at the pass mark, then majority, then size of change",
    "並び順 · 選んだ基準の判定変更 → 過半数の判定変更 → 賛成率の変化幅",
  );
  set(
    "notes",
    "과반이 아닌 기준은 모의 계산이며 공식 결과를 대신하지 않습니다. 찬성률은 찬성 ÷ (찬성 + 반대)이고 기권과 불참은 집계에 없습니다. 동률은 과반이 아닌 것으로 보며 의장의 결정은 다루지 않습니다. 새로 더할 표는 합계도 늘리며 650표를 넘으면 한도 초과로 표시합니다. 최신 집계를 조회할 때만 외부에 연결합니다.",
    "Marks other than a majority are simulated and do not replace the official result. The share is ayes ÷ (ayes + noes); abstentions and absences are not in the data. A tie is not a majority, and the Speaker’s casting vote is left out. New ayes also raise the total, and totals above 650 are marked. The page connects to the outside only when you get the latest tallies.",
    "過半数以外の基準は模擬計算で、公式の結果に代わるものではありません。賛成率は賛成 ÷ (賛成 + 反対)で、棄権と欠席は集計に含まれません。同数は過半数とせず、議長の決定は扱いません。新しく加える票は合計も増やし、650票を超えると上限超過と表示します。外部に接続するのは最新の集計を取得するときだけです。",
  );
  for (const [id, ...words] of [
    ["prev", "이전 표결", "Previous vote", "前の採決"],
    ["next", "다음 표결", "Next vote", "次の採決"],
    ["marks", "통과 기준", "Pass mark", "可決の基準"],
    ["budget", "최대 이동 표 수", "Most votes moved", "移す票の上限"],
    [
      "outcomes",
      "판정 반전 방향",
      "Direction of the change",
      "判定が変わる向き",
    ],
    [
      "margins",
      "적은 표로 뒤집히는 안건",
      "Votes by fewest to flip",
      "覆りやすい採決",
    ],
    ["differences", "판정이 다른 안건", "Votes that differ", "判定が違う採決"],
    [
      "transitions",
      "시간순 판정 전환",
      "Changes of result in order",
      "時系列の判定変更",
    ],
    ["history", "시간순 찬성률", "Share of ayes in order", "時系列の賛成率"],
  ])
    $(id).setAttribute("aria-label", tr(...words));
  const relabel = (menu, options) => {
    const { value } = menu;
    menu.replaceChildren(...options);
    menu.value = value;
  };
  relabel(base, [
    new Option(tr("단순 과반", "Simple majority", "単純過半数"), ""),
    ...marks.slice(1).map((x) => new Option(orMore(x), x)),
  ]);
  relabel($("budget"), [
    new Option(
      tr("표 수 제한 없음", "Any number of votes", "票数の制限なし"),
      "",
    ),
    ...[1, 5, 10, 25].map(
      (x) =>
        new Option(tr(`${x}표 이내`, `Up to ${ballots(x)}`, `${x}票以内`), x),
    ),
  ]);
  const names = [
    tr("전체", "All", "すべて"),
    verdict(true) + "→" + verdict(false),
    verdict(false) + "→" + verdict(true),
  ];
  outcomeButtons.forEach(
    (button, i) => (button.firstElementChild.textContent = names[i]),
  );
}
function playLabel() {
  $("play").textContent = timer
    ? tr("Ⅱ 일시정지", "Ⅱ Pause", "Ⅱ 一時停止")
    : tr("▶ 차례로 재생", "▶ Play in order", "▶ 順に再生");
}
function draw() {
  const row = rows[index],
    limit = limitNow();
  $("counter").textContent = index + 1 + " / " + rows.length;
  $("clock").textContent = stamp(row.date) + " · ID " + row.id;
  $("title").textContent = row.title;
  $("prev").disabled = index === 0;
  $("next").disabled = index === rows.length - 1;
  showTrial(row, limit);
  showList();
  showDifferences(limit);
  showMargins(limit);
  showTransitions(limit);
  $("transition").textContent = transitionLabel(rows[index - 1], row, limit);
  showHistory(limit);

  const [half, selected] = cutoffs(row.total, limit);
  $("majority").textContent =
    row.a === row.n
      ? tr("동률 · 과반 미달", "Tie, not a majority", "同数 · 過半数に不足")
      : verdict(row.a > row.n);
  $("decision").textContent = verdict(passes(row, limit));
  $("limitName").textContent = $("threshold").textContent = orMore(limit);
  showReversal("flipHalf", row, half);
  showReversal("flipLimit", row, selected);
  const [[switchHalf, addHalf], [switchLimit, addLimit]] = requiredVotes(
    row,
    limit,
  );
  const added = (count) =>
    ballots(count) +
    (row.total + count > 650
      ? tr(" (한도 초과)", " (over 650)", "(上限超過)")
      : "");
  $("switches").textContent = ballots(switchHalf);
  $("switchLimit").textContent = ballots(switchLimit);
  $("addHalf").textContent = added(addHalf);
  $("addLimit").textContent = added(addLimit);
  showData(limit);
  if (index === rows.length - 1) stop();
  playLabel();
}
function stop() {
  clearInterval(timer);
  timer = null;
  playLabel();
}
function jump(i) {
  stop();
  index = i;
  draw();
}
function load(data, from, first) {
  const fresh = normalize(data);
  recovery = null;
  stop();
  rows = fresh;
  source = from;
  compared = false;
  index = Math.max(
    0,
    rows.findIndex((r) => r.id === first),
  );
  trialRow = undefined;
  $("bookmark").hidden = data !== savedVotes;
  $("play").disabled = rows.length < 2;
  $("history").replaceChildren(
    ...rows.map((r, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.title = r.date.slice(0, 10) + " · " + r.title;
      button.setAttribute("aria-label", button.title);
      button.append(document.createElement("span"));
      button.firstElementChild.style.height = rate(r) + "%";
      button.onclick = () => jump(i);
      return button;
    }),
  );
  $("rejected").open = false;
  listVotes();
  draw();
}
function reset() {
  load(
    savedVotes,
    () =>
      tr(
        `실측 저장본 · ${stamp(savedAt)} UTC`,
        `Saved copy of the record · ${stamp(savedAt)} UTC`,
        `実測の保存版 · ${stamp(savedAt)} UTC`,
      ),
    opening,
  );
}
$("saved").onclick = () => {
  report = () => "";
  reset();
};
$("prev").onclick = () => jump(index - 1);
$("next").onclick = () => jump(index + 1);
$("transitions").onchange =
  $("margins").onchange =
  $("differences").onchange =
    ({ target }) => {
      const found = rows.findIndex((r) => r.id === Number(target.value));
      if (found >= 0) jump(found);
      else draw();
    };
$("budget").onchange = base.onchange = () => jump(index);
$("limit").onchange = () => {
  mark = $("limit").value;
  jump(index);
};
$("play").onclick = () => {
  if (timer) return stop();
  if (rows.length < 2) return;
  if (index === rows.length - 1) jump(0);
  timer = setInterval(() => {
    index++;
    draw();
  }, 2600);
  playLabel();
};
function motion() {
  stop();
  $("play").hidden = reduced.matches;
}
reduced.addEventListener("change", motion);
$("fetch").onclick = async () => {
  stop();
  const say = (words) => {
    report = words;
    $("status").textContent = words();
  };
  $("saved").disabled = $("fetch").disabled = true;
  say(() =>
    tr(
      "공식 API 조회 중 · 기존 기록 표시",
      "Asking the official API. The current records stay on screen.",
      "公式APIに問い合わせ中 · これまでの記録を表示",
    ),
  );
  try {
    const response = await fetch(api, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const code = "HTTP " + response.status;
      throw new DivisionError(code, code, code);
    }
    const received = new Date().toISOString().slice(0, 19).replace("T", " ");
    load(await response.json(), () =>
      tr(
        `공식 API 실측 · 조회 ${received} UTC`,
        `Official API · received ${received} UTC`,
        `公式APIの実測 · 取得 ${received} UTC`,
      ),
    );
    compared = true;
    if (failures) recovery = { previous: lastSuccess, attempts: failures };
    lastSuccess = new Map(rows.map((row) => [row.id, row]));
    failures = 0;
    report = () =>
      tr(
        "조회 완료 · 자동 갱신 없음",
        "Received. The page does not update by itself.",
        "取得しました · 自動更新はありません",
      );
    draw();
  } catch (error) {
    failures++;
    recovery = null;
    $("recovery").hidden = true;
    const reason =
      error instanceof DivisionError
        ? error.words
        : error.name === "TimeoutError"
          ? ["시간 초과 (10초)", "no answer in 10 seconds", "時間切れ(10秒)"]
          : error instanceof SyntaxError
            ? ["JSON 형식 오류", "the response is not JSON", "JSON形式の誤り"]
            : [
                "네트워크 또는 브라우저 오류",
                "network or browser error",
                "ネットワークまたはブラウザのエラー",
              ];
    say(() =>
      tr(
        `조회 실패 · ${reason[0]} · 이전 기록 유지`,
        `Request failed: ${reason[1]}. The previous records stay.`,
        `取得に失敗 · ${reason[2]} · 前の記録を維持`,
      ),
    );
  } finally {
    $("saved").disabled = $("fetch").disabled = false;
  }
};

// ---- Links -----------------------------------------------------------------
const linkKeys = [
  "division",
  "limit",
  "budget",
  "outcome",
  "base",
  "move",
  "rule",
];
function restoreBookmark() {
  const params = site.params();
  const say = (text, spoken) => {
    $("pinStatus").textContent = text;
    $("pinStatus").classList.toggle("spoken", spoken);
  };
  say("", true);
  if (!linkKeys.some((k) => params.has(k))) return;
  const target = rows.findIndex((r) => String(r.id) === params.get("division"));
  const limit = params.get("limit");
  const baseline = params.get("base") ?? "";
  const budget = params.get("budget") ?? "";
  const move = params.get("move") ?? "0";
  const way = params.get("outcome") ?? "0";
  const offers = (menu, value) =>
    [...menu.options].some((o) => o.value === value);
  if (
    target < 0 ||
    !/^(0|-?[1-9]\d{0,2})$/.test(move) ||
    Number(move) < -rows[target].a ||
    Number(move) > rows[target].n ||
    !outcomeButtons.some((b) => b.value === way) ||
    !offers(base, baseline) ||
    !offers($("budget"), budget) ||
    !offers($("limit"), limit) ||
    !["majority", null].includes(params.get("rule")) ||
    linkKeys.some((k) => params.getAll(k).length > 1)
  ) {
    say(
      tr(
        "저장본에 없는 안건이거나 잘못된 기준이라 첫 표결을 열었습니다.",
        "This link names a vote or pass mark that is not in the saved copy. Showing the first example.",
        "保存版にない採決か誤った基準のリンクなので、最初の例を表示しています。",
      ),
      false,
    );
    return;
  }
  base.value = baseline;
  $("limit").value = limit;
  $("budget").value = budget;
  outcome = Number(way);
  mark = params.has("rule") ? "" : limit;
  if (baseline || budget || outcome) $("more").open = true;
  jump(target);
  slider.value = move;
  draw();
  say(
    [
      tr("주소에 고정", "Kept in the address", "アドレスに固定") +
        ": ID " +
        rows[target].id,
      slider.getAttribute("aria-valuetext"),
      limit + "%",
      budget && $("budget").selectedOptions[0].textContent,
      outcome &&
        outcomeButtons.find((b) => b.value === way).firstElementChild
          .textContent,
    ]
      .filter(Boolean)
      .join(" · "),
    true,
  );
}
$("pin").onclick = () => {
  stop();
  const params = { division: rows[index].id, limit: $("limit").value };
  if ($("budget").value) params.budget = $("budget").value;
  if (base.value) params.base = base.value;
  if (outcome) params.outcome = outcome;
  if (slider.valueAsNumber) params.move = slider.value;
  if (!mark) params.rule = "majority";
  window.history.replaceState(null, "", site.link(params));
  restoreBookmark();
  site.copy($("pin"), params);
};
site.onchange = () => {
  label();
  draw();
};
window.onhashchange = () => {
  site.read();
  label();
  mark = $("limit").value = "75";
  $("budget").value = base.value = "";
  outcome = 0;
  reset();
  restoreBookmark();
};
label();
reset();
restoreBookmark();
motion();
