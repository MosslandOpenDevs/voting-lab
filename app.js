const examples = {
  three: "4ACB.3BCA.2CBA",
  five: "18ADECB.12BEDCA.10CBEDA.9DCEBA.4EBDCA.2ECDBA",
  loop: "4ACB.3BAC.2CBA",
  blank: "4ACB.3BCA.2C",
  tie: "1ABC.1BCA.1CBA",
  majority: "5ABC.3BCA.1CBA",
  same: "4ABC.3BAC.2CAB",
};
const maxVotes = 99;
let candidates, ballots, results, opening;
let rule = "plurality",
  round = 0,
  timer;

const wording = () => ({
  plurality: [
    tr("최다 득표", "Most votes", "最多得票"),
    tr(
      "1순위 표만 셉니다.",
      "Only first choices count.",
      "第1希望だけを数えます。",
    ),
  ],
  runoff: [
    tr("결선 투표", "Runoff", "決選投票"),
    tr(
      "상위 두 명만 남기고 다시 셉니다.",
      "The top two go to a second count.",
      "上位2人を残して数え直します。",
    ),
  ],
  irv: [
    tr("꼴찌 탈락", "Instant runoff", "最下位\u200b除外"),
    tr(
      "득표수가 가장 적은 후보부터 한 명씩 탈락시킵니다.",
      "Each round drops the last one.",
      "最下位を1人ずつ外して数えます。",
    ),
  ],
  borda: [
    tr("순위 점수", "Rank points", "順位点"),
    tr(
      "순위가 높을수록 더 많은 점수를 줍니다.",
      "Every place earns points.",
      "順位が高いほど点が増えます。",
    ),
  ],
  pairwise: [
    tr("맞대결", "One on one", "一対一"),
    tr(
      "모든 상대를 일대일로 이겨야 합니다.",
      "The winner must beat every rival.",
      "全員に一対一で勝つのが条件です。",
    ),
  ],
});
const votes = (n) => tr(`${n}표`, n === 1 ? "1 vote" : `${n} votes`, `${n}票`);
// A word joiner on each side keeps a score such as 5–4 on one line.
const versus = (a, b) => `${a}\u2060–\u2060${b}`;
const join = (names) =>
  site.lang === "en"
    ? new Intl.ListFormat("en").format(names)
    : [...names].join(tr("·", "", "・"));
const sum = (list) => list.reduce((a, b) => a + b, 0);
const total = () => sum(ballots.map((b) => b.count));
const winners = (list = methods.map((m) => results[m].winner)) => [
  ...new Set(list.filter(Boolean)),
];
const token = (name, tag = "b") =>
  `<${tag} class="token" style="--tint:var(--${name.toLowerCase()})">${name}</${tag}>`;

// ---- State -----------------------------------------------------------------
function evaluate() {
  const election = { candidates, ballots };
  results = Object.fromEntries(
    methods.map((m) => [
      m,
      {
        ...countElection(election, m),
        possible: m === "pairwise" ? [] : possibleWinners(election, m),
      },
    ]),
  );
}
const state = () => ({
  votes: formatBallots(ballots.filter((b) => b.count)),
  // Letters nobody ranked still stand, so the link has to name them.
  ...(ballots.some((b) => b.count && b.ranking.includes(candidates.at(-1)))
    ? {}
    : { candidates: candidates.length }),
  rule,
});
function load(text, size) {
  const highest = [...text].reduce((a, b) => (b > a ? b : a), "C");
  const names = "ABCDE".slice(0, Number(size) || "ABCDE".indexOf(highest) + 1);
  if (names.length < 3) throw Error("invalid election");
  ballots = parseBallots(text, names);
  pinnedCandidate = "";
  candidates = names;
  evaluate();
  // Winners that later edits are compared with.
  opening = Object.fromEntries(methods.map((m) => [m, results[m].winner]));
}
function open() {
  const params = site.params();
  if (methods.includes(params.get("rule"))) rule = params.get("rule");
  let broken = false;
  try {
    load(params.get("votes") ?? examples.three, params.get("candidates"));
  } catch {
    broken = true;
    load(examples.three);
  }
  round = results[rule].rounds.length - 1;
  translate();
  if (broken)
    $("notice").textContent = tr(
      "투표지를 불러올 수 없어 기본 예시를 열었습니다.",
      "The ballots in this link could not be read. Showing the first example.",
      "リンクの票を読み取れないため、最初の例を表示しています。",
    );
}
// Any edit shows the final count at once. Tracing starts from a rule button.
function changed() {
  clearTimeout(timer);
  evaluate();
  round = results[rule].rounds.length - 1;
  $("notice").textContent = "";
  // The texts above the ballots change length. Without scroll anchoring, as in
  // Safari, the next tap would land on another ranking.
  const top = () => $("editor").getBoundingClientRect().top;
  const before = top();
  render();
  scrollBy({ top: top() - before, behavior: "instant" });
  site.remember(state());
}
function choose(next) {
  clearTimeout(timer);
  rule = next;
  const { length } = results[rule].rounds;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const steps = rule === "runoff" || rule === "irv";
  round = steps && !still ? 0 : length - 1;
  render();
  site.remember(state());
  // Bring the count into view on small screens. The rules stay in place.
  $("counting").scrollIntoView({
    block: "nearest",
    behavior: still ? "auto" : "smooth",
  });
  (function advance() {
    if (round < length - 1)
      timer = setTimeout(() => {
        show(round + 1);
        advance();
      }, 1300);
  })();
}

// ---- Winners ---------------------------------------------------------------
// The line under each winner, and whether it calls for a second look.
function score(method) {
  const { winner, rounds, possible, cycle } = results[method];
  if (method === "pairwise" && !winner)
    return [
      cycle ? tr("순환", "cycle", "循環") : tr("무승부", "draw", "引き分け"),
      true,
    ];
  if (possible.length > 1) return [tr("동률", "tie", "同数"), true];
  if (opening[method] && opening[method] !== winner)
    return [`${opening[method]} → ${winner}`, true];
  const { totals } = rounds.at(-1);
  const top = totals[winner];
  if (method === "plurality") return [votes(top)];
  if (method === "borda") return [tr(`${top}점`, `${top} pts`, `${top}点`)];
  if (method === "pairwise") {
    const n = candidates.length - 1;
    return [tr(`${n}승`, `${n} wins`, `${n}勝`)];
  }
  const rival = Object.keys(totals).find((c) => c !== winner);
  return [versus(top, totals[rival])];
}
function renderRules() {
  const names = wording();
  // The buttons stay in place, so whoever is pressing them keeps the focus.
  if (!$("rules").children.length)
    $("rules").innerHTML = methods
      .map((m) => `<button type="button" data-rule="${m}"></button>`)
      .join("");
  for (const button of $("rules").children) {
    const method = button.dataset.rule;
    const { winner } = results[method];
    const [text, mark] = score(method);
    button.ariaPressed = String(method === rule);
    button.innerHTML = `<span class="name">${names[method][0]}</span
      >${winner ? token(winner) : '<b class="token none">–</b>'}<span
      class="score${mark ? " mark" : ""}">${text}</span>`;
  }
  const n = total(),
    who = winners(),
    stuck = !results.pairwise.winner;
  $("headline").textContent =
    who.length > 1
      ? tr(
          `같은 ${n}표, 당선자는 ${who.length}명`,
          `Same ${n} ballots, ${who.length} winners`,
          `同じ${n}票で当選者は${who.length}人`,
        )
      : stuck
        ? tr(
            `${n}표, 다섯 방식 중 네 가지에서 ${who[0]} 당선`,
            `${n} ballots, ${who[0]} wins 4 of 5`,
            `${n}票、5規則中4つは${who[0]}`,
          )
        : tr(
            `${n}표, 어떤 규칙이든 ${who[0]}`,
            `${n} ballots, always ${who[0]}`,
            `${n}票、どの規則でも${who[0]}`,
          );
  $("total").textContent = votes(n);
}

// Both columns use final counts from the same election, independent of playback.
const comparisonRules = [$("ruleLeft"), $("ruleRight")];
function compareRules() {
  const names = wording();
  $("compareTitle").textContent = tr("두 규칙 비교", "Compare two rules", "2つの規則を比較");
  comparisonRules.forEach((select, i) => {
    select.setAttribute("aria-label", i
      ? tr("오른쪽 규칙", "Right rule", "右の規則")
      : tr("왼쪽 규칙", "Left rule", "左の規則"));
    if (!select.options.length) {
      for (const m of methods) select.add(new Option(names[m][0], m));
      select.value = methods[i];
    }
    for (const option of select.options) option.textContent = names[option.value][0];
  });
  drawComparison();
}
for (const select of comparisonRules) select.onchange = drawComparison;

let batchElection, batchIndex;
function stepBatch(index) {
  const size = ballots.filter(b => b.count).length;
  if (index < 0 || index >= size || index === batchIndex) return;
  const oldWidths = [...$("comparison").querySelectorAll("td")].map(
    cell => cell.querySelector("i")?.style.width ?? "0%",
  );
  batchIndex = index;
  drawComparison();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("comparison").querySelectorAll("td").forEach((cell,i) => {
      const bar = cell.querySelector("i");
      if (bar) bar.animate([{width:oldWidths[i]}, {width:bar.style.width}],
        {duration:320, easing:"ease-out"});
    });
    $("batchCount").animate([
      { transform: "perspective(300px) rotateX(-22deg) translateY(-5px)" },
      { transform: "none" },
    ], { duration: 260, easing: "ease-out" });
  }
}
$("batchFirst").onclick = () => stepBatch(0);
$("batchBack").onclick = () => stepBatch(batchIndex - 1);
$("batchNext").onclick = () => stepBatch(batchIndex + 1);
$("batchLast").onclick = () => stepBatch(ballots.filter(b => b.count).length - 1);

// Recount each ranking against the two actual sets of continuing candidates.
// A transfer can involve ballots from any group in this prefix.
function batchRoutes(method, result, subset) {
  if (method !== "runoff" && method !== "irv") return "";
  const { rounds } = result;
  const cards = [];
  for (let i = 1; i < rounds.length; i++) {
    const before = rounds[i - 1], after = rounds[i];
    const routes = new Map();
    subset.forEach(({ ranking, count }, group) => {
      const from = [...ranking].find(c => c in before.totals);
      if (!from || from in after.totals) return;
      const to = [...ranking].find(c => c in after.totals);
      const key = from + (to || "-");
      if (!routes.has(key)) routes.set(key, { from, to, count: 0, rows: [] });
      const route = routes.get(key);
      route.count += count;
      const order = [...ranking].map(c =>
        c === to ? "<b>" + c + "</b>" : c in after.totals ? c : "<s>" + c + "</s>"
      ).join(" › ");
      route.rows.push(`<div>#${group + 1} · ${order} × ${count}</div>`);
    });
    for (const { from, to, count, rows } of routes.values()) {
      const exhausted = tr("소진","Exhausted","移譲先なし");
      const tied = Object.keys(after.totals).some(c => before.totals[c] === before.totals[from]);
      const previous = Object.entries(before.totals).map(([c,n]) => c+" "+n).join(" · ");
      const reason = tied
        ? tr("동률이라 우선순위에 따라 탈락","Out by tie-break","同票時の優先順で脱落")
        : method === "runoff"
          ? tr("상위 두 명에 들지 못함","Outside top two","上位2人に入らず")
          : tr("최저 득표","Fewest votes","最少得票");
      const next = to
        ? tr("남은 후보 중 가장 높은 순위","Highest remaining choice","残った候補の最上位")
        : tr("남은 후보를 적지 않음","No remaining choice ranked","残った候補の記入なし");
      const name = to || exhausted;
      const start = to ? before.totals[to] : before.exhausted;
      const end = to ? after.totals[to] : after.exhausted;
      const incoming = end - start;
      const strip = (n,color) => n ? `<i style="flex:${n};background:var(--${color})"></i>` : "";
      const sources = [...routes.values()].filter(r => r.to === to);
      const additions = sources.map(r => r.from + " +" + r.count).join(" · ");
      cards.push(`<details class="batchRoute" data-method="${method}">
        <summary>${wording()[method][0]} · ${i}→${i+1}　${from} → ${name} · ${votes(count)}</summary>
        <div class="routeBody">
          <div class="priorCount">${tr("직전 집계","Before","直前の集計")} · ${previous}</div>
          <div>${from} · ${reason} → ${name} · ${next}</div>
          <div class="routeRanks">${rows.join("")}</div>
          <strong>${name}　${start} + ${incoming} = ${votes(end)}</strong>
          <div class="routeStrip" aria-hidden="true">${strip(start,to ? to.toLowerCase() : "edge")}${sources.map(r => strip(r.count,r.from.toLowerCase())).join("")}</div>
          <div>${tr("유입","From","移動元")} · ${additions}</div>
        </div>
      </details>`);
    }
  }
  return cards.join("");
}

function drawComparison() {
  const groups = ballots.filter(b => b.count);
  if (batchElection !== results) {
    batchElection = results;
    batchIndex = groups.length - 1;
  }
  const last = batchIndex === groups.length - 1;
  const subset = groups.slice(0, batchIndex + 1);
  const election = { candidates, ballots: subset };
  const n = sum(subset.map(b => b.count));
  const current = groups[batchIndex];
  const batch = tr("입력한 순서대로 집계", "Cumulative · input order", "入力順に累計");
  $("batchLabel").textContent = batch + " · " + (batchIndex + 1) + " / " + groups.length;
  $("batchCount").textContent = [...current.ranking].join(" › ") + " × " + current.count;
  $("batchFirst").textContent = tr("처음","First","最初");
  $("batchLast").textContent = tr("전체","All","全票");
  $("batchTrack").innerHTML = groups.map((b,i) =>
    `<i style="flex:${b.count};background:var(--${i <= batchIndex ? b.ranking[0].toLowerCase() : "line"})"></i>`
  ).join("");
  for (const [id,label,disabled] of [
    ["batchFirst",tr("첫 묶음","First group","最初の組"),batchIndex === 0],
    ["batchBack",tr("이전 묶음","Previous group","前の組"),batchIndex === 0],
    ["batchNext",tr("다음 묶음","Next group","次の組"),last],
    ["batchLast",tr("전체 집계","All ballots","全票集計"),last],
  ]) {
    $(id).title = label;
    $(id).setAttribute("aria-label",label);
    $(id).setAttribute("aria-disabled",String(disabled));
  }
  const pair = comparisonRules.map(s => s.value);
  const data = last ? results : Object.fromEntries([...new Set(pair)].map(m => [m,{
    ...countElection(election,m),
    possible: m === "pairwise" ? [] : possibleWinners(election,m),
  }]));
  const [a,b] = pair.map(m => data[m].winner);
  const winner = last ? tr("당선","Winner","当選") : tr("잠정","Interim","暫定");
  const heading = m => {
    const result = data[m];
    if (!result.winner) return result.cycle ? tr("순환","Cycle","循環") : tr("무승부","Draw","引き分け");
    const previous = batchIndex && countElection({candidates,ballots:subset.slice(0,-1)},m).winner;
    const change = previous && previous !== result.winner;
    return (change ? `<small>${tr("직전","Prev","前回")} ${previous} → </small>` : "") + winner + " " + result.winner + (result.possible.length > 1 ? " · " + tr("동률","tie-break","同数") : "");
  };
  function cell(m,c) {
    const value = finalValue(m,c,data);
    if (value == null) return "<td>"+tr("탈락","Out","脱落")+"</td>";
    const unit = m === "borda" ? tr(value+"점", value+" pts", value+"点")
      : m === "pairwise" ? tr(value+"승", value+(value===1?" win":" wins"), value+"勝")
      : votes(value);
    const max = m === "pairwise" ? candidates.length-1 : total()*(m==="borda"?candidates.length-1:1);
    const won = data[m].winner === c;
    return `<td class="${won?"elected":""}" style="--hue:var(--${c.toLowerCase()})">${won?"✓ ":""}${unit}<i aria-hidden="true" style="width:${100*value/max}%"></i></td>`;
  }
  const status = !a || !b ? tr("당선자가 없는 방식이 있습니다","Missing winner","勝者なしを含む")
    : a === b ? tr("같은 후보","Same candidate","同じ候補") : tr("서로 다른 후보","Different candidates","異なる候補");
  const names = wording();
  let html = `<table><caption><span class="spoken">${$("batchLabel").textContent} · ${$("batchCount").textContent} </span>${n}/${votes(total())} · ${status}</caption>
    <thead><tr><th>${tr("후보","Name","候補")}</th>${pair.map(m =>
      `<th scope="col"><span class="spoken">${names[m][0]} </span>${heading(m)}</th>`).join("")}</tr></thead>
    <tbody>${[...candidates].map(c => `<tr><th scope="row">${token(c)}</th>${pair.map(m=>cell(m,c)).join("")}</tr>`).join("")}</tbody></table>`;
  const omitted = pair.map(m => data[m].rounds.at(-1).exhausted || 0);
  if (pair.some((m,i)=>m !== "pairwise" && omitted[i])) {
    html += tr("소진","Exhausted","移譲先なし")+" · "+pair.map((m,i)=>["borda","pairwise"].includes(m)?"–":votes(omitted[i])).join(" / ");
  }
  for (const m of new Set(pair)) html += batchRoutes(m, data[m], subset);
  if (a && b && a !== b) {
    const { totals: counts, exhausted: blank } = tallyStanding(subset,a+b);
    const segment = (k,color) => `<span style="width:${100*k/n}%;background:var(--${color})"></span>`;
    html += `<div class="choiceSplit" aria-hidden="true">${segment(counts[a],a.toLowerCase())}${segment(blank,"edge")}${segment(counts[b],b.toLowerCase())}</div>
      <div id="preferenceSplit">${tr("두 후보 중 더 선호한 쪽","Ranked higher of the two","2人のうち上位にした候補")} · ${a} ${votes(counts[a])} / ${b} ${votes(counts[b])}${blank ? " · "+tr("둘 다 적지 않음","Neither ranked","両方未記入")+" "+votes(blank) : ""}</div>`;
  }
  $("comparison").innerHTML = html;
  for (const card of $("comparison").querySelectorAll(".batchRoute")) {
    card.ontoggle = () => {
      if (!card.open || !card.isConnected) return;
      const top = getComputedStyle($("rules")).position === "sticky"
        ? $("rules").getBoundingClientRect().height + 8 : 8;
      const table = $("comparison").querySelector("table").getBoundingClientRect();
      const box = card.getBoundingClientRect();
      const bottom = innerHeight - 12;
      const start = box.bottom - table.top <= bottom - top ? table.top : box.top;
      const shift = Math.min(start - top, Math.max(0, box.bottom - bottom));
      if (shift) scrollBy({ top: shift, behavior: "instant" });
    };
  }
}

function finalValue(m,c,data = results) {
  if (m === "pairwise") return data[m].rounds.filter(({totals}) => {
    const rival = Object.keys(totals).find(x => x !== c);
    return c in totals && totals[c] > totals[rival];
  }).length;
  return data[m].rounds.at(-1).totals[c];
}

// ---- Counting --------------------------------------------------------------
// Where each ballot sits in every round. A ballot keeps its seat until its
// candidate drops out, then takes the next free seat of its next choice.
function trace(rounds) {
  const seats = {};
  const dots = ballots.flatMap(({ ranking, count: n }) =>
    Array.from({ length: n }, () => ({ ranking, path: [] })),
  );
  for (const { totals } of rounds)
    for (const { ranking, path } of dots) {
      const row = [...ranking].find((c) => c in totals) ?? "blank";
      if (path.at(-1)?.row !== row) seats[row] = (seats[row] ?? -1) + 1;
      path.push(
        path.at(-1)?.row === row ? path.at(-1) : { row, seat: seats[row] },
      );
    }
  return dots;
}
let dots = [],
  place;
const canRunOut = () =>
  ballots.some((b) => b.count && b.ranking.length < candidates.length - 1);
function renderCount() {
  reserve();
  const { rounds, places } = results[rule];
  const plot = $("plot");
  const moving = rule !== "borda" && rule !== "pairwise";
  $("method").textContent = wording()[rule][1];
  plot.className = "of" + candidates.length;
  plot.style.setProperty("--rows", candidates.length + canRunOut());
  $("legend").hidden = rule === "pairwise";
  const max = candidates.length - 1;
  $("unit").textContent =
    rule === "borda"
      ? [...candidates.slice(0, -1)]
          .map((_, i) =>
            tr(
              `${i + 1}순위 ${max - i}점`,
              `${["1st", "2nd", "3rd", "4th"][i]} ${max - i}`,
              `${i + 1}位 ${max - i}点`,
            ),
          )
          .join(" · ")
      : tr("점 1개 = 1표", "1 dot = 1 vote", "点1つ = 1票");
  $("rounds").innerHTML =
    rounds.length > 1 && moving
      ? rounds
          .map(
            (_, i) =>
              `<button type="button" data-round="${i}">${tr(`${i + 1}차`, ["1st", "2nd", "3rd", "4th"][i], `${i + 1}回`)}</button>`,
          )
          .join("")
      : "";
  if (rule === "pairwise") renderDuels(plot, rounds);
  else if (rule === "borda") renderPoints(plot, rounds[0].totals, places);
  else renderDots(plot, rounds);
  renderFlows(moving ? rounds : []);
  show(round);
}
function renderDots(plot, rounds) {
  const rows = [...candidates, ...(canRunOut() ? ["blank"] : [])];
  plot.innerHTML = rows
    .map(
      (row) =>
        `<div class="row" data-row="${row}">${
          row === "blank"
            ? `<span class="muted">${tr("빈칸", "Blank", "空欄")}</span>`
            : token(row)
        }<span class="gone"></span><strong></strong></div>`,
    )
    .join("");
  dots = trace(rounds);
  const height = plot.firstChild.offsetHeight;
  const width = plot.clientWidth - 96;
  const most = Math.max(
    ...rounds.flatMap((r) => [...Object.values(r.totals), r.exhausted]),
  );
  const lines =
    most <= 9
      ? 1
      : Math.max(1, Math.round(Math.sqrt((most * (height - 10)) / width)));
  const columns = Math.ceil(most / lines);
  const step = Math.min(44, width / columns, (height - 10) / lines);
  const size = step * 0.8;
  place = ({ row, seat }) => [
    48 + step * Math.floor(seat / lines),
    height * (rows.indexOf(row) + 0.5) -
      size / 2 +
      step * ((seat % lines) - (lines - 1) / 2),
  ];
  for (const dot of dots) {
    dot.element = document.createElement("i");
    dot.element.ariaHidden = "true";
    if (size >= 20) dot.element.textContent = dot.ranking[0];
    dot.element.style.cssText = `width:${size}px;height:${size}px;--tint:var(--${dot.ranking[0].toLowerCase()})`;
  }
  plot.append(...dots.map((d) => d.element));
}
function renderPoints(plot, totals, places) {
  const most = Math.max(...Object.values(totals), 1);
  const max = candidates.length - 1;
  const width = plot.clientWidth - 100;
  plot.innerHTML = [...candidates]
    .map((c) => {
      const parts = places[c]
        .map((n, i) => {
          const share = (n * (max - i)) / most;
          // A label needs about 36 pixels. The sentence below names them all.
          return share
            ? `<span style="width:${share * 100}%;--mix:${[100, 45, 30, 18][i]}%">${share * width < 36 ? "" : `${n}×${max - i}`}</span>`
            : "";
        })
        .join("");
      return `<div class="row">${token(c)}<div class="bar" style="--tint:var(--${c.toLowerCase()})">${parts}</div><strong>${totals[c]}</strong></div>`;
    })
    .join("");
}
function duel(a, b) {
  return results.pairwise.rounds.find(
    ({ totals }) => a in totals && b in totals,
  ).totals;
}
function renderDuels(plot) {
  const names = [...candidates];
  const wins = (a) =>
    names.filter((b) => b !== a && duel(a, b)[a] > duel(a, b)[b]);
  plot.innerHTML = `<table><thead><tr><td></td>${names
    .map((c) => `<th scope="col">${tr(`${c} 상대`, `vs ${c}`, `対${c}`)}</th>`)
    .join(
      "",
    )}<th scope="col">${tr("승", "Wins", "勝")}</th></tr></thead><tbody>${names
    .map(
      (a) =>
        `<tr><th scope="row">${token(a)}</th>${names
          .map((b) => {
            if (a === b) return "<td></td>";
            const t = duel(a, b);
            return `<td class="${t[a] > t[b] ? "beats" : "muted"}" style="--tint:var(--${a.toLowerCase()})">${t[a]}–${t[b]}</td>`;
          })
          .join("")}<td><strong>${wins(a).length}</strong></td></tr>`,
    )
    .join("")}</tbody></table>`;
}
// Room for the tallest heading and sentence of these ballots, measured in the
// visitor's own font, so that the ballots below stay where they are. It only
// grows until the width or the language changes.
let room = {};
function reserve() {
  const key = site.lang + $("why").offsetWidth;
  if (room.key !== key) room = { key, method: 0, why: 0 };
  const fit = (id, texts) => {
    const box = $(id);
    const probe = box.cloneNode();
    probe.removeAttribute("id");
    probe.removeAttribute("aria-live");
    probe.style.cssText = `position:absolute;visibility:hidden;min-height:0;width:${box.offsetWidth}px`;
    box.after(probe);
    for (const text of texts) {
      probe.textContent = text;
      room[id] = Math.max(
        room[id],
        Math.ceil(probe.getBoundingClientRect().height),
      );
    }
    probe.remove();
    box.style.minHeight = "";
    if (room[id] > (parseFloat(getComputedStyle(box).minHeight) || 0))
      box.style.minHeight = room[id] + "px";
  };
  const now = [rule, round, dots];
  const said = [];
  for (rule of Object.keys(results)) {
    const { rounds } = results[rule];
    if (rounds.length > 1) dots = trace(rounds);
    for (round = 0; round < rounds.length; round++) said.push(explain());
  }
  [rule, round, dots] = now;
  fit(
    "method",
    Object.values(wording()).map((words) => words[1]),
  );
  fit("why", said);
}
let followed = "";
function markPath() {
  const moving = rule !== "pairwise" && rule !== "borda";
  $("ballotPath").hidden = false;
  const groups = new Map();
  for (const d of ballots) if (d.count) groups.set(d.ranking, (groups.get(d.ranking) || 0) + d.count);
  if (!groups.has(followed)) followed = "";
  for (const button of $("flowRanks").children)
    button.setAttribute("aria-pressed", String(button.value === followed));
  showRunoffImpact();
  $("followVote").textContent = followed
    ? tr("모든 표 보기", "All ballots", "全票")
    : tr("투표지별 집계 보기", "Trace a ballot", "票ごとの集計を見る");
  $("followVote").setAttribute("aria-pressed", String(!!followed));
  $("preference").hidden = $("routeVote").hidden = !followed;
  $("plot").classList.toggle("inspecting", moving && !!followed);
  let example;
  if (moving) for (const d of dots) {
    d.element.classList.toggle("traced", d.ranking === followed);
    if (d.ranking === followed) example = d;
    d.element.title = [...d.ranking].join(" › ");
    d.element.onclick = () => {
      followed = followed === d.ranking ? "" : d.ranking;
      markPath();
    };
  }
  if (!followed) return;
  const menu = $("preference");
  menu.setAttribute("aria-label", tr("순위와 표 수", "Ranking and count", "順位と票数"));
  menu.replaceChildren(...[...groups].map(([rank, n]) =>
    new Option([...rank].join(" › ") + " · " + votes(n), rank)));
  menu.value = followed;
  if (!moving) {
    const order = [...followed];
    $("routeVote").textContent = rule === "borda"
      ? order.map((c, i) => c + " +" + (candidates.length - 1 - i)).join(" · ")
      : order.join(" > ");
    return;
  }
  const route = example.path.slice(0,round+1).map(d =>
    d.row === "blank" ? tr("소진", "Exhausted", "移譲先なし") : d.row);
  $("routeVote").textContent = tr("집계 ", "Counted for ", "集計先 ") + route.join(" → ");
}
$("followVote").onclick = () => {
  const transfer = rule !== "pairwise" && rule !== "borda" && dots.find(d => d.path.some(p => p.row !== d.path[0].row));
  followed = followed ? "" : (transfer || ballots.find(d => d.count)).ranking;
  markPath();
};
$("preference").onchange = e => { followed = e.target.value; markPath(); };
// Compare adjacent seats. A ballot may move again after its second choice loses.
function renderFlows(rounds) {
  const panel = $("flows"), toggle = $("flowToggle");
  panel.replaceChildren();
  toggle.hidden = rounds.length < 2;
  if (toggle.hidden) {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    return;
  }
  toggle.textContent = tr("표 이동 내역", "Transfers", "票の移動");
  panel.setAttribute("aria-label", toggle.textContent);
  rounds.forEach(({ totals }, i) => {
    const button = document.createElement("button");
    button.type = "button";
    const title = document.createElement("strong");
    title.textContent = i ? i + " → " + (i + 1) : tr("1차", "First", "1回");
    const lines = document.createElement("span");
    if (!i) {
      lines.textContent = Object.entries(totals).map(([c,n]) => c + " " + n).join(" · ");
    } else {
      for (const from of rounds[i - 1].out) {
        const targets = new Map();
        for (const { path } of dots) {
          if (path[i - 1].row !== from) continue;
          const to = path[i].row;
          targets.set(to, (targets.get(to) || 0) + 1);
        }
        const line = document.createElement("span");
        line.textContent = from + " → " + ([...targets].sort().map(([to,n]) =>
          (to === "blank" ? tr("소진", "Exhausted", "移譲先なし") : to) + " " + votes(n)
        ).join(" · ") || votes(0));
        lines.append(line);
      }
    }
    button.append(title, lines);
    button.onclick = () => {
      clearTimeout(timer);
      show(i);
    };
    panel.append(button);
  });
}
$("flowToggle").onclick = () => {
  clearTimeout(timer);
  const panel = $("flows");
  panel.hidden = !panel.hidden;
  $("flowToggle").setAttribute("aria-expanded", String(!panel.hidden));
  showCandidateFlow();
};

// Only the ballots held by this candidate in the previous count can
// leave or exhaust here. Previously exhausted ballots never re-enter.
function candidateBalance(paths, index, candidate) {
  let kept = 0, exhausted = 0;
  const sent = {}, received = {};
  for (const { path } of paths) {
    const from = path[index - 1].row, to = path[index].row;
    if (from === candidate) {
      if (to === candidate) kept++;
      else if (to === "blank") exhausted++;
      else sent[to] = (sent[to] ?? 0) + 1;
    } else if (to === candidate) {
      received[from] = (received[from] ?? 0) + 1;
    }
  }
  return { kept, exhausted, sent, received };
}

// A ranking may have changed hands several times. Attribute only the
// current transition, even when its first choice is no longer standing.
function changedGroups(paths, index, candidate) {
  const groups = new Map();
  for (const { ranking, path } of paths) {
    const from = path[index - 1].row;
    const to = path[index].row;
    if (from === to || (from !== candidate && to !== candidate)) continue;
    if (!groups.has(ranking)) groups.set(ranking, { ranking, from, to, count: 0 });
    groups.get(ranking).count++;
  }
  return [...groups.values()];
}

// Keep the finalists fixed. Withhold only this group's second-round credit.
function runoffImpact(rounds, group) {
  const [first, final] = rounds;
  const [a,b] = Object.keys(final.totals);
  const without = { ...final.totals };
  if (group.to !== "blank") without[group.to] -= group.count;
  const gap = totals => totals[a] - totals[b];
  return { a, b, without, initial:gap(first.totals), before:gap(without), after:gap(final.totals) };
}

// Only one ballot changes. Its first choice, and thus the finalists, stay fixed.
function oneBallotRunoff(final, from, to) {
  const totals = { ...final.totals };
  let exhausted = final.exhausted;
  if (from === "blank") exhausted--;
  else totals[from]--;
  if (to === "blank") exhausted++;
  else totals[to]++;
  return { totals, exhausted };
}

$("nextChoice").onchange = () => showRunoffImpact($("nextChoice").value);
function showRunoffImpact(choice = "") {
  const panel = $("runoffImpact");
  panel.hidden = true;
  if (!choice) $("choiceLab").hidden = true;
  panel.replaceChildren();
  if (rule !== "runoff" || round !== 1 || !followed || $("flows").hidden) return;
  const group = changedGroups(dots, round, flowCandidate.value).find(g => g.ranking === followed);
  if (!group) return;
  const { rounds } = results.runoff;
  const { a,b,without,initial,before,after } = runoffImpact(rounds,group);
  const final = rounds[1].totals;
  const single = choice !== "";
  $("choiceLabel").textContent = tr("한 장만 2순위 바꾸기", "Second choice on one ballot", "1票の第2希望");
  if (!single) {
    $("nextChoice").replaceChildren(
      new Option(tr("원래 묶음 보기", "Original group", "元のグループ"), ""),
      new Option(tr("1순위만 남기기", "First choice only", "第1希望のみ"), "blank"),
      ...[a,b].map(c => new Option(group.from+" › "+c, c)),
    );
  }
  $("choiceLab").hidden = false;
  const trial = single ? oneBallotRunoff(rounds[1],group.to,choice) : null;
  const target = single ? choice : group.to;
  const lead = gap => gap === 0 ? tr("동률","Tie","同票")
    : (gap > 0 ? a : b) + tr(" 우세 "," leads by "," がリード ") + votes(Math.abs(gap));
  const held = target === "blank" ? 0 : single ? 1 : group.count;
  const exhausted = rounds[1].exhausted;
  const size = total();
  const blocked = tr("소진", "Exhausted", "移譲先なし");
  const pending = tr("보류", "Held", "保留");
  const counted = tr("두 후보 합계", "Finalists", "決選候補の合計");
  const line = (label,counts,gap,stage) => {
    const part = (value,color,pattern="") => value
      ? `<i class="${pattern}" style="width:${100*value/size}%;background-color:var(--${color})"></i>`
      : "";
    const first = stage === "first";
    const sum = counts[a] + counts[b];
    const waiting = stage === "held" ? held : 0;
    // Put the striped group next to the finalist who receives it. It occupies
    // exactly the same share of the bar before and after the transfer.
    const destination = stage === "original" ? group.to : target;
    const marked = first || destination === "blank" ? 0 : single ? 1 : held;
    const lost = stage === "trial" ? trial.exhausted : exhausted;
    const side = c => part(counts[c] - (c === destination ? marked - waiting : 0), c.toLowerCase());
    const stripe = c => c === destination
      ? part(marked,waiting ? "edge" : c.toLowerCase(),"credited") : "";
    const center = part(first ? size-sum : lost,"edge",first ? "" : "unranked");
    const other = tr("다른 후보","Others","他候補");
    const equation = first ? other+" "+(size-sum) :
      (single ? "" : pending+" "+waiting+" + ")+blocked+" "+lost;
    return `<div class="impactRow"><span>${label}</span><b>${lead(gap)}</b>
      <div aria-hidden="true">${side(a)}${stripe(a)}${center}${stripe(b)}${side(b)}</div>
      <span>${a} ${counts[a]}</span><span>${b} ${counts[b]}</span>
      <small>${counted} ${sum} + ${equation} = ${size}</small></div>`;
  };
  const amount = single ? 1 : group.count;
  const trail = single
    ? tr("이 한 표", "This ballot", "この1票")+" · "+(group.to === "blank" ? blocked : group.to)+" → "+(held ? target : blocked)
    : group.from+" → "+(held ? target : blocked)+" · "+votes(amount);
  const pieces = Array.from({length:amount},() => "<i></i>").join("");
  const lane = `<div class="impactLane${held?"":" stopped"}">
    <b>${trail}</b>
    <div aria-hidden="true"><b>${group.from}</b>
      <span style="--dest:var(--${held ? target.toLowerCase() : "muted"})">${pieces}</span>
      <b>${held ? target : "×"}</b>
    </div>
  </div>`;
  const shift = before === after ? "" : before === 0
    ? tr("동률 해소", "Tie broken", "同票から決着")
    : after === 0 ? tr("동률 발생", "Resulting tie", "同票に変化")
    : before * after < 0 ? tr("선두 역전", "Lead reversed", "首位逆転")
    : tr("선두 유지", "Same leader", "首位維持");
  const effect = group.to === "blank" ? tr("소진 · 격차 변화 없음","Exhausted · no change in margin","移譲先なし・票差の変化なし")
    : group.from+" → "+group.to+" · "+votes(Math.abs(after-before))+" · "+shift;
  const note = single ? tr("모의 집계 · 1순위와 다른 투표지는 그대로입니다. ×는 소진된 표입니다.",
    "Simulation · first choice and other ballots fixed · × exhausted",
    "試算・第1希望と他の票は固定・×は移譲先なし") : "";
  if (single) {
    const gap = trial.totals[a] - trial.totals[b];
    const originalWinner = results.runoff.winner;
    const winner = rankBy(trial.totals,candidates)[0];
    const decision = originalWinner === winner
      ? tr("당선자 유지","Same winner","当選者は同じ")
      : tr("당선자 변경","Winner changed","当選者が変化");
    const tie = !gap || !after ? tr("동률이면 알파벳순으로 정합니다","Ties use alphabetical order","同票はアルファベット順") : "";
    panel.innerHTML = `<strong id="trialDecision">${decision} · ${originalWinner} → ${winner}</strong>
      ${line(tr("원래 결선","Original runoff","元の決選"),final,after,"original")}
      ${lane}
      ${line(tr("모의 결선","One-ballot trial","決選の試算"),trial.totals,gap,"trial")}
      <div class="impactNote">${note}${tie ? " · "+tie : ""}</div>`;
  } else panel.innerHTML = `<strong>${effect}</strong>
    ${line(tr("1차","First round","1回目"),rounds[0].totals,initial,"first")}
    ${line(held ? tr("이 묶음만 옮기기 전","Without this transfer","選択した移譲を除外") : tr("결선 후보를 적지 않음","No finalist ranked","決選候補の記入なし"),without,before,"held")}
    ${lane}
    ${line(tr("결선 전체","Full runoff","決選投票"),final,after,"final")}
    <div class="impactNote">${tr("결선 후보는 그대로입니다. 기호 하나는 1표, ×는 소진된 표입니다.","Fixed finalists · one symbol per ballot · × means exhausted","決選の2人は固定・記号1つで1票・×は移譲先なし")}</div>`;
  panel.hidden = false;
  if (held && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const track = panel.querySelector(".impactLane span");
    const start = track.getBoundingClientRect().left;
    const positions = [...track.children].map(piece => piece.getBoundingClientRect().left);
    positions.forEach((left,i) => track.children[i].animate(
      [{transform:"translateX("+(start-left)+"px)",opacity:0.25},{transform:"none",opacity:1}],
      {duration:600,delay:Math.min(i*65,650),easing:"ease-in-out",fill:"backwards"},
    ));
  }
}

function renderFlowGroups(candidate) {
  const groups = round ? changedGroups(dots, round, candidate) : [];
  $("flowGroups").hidden = !groups.length;
  $("flowGroupsTitle").textContent = tr(
    "이동한 투표지 선택", "Trace a transferred ballot group", "移動した票を順位別に選択",
  );
  $("flowRanks").replaceChildren(...groups.map(({ranking, from, to, count}) => {
    const button = document.createElement("button");
    button.type = "button";
    button.value = ranking;
    button.setAttribute("aria-pressed", String(followed === ranking));
    const destination = to === "blank" ? tr("소진", "Exhausted", "移譲先なし") : to;
    const order = document.createElement("span");
    order.textContent = [...ranking].join(" › ") + " × " + count;
    const path = document.createElement("b");
    path.textContent = from + " → " + destination;
    button.append(order, path);
    button.onclick = () => {
      clearTimeout(timer);
      followed = followed === ranking ? "" : ranking;
      markPath();
      button.scrollIntoView({block:"nearest", behavior:"instant"});
      const impact = $("runoffImpact");
      if (!impact.hidden) {
        impact.scrollIntoView({block:"nearest", behavior:"instant"});
        return;
      }
      const head = $("rules");
      const inset = getComputedStyle(head).position === "sticky" ? head.offsetHeight : 0;
      const top = $("plot").getBoundingClientRect().top;
      const available = innerHeight - button.getBoundingClientRect().bottom - 8;
      if (followed && top < inset && available > 0)
        scrollBy({top: -Math.min(available, inset - top + 4), behavior:"instant"});
    };
    return button;
  }));
}

const flowCandidate = $("flowCandidate");
let pinnedCandidate = "";
flowCandidate.onchange = () => {
  clearTimeout(timer);
  pinnedCandidate = flowCandidate.value;
  showCandidateFlow();
};
function showCandidateFlow() {
  $("candidateFlow").hidden = $("flows").hidden;
  if ($("flows").hidden) return showRunoffImpact();
  const { rounds } = results[rule];
  const current = rounds[round], previous = rounds[round - 1];
  if (!candidates.includes(pinnedCandidate)) pinnedCandidate = "";
  const candidate = pinnedCandidate || (previous ?? current).out?.[0] || candidates[0];
  $("flowLabel").textContent = tr("후보별 표 흐름","Candidate flow","候補別の票の動き");
  if (flowCandidate.options.length !== candidates.length)
    flowCandidate.replaceChildren(...[...candidates].map(c => new Option(c,c)));
  pinnedCandidate = flowCandidate.value = candidate;
  const exit = rounds.findIndex(r => r.out?.includes(candidate)) + 1;
  const jump = $("flowExit");
  jump.hidden = !exit || exit === round;
  jump.textContent = tr("탈락 시점","Go to exit","脱落時へ");
  jump.onclick = () => {
    clearTimeout(timer);
    pinnedCandidate = candidate;
    show(exit);
    flowCandidate.focus({ preventScroll: true });
  };
  renderFlowGroups(candidate);
  showRunoffImpact();
  const balance = $("flowBalance");
  const label = i => tr(i+"차","R"+i,i+"回");
  if (!previous || !(candidate in previous.totals)) {
    balance.textContent = !previous
      ? label(1)+" · "+candidate+" "+votes(current.totals[candidate])
      : candidate+" · "+tr("이미 탈락","Already eliminated","脱落済み")+" ("+label(exit)+")";
    return;
  }
  const { kept, exhausted, sent, received } = candidateBalance(dots,round,candidate);
  const before = previous.totals[candidate], after = current.totals[candidate] ?? 0;
  const scale = Math.max(before,after,1);
  const segment = (c,n) => n ? `<i style="width:${100*n/scale}%;background:var(--${c.toLowerCase()})"></i>` : "";
  const bar = (index,n,parts,blank = 0) => `<div class="flowBar">
    <span>${label(index)}</span><div aria-hidden="true">${segment(candidate,kept)}${Object.entries(parts).map(([c,k])=>segment(c,k)).join("")}${segment("edge",blank)}</div>
    <b>${votes(n)}</b></div>`;
  const detail = (title,parts,inward) => {
    const entries = Object.entries(parts);
    const total = sum(Object.values(parts));
    return title+" "+votes(total)+(entries.length ? " ("+entries.map(([c,k]) =>
      (inward ? c+" → "+candidate : candidate+" → "+c)+" "+k).join(" · ")+")" : "");
  };
  const out = !(candidate in current.totals);
  const tied = out && Object.keys(current.totals).some(c => previous.totals[c] === before);
  const status = tied ? tr("동률이라 우선순위에 따라 탈락","Out by tie-break","同票時の優先順で脱落")
    : out ? tr("탈락","Eliminated","脱落") : tr("집계 중","Still counted","集計対象");
  balance.innerHTML = `<strong>${candidate} · ${status}</strong>
    ${bar(round,before,sent,exhausted)}${bar(round+1,after,received)}
    <div>${tr("잔류","Retained","残留")} ${votes(kept)} · ${tr("소진","Exhausted","移譲先なし")} ${votes(exhausted)}</div>
    <div>${detail(tr("보낸 표","Sent","移譲"),sent,false)}</div>
    <div>${detail(tr("받은 표","Received","受取"),received,true)}</div>`;
}

function show(next) {
  round = next;
  showCandidateFlow();
  Array.from($("flows").children).forEach((button, i) => {
    button.setAttribute("aria-pressed", String(i === round));
  });
  for (const button of $("rounds").children)
    button.ariaPressed = String(Number(button.dataset.round) === round);
  $("why").textContent = explain();
  markPath();
  if (rule === "borda" || rule === "pairwise") return;
  const { totals, exhausted } = results[rule].rounds[round];
  for (const row of document.querySelectorAll("#plot .row")) {
    const name = row.dataset.row;
    const out = name !== "blank" && !(name in totals);
    row.classList.toggle("out", out);
    row.children[1].textContent = out ? tr("탈락", "Out", "脱落") : "";
    row.lastChild.textContent =
      name === "blank" ? exhausted : out ? "–" : totals[name];
  }
  for (const dot of dots) {
    const [x, y] = place(dot.path[round]);
    dot.element.style.transform = `translate(${x}px, ${y}px)`;
  }
}

// ---- One sentence on why ---------------------------------------------------
function transfers() {
  const { out } = results[rule].rounds[round - 1];
  const moved = dots.filter((d) => out.includes(d.path[round - 1].row));
  const to = {};
  for (const d of moved)
    to[d.path[round].row] = (to[d.path[round].row] ?? 0) + 1;
  const { blank = 0, ...kept } = to;
  const n = moved.length,
    names = Object.keys(kept).sort(),
    from = join([...out]);
  if (!n)
    return tr(
      `${from}에게는 옮길 표가 없습니다.`,
      `${from} had no votes to pass on.`,
      `${from}には移る票がありません。`,
    );
  if (!names.length)
    return tr(
      `${from}의 ${n}표는 남은 후보를 적지 않아 소진됩니다.`,
      `${votes(n)} for ${from} named no next choice and drop out.`,
      `${from}の${n}票は次の希望が空欄なので数えません。`,
    );
  const split =
    names.length === 1 && !blank
      ? tr(
          `${from}의 ${n}표가 ${names[0]}로 갑니다.`,
          `${votes(n)} for ${from} move to ${names[0]}.`,
          `${from}の${n}票は${names[0]}に移ります。`,
        )
      : tr(
          `${from}의 ${n}표 중 ${names.map((c) => `${kept[c]}표는 ${c}로`).join(", ")} 갑니다.`,
          `${votes(n)} for ${from} move to ${join(names.map((c) => `${c} (${kept[c]})`))}.`,
          `${from}の${n}票のうち${names.map((c) => `${kept[c]}票は${c}に`).join("、")}移ります。`,
        );
  return (
    split +
    (blank
      ? tr(
          ` ${blank}표는 남은 후보를 적지 않아 소진됩니다.`,
          ` ${votes(blank)} named no next choice.`,
          `${blank}票は次の希望がなく数えません。`,
        )
      : "")
  );
}
function explain() {
  const { winner, rounds, possible, cycle, places } = results[rule];
  const { totals, out } = rounds[round];
  const n = total();
  const said = [];
  if (rule === "plurality") {
    const half = Math.sign(totals[winner] * 2 - n);
    said.push(
      tr(
        `${n}표 중 ${totals[winner]}표를 받은 ${winner}가 1위입니다.`,
        `${winner} leads with ${totals[winner]} of ${n}.`,
        `${n}票中${totals[winner]}票の${winner}が1位です。`,
      ),
      half < 0
        ? tr(
            `다른 후보가 받은 표를 합치면 ${n - totals[winner]}표입니다.`,
            `The other ${n - totals[winner]} chose someone else.`,
            `残りの${n - totals[winner]}票は別の候補を選びました。`,
          )
        : half
          ? tr("절반을 넘겼습니다.", "That is more than half.", "過半数です。")
          : tr(
              "정확히 절반입니다.",
              "That is exactly half.",
              "ちょうど半数です。",
            ),
    );
  } else if (rule === "borda") {
    const terms = places[winner]
      .map((count, i) => [i + 1, count, candidates.length - 1 - i])
      .filter(([, count, points]) => count && points);
    // With few terms there is room to name each place.
    const spell = (each) =>
      terms
        .map(([place, count, points]) =>
          terms.length > 2 ? `${count}×${points}` : each(place, count, points),
        )
        .join(" + ") + ` = ${totals[winner]}`;
    said.push(
      tr(
        `${winner}는 ${spell((i, c, p) => `${i}순위 ${c}표×${p}점`)}점으로 가장 높은 점수를 받았습니다.`,
        `${winner} scores ${spell((i, c, p) => `${c}×${p}`)}, the highest.`,
        `${winner}は${spell((i, c, p) => `${i}位${c}票×${p}点`)}点で最高です。`,
      ),
    );
  } else if (rule === "pairwise") {
    if (winner) {
      const rivals = [...candidates].filter((c) => c !== winner);
      const list = rivals.map((c) => [
        c,
        versus(duel(winner, c)[winner], duel(winner, c)[c]),
      ]);
      said.push(
        tr(
          `${winner}가 ${ro(list.map(([c, s]) => `${c}를 ${s}`).join(", "))} 모두 이깁니다.`,
          `${winner} beats ${join(list.map(([c, s]) => `${c} ${s}`))}.`,
          `${winner}は${list.map(([c, s]) => `${c}に${s}`).join("、")}ですべて勝ちます。`,
        ),
      );
    } else if (cycle) {
      const loop = [...cycle, cycle[0]].join(" › ");
      said.push(
        tr(
          `${loop} 순으로 물고 물립니다. 모두를 이기는 후보가 없습니다.`,
          `${loop}: each beats the next, so nobody beats everyone.`,
          `${loop}と勝ち負けが巡り、全員に勝つ候補がいません。`,
        ),
      );
    } else
      said.push(
        tr(
          "비긴 대결이 있어 모두를 이기는 후보가 없습니다.",
          "A drawn pair leaves nobody who beats everyone.",
          "引き分けがあり、全員に勝つ候補がいません。",
        ),
      );
  } else {
    if (round) said.push(transfers());
    if (out) {
      const least = join([...out]);
      const stay = join(Object.keys(totals).filter((c) => !out.includes(c)));
      said.push(
        rule === "runoff"
          ? tr(
              `${stay}만 결선에 남고 ${least}는 탈락합니다.`,
              `${stay} go through. ${least} drop${out.length > 1 ? "" : "s"} out.`,
              `${stay}が決選に進み、${least}は脱落します。`,
            )
          : tr(
              `${votes(totals[out])}를 받은 ${least}가 탈락합니다.`,
              `${least} is last with ${totals[out]} and drops out.`,
              `${votes(totals[out])}の${least}が脱落します。`,
            ),
      );
    } else {
      const rival = Object.keys(totals).find((c) => c !== winner);
      const last = versus(totals[winner], totals[rival]);
      said.push(
        totals[winner] === totals[rival]
          ? tr(
              `${winner}와 ${rival}의 득표수는 ${ro(last)} 동률입니다.`,
              `${winner} and ${rival} are level at ${last}.`,
              `${winner}と${rival}が${last}で並びます。`,
            )
          : tr(
              `${winner}가 ${ro(last)} 이깁니다.`,
              `${winner} wins ${last}.`,
              `${winner}が${last}で勝ちます。`,
            ),
      );
    }
  }
  if (possible.length > 1)
    said.push(
      tr(
        `동률인 후보는 알파벳순으로 순위를 정했습니다. 우선순위를 바꾸면 ${join(possible.filter((c) => c !== winner))}도 이길 수 있습니다.`,
        `A tie was settled by letter order. ${join(possible.filter((c) => c !== winner))} could win under another order.`,
        `同数は文字の順で決めました。順番しだいで${join(possible.filter((c) => c !== winner))}も勝てます。`,
      ),
    );
  return said.join(site.lang === "ja" ? "" : " ");
}

// ---- Ballot editor ---------------------------------------------------------
// While a ranking is being chosen: which group it belongs to and the letters
// pressed so far. The index after the last group stands for a new one.
let building;
const spoken = (ranking) => [...ranking].join(", ");
const slots = (ranking) =>
  [...candidates]
    .map((_, i) =>
      ranking[i] ? token(ranking[i]) : '<b class="token none"></b>',
    )
    .join("");
const pencil =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 13 .6-2.8 7.6-7.6 2.2 2.2-7.6 7.6z"/></svg>';
function renderEditor() {
  const groups = ballots.map(({ ranking, count: n }, i) => {
    if (building?.index === i) return builder();
    return `<li data-group="${i}"><button type="button" class="ranking" aria-label="${spoken(ranking)}. ${tr("순위 바꾸기", "Change ranking", "順位を変更")}">${slots(ranking)}${pencil}</button
      ><button type="button" data-step="-1" aria-label="${spoken(ranking)}. ${tr("한 표 빼기", "One vote less", "1票減らす")}">−</button
      ><input inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="2" value="${n}" aria-label="${spoken(ranking)}. ${tr("표 수", "Votes", "票数")}"
      /><button type="button" data-step="1" aria-label="${spoken(ranking)}. ${tr("한 표 더하기", "One vote more", "1票増やす")}">+</button></li>`;
  });
  if (building?.index === ballots.length) groups.push(builder());
  $("ballots").innerHTML = groups.join("");
  $("add").disabled = Boolean(building) || ballots.length >= maxGroups;
  const field = $("field");
  field.replaceChildren(
    ...[3, 4, 5].map(
      (n) => new Option(tr(`후보 ${n}명`, `${n} candidates`, `候補${n}人`), n),
    ),
  );
  field.value = candidates.length;
}
function builder() {
  const { order, index } = building;
  return `<li class="builder"><div class="ranking">${slots(order)}</div>
    <p class="small">${tr("1순위부터 차례로 누르세요. 남은 후보는 비워 둘 수 있습니다.", "Press the letters from first choice down. You can leave the rest blank.", "第1希望から順に押してください。残りは空欄でもかまいません。")}</p>
    <div class="letters">${[...candidates]
      .map(
        (c) =>
          `<button type="button" data-letter="${c}" aria-pressed="${order.includes(c)}">${token(c)}</button>`,
      )
      .join("")}</div>
    <div class="actions"><button type="button" data-end="done" ${order ? "" : "disabled"}>${tr("완료", "Done", "完了")}</button
      ><button type="button" data-end="cancel">${tr("취소", "Cancel", "取消")}</button
      >${index < ballots.length && ballots.length > 1 ? `<button type="button" data-end="delete">${tr("삭제", "Delete", "削除")}</button>` : ""}</div></li>`;
}
function build(index, byKey) {
  building = { index, order: "" };
  renderEditor();
  if (byKey) document.querySelector(".builder [data-letter]").focus();
}
function finish(how, byKey) {
  const { index, order } = building;
  building = undefined;
  if (how === "delete") ballots.splice(index, 1);
  else if (how === "done") {
    if (index === ballots.length) ballots.push({ count: 1 });
    ballots[index].ranking = order;
    merge();
  }
  // At least one vote has to remain.
  if (!total()) ballots[0].count = 1;
  if (how !== "cancel") changed();
  renderEditor();
  if (byKey) $("add").focus({ preventScroll: true });
}
// Two groups with the same ranking become one.
function merge() {
  ballots = ballots.filter((b, i) => {
    const same = ballots.slice(0, i).find((x) => x.ranking === b.ranking);
    if (same) same.count += b.count;
    return b.ranking && !same;
  });
}
function setVotes(index, wanted) {
  const others = total() - ballots[index].count;
  const n = Math.min(Math.max(wanted, others ? 0 : 1), maxVotes - others);
  if (n !== ballots[index].count) {
    ballots[index].count = n;
    changed();
  }
  if (n !== wanted)
    $("notice").textContent =
      wanted > n
        ? tr(
            `모두 합쳐 ${maxVotes}표까지 넣을 수 있습니다.`,
            `${maxVotes} votes in total is the limit.`,
            `合計${maxVotes}票までです。`,
          )
        : tr(
            "적어도 한 표는 있어야 합니다.",
            "At least one vote is needed.",
            "少なくとも1票が必要です。",
          );
  return n;
}
function step(button) {
  const row = button.closest("li"),
    index = Number(row.dataset.group);
  row.querySelector("input").value = setVotes(
    index,
    ballots[index].count + Number(button.dataset.step),
  );
}
// Holding a button repeats. The click that ends a hold is not another step.
let repeat, held;
$("ballots").onpointerdown = (event) => {
  const button = event.target.closest("[data-step]");
  held = false;
  if (!button) return;
  repeat = setTimeout(function again() {
    held = true;
    step(button);
    repeat = setTimeout(again, 90);
  }, 450);
};
for (const type of ["pointerup", "pointercancel", "pointerout"])
  $("ballots").addEventListener(type, () => clearTimeout(repeat));
$("ballots").oncontextmenu = (event) => {
  if (event.target.closest("[data-step]")) event.preventDefault();
};
$("ballots").onclick = ({ target, detail }) => {
  const button = target.closest("button");
  if (!button) return;
  const byKey = !detail;
  const { step: by, letter, end } = button.dataset;
  if (by) held ? (held = false) : step(button);
  else if (end) finish(end, byKey);
  else if (letter) {
    const { order } = building;
    building.order = order.includes(letter)
      ? order.replace(letter, "")
      : order + letter;
    if (building.order.length === candidates.length)
      return finish("done", byKey);
    const row = button.closest("li");
    row.querySelector(".ranking").innerHTML = slots(building.order);
    row.querySelector('[data-end="done"]').disabled = !building.order;
    button.ariaPressed = String(building.order.includes(letter));
  } else build(Number(button.closest("li").dataset.group), byKey);
};
$("ballots").onkeydown = (event) => {
  if (event.key === "Escape" && building) finish("cancel", true);
  if (event.key === "Enter" && event.target.matches("input"))
    event.target.blur();
};
$("ballots").addEventListener("focusin", ({ target }) => {
  if (target.matches("input")) target.select();
});
$("ballots").oninput = ({ target }) => {
  if (/^\d+$/.test(target.value))
    setVotes(Number(target.closest("li").dataset.group), Number(target.value));
};
// Whatever was typed, the field ends up showing the number being counted.
$("ballots").addEventListener("focusout", ({ target }) => {
  if (target.matches("input"))
    target.value = ballots[target.closest("li").dataset.group].count;
});
$("add").onclick = ({ detail }) => build(ballots.length, !detail);
$("field").onchange = ({ target }) => {
  candidates = "ABCDE".slice(0, Number(target.value));
  for (const b of ballots)
    b.ranking = [...b.ranking].filter((c) => candidates.includes(c)).join("");
  building = undefined;
  merge();
  if (!ballots.length) ballots = [{ ranking: "A", count: 1 }];
  if (!total()) ballots[0].count = 1;
  changed();
  renderEditor();
};
$("example").onchange = ({ target }) => {
  if (!target.value) return render();
  building = undefined;
  load(examples[target.value]);
  changed();
  renderEditor();
};

// ---- Page ------------------------------------------------------------------
function render() {
  renderRules();
  compareRules();
  renderCount();
  renderCard();
  const text = formatBallots(ballots);
  const known = Object.keys(examples).find(
    (key) =>
      examples[key] === text && candidates.length === (key === "five" ? 5 : 3),
  );
  $("example").value = known ?? "";
  $("example").options[0].hidden = Boolean(known);
}
// All five counts on paper, whichever rule is open on screen.
function renderCard() {
  const names = wording();
  $("card").innerHTML =
    `<thead><tr><th>${tr("규칙", "Rule", "規則")}</th>${[...candidates].map((c) => `<th>${c}</th>`).join("")}<th>${tr("당선", "Winner", "当選")}</th></tr></thead><tbody>` +
    methods
      .map((m) => {
        const { winner } = results[m];
        const cells = [...candidates].map(c => finalValue(m,c) ?? "–");
        return `<tr><th>${names[m][0]}</th>${cells.map((c) => `<td>${c}</td>`).join("")}<td><b>${winner ?? "–"}</b></td></tr>`;
      })
      .join("") +
    "</tbody>";
}
function translate() {
  const label = (id, ...words) => {
    $(id).textContent = $(id).dataset.label = tr(...words);
  };
  label(
    "dek",
    "같은 투표지를 다섯 가지 방식으로 집계합니다. 방식을 눌러 표를 어떻게 세는지 확인해 보세요.",
    "The ballots stay the same and only the counting rule changes. Press a rule to see how it counts.",
    "票はそのまま、数える規則だけを変えました。規則を押すと数え方が見えます。",
  );
  label("ballotsTitle", "투표 용지", "Ballots", "投票用紙");
  label("add", "+ 순위 추가", "+ Add ranking", "+ 順位を追加");
  label(
    "copy",
    "현재 투표지 링크 복사",
    "Copy link to these ballots",
    "この票のリンクをコピー",
  );
  label("print", "비교표 인쇄", "Print comparison", "比較表を印刷");
  label("save", "결과 JSON 저장", "Save as JSON", "JSONで保存");
  label(
    "notes",
    "가상의 투표지로 진행하는 실험입니다. 꼴찌 탈락은 즉석 결선(IRV), 순위 점수는 보르다, 맞대결은 콩도르세 방식으로도 불립니다. 동률은 A, B, C, D, E 순으로 정하고 ‘동률’로 표시합니다. 순위를 매긴 후보는 빈칸으로 둔 후보보다 앞서고, 빈칸에는 점수를 주지 않습니다.",
    "All ballots here are made-up examples. Most votes is also called plurality, rank points the Borda count, and one on one the Condorcet method. Ties are settled in the order A, B, C, D, E and marked as ties. A ranked candidate counts as preferred to one left blank, and a blank earns no points.",
    "ここにある票はすべて架空の例です。最下位除外は優先順位付投票（IRV）、順位点はボルダ、一対一はコンドルセ方式とも呼ばれます。同数はA、B、C、D、Eの順で決め、「同数」と表示します。順位を付けた候補は空欄の候補より上とみなし、空欄に点は入りません。",
  );
  $("rules").setAttribute(
    "aria-label",
    tr("집계 방식", "Counting rule", "数える規則"),
  );
  $("rounds").setAttribute(
    "aria-label",
    tr("집계 단계", "Counting round", "集計の回"),
  );
  $("example").setAttribute("aria-label", tr("예시", "Example", "例"));
  $("field").setAttribute(
    "aria-label",
    tr("후보 수", "Number of candidates", "候補の数"),
  );
  $("example").replaceChildren(
    new Option(tr("직접 만든 표", "Your own ballots", "自分で作った票"), ""),
    ...Object.entries({
      three: tr("9표에서 당선자 3명", "9 ballots, 3 winners", "9票で当選者3人"),
      five: tr(
        "55표에서 당선자 5명",
        "55 ballots, 5 winners",
        "55票で当選者5人",
      ),
      loop: tr(
        "서로 물고 물리는 9표",
        "9 ballots that run in a circle",
        "互いに勝ち負けが巡る9票",
      ),
      blank: tr(
        "9표 중 2표는 1순위만 기재",
        "9 ballots, two partly blank",
        "2枚に空欄がある9票",
      ),
      tie: tr(
        "세 후보가 동률인 3표",
        "3 ballots, three-way tie",
        "三者同数の3票",
      ),
      majority: tr(
        "과반을 얻고도 지는 9표",
        "9 ballots, a majority loses",
        "過半数でも負ける9票",
      ),
      same: tr(
        "당선자가 늘 같은 9표",
        "9 ballots, always one winner",
        "当選者が同じ9票",
      ),
    }).map(([key, name]) => new Option(name, key)),
  );
  renderEditor();
  render();
}
$("rules").onclick = ({ target }) => {
  const button = target.closest("button");
  if (button) choose(button.dataset.rule);
};
$("rounds").onkeydown = (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const buttons = $("rounds").children;
  const at = Number(event.target.dataset.round);
  if (!Number.isInteger(at)) return;
  const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
  if (!Number.isInteger(next)) return;
  event.preventDefault();
  clearTimeout(timer);
  const i = Math.min(buttons.length - 1, Math.max(0, next));
  show(i);
  buttons[i].focus({ preventScroll: true });
};
$("rounds").onclick = ({ target }) => {
  if (!target.dataset.round) return;
  clearTimeout(timer);
  show(Number(target.dataset.round));
};
$("copy").onclick = () => site.copy($("copy"), state());
$("print").onclick = () => print();
$("save").onclick = () => {
  const { winner, rounds } = results[rule];
  const link = document.createElement("a");
  link.download = rule + ".json";
  link.href =
    "data:application/json," +
    encodeURIComponent(
      JSON.stringify({
        rule,
        winner,
        rounds: rounds.map((r) => r.totals),
        ballots: state().votes,
      }),
    );
  link.click();
};
site.onchange = () => {
  translate();
  site.remember(state());
};
window.onhashchange = () => {
  site.read();
  open();
};
window.onresize = renderCount;
open();
