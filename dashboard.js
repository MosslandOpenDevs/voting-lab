const keys = ["equal", "token", "root", "capped"];
let members,
  labels,
  results,
  fixture = false,
  rule = 1;
const settings = { cap: 100, quorum: 50, wallets: 1 };
const fmt = (n, digits = 1) =>
  n.toLocaleString(
    "en-US",
    n < 1
      ? { maximumSignificantDigits: digits + 2 }
      : { maximumFractionDigits: digits },
  );
// The decimals that keep two different numbers from printing alike.
function decimals(a, b) {
  let digits = 1;
  if (Math.abs(a - b) > 1e-9 * Math.max(a, b))
    while (digits < 9 && fmt(a, digits) === fmt(b, digits)) digits++;
  return digits;
}
// A share next to a half or to the quorum never prints as exactly that.
function percent(part, whole, digits) {
  const share = whole ? (100 * part) / whole : 0;
  digits ??= Math.max(...[50, settings.quorum].map((x) => decimals(share, x)));
  return (
    share.toLocaleString("en-US", { maximumFractionDigits: digits }) + "%"
  );
}
const token = (choice) =>
  choice
    ? `<b class="token" style="--tint:var(--${choice.toLowerCase()})">${choice}</b>`
    : '<b class="token none">–</b>';
const names = () => [
  tr("계정당 한 표", "One each", "各1票"),
  labels
    ? tr("가져온 VP", "Snapshot VP", "Snapshot VP")
    : tr("토큰 비례", "Token weight", "トークン比例"),
  tr("제곱근", "Square root", "平方根"),
  tr("상한 적용", "Capped", "上限つき"),
];
const start = () =>
  Array.from({ length: 5 }, (_, i) => ({
    power: i ? 100 : 10000,
    choice: i ? "B" : "A",
    delegate: i,
  }));

// ---- State -----------------------------------------------------------------
const state = () =>
  labels
    ? {}
    : { accounts: formatAccounts(members), ...settings, rule: keys[rule] };
function open() {
  const params = site.params();
  labels = undefined;
  members = start();
  Object.assign(settings, { cap: 100, quorum: 50, wallets: 1 });
  const wanted = keys.indexOf(params.get("rule"));
  rule = wanted < 0 ? 1 : wanted;
  let broken = false;
  try {
    if (params.has("accounts")) members = parseAccounts(params.get("accounts"));
    for (const id of Object.keys(settings))
      if (params.has(id)) {
        const field = $(id);
        field.value = params.get(id);
        if (!field.value || !field.validity.valid) throw Error("Invalid " + id);
        settings[id] = field.valueAsNumber;
      }
  } catch {
    broken = true;
    members = start();
    Object.assign(settings, { cap: 100, quorum: 50, wallets: 1 });
  }
  $("error").textContent = "";
  render();
  if (broken)
    $("source").innerHTML = `<span class="score mark">${tr(
      "링크의 계정을 읽지 못해 첫 예시를 열었습니다.",
      "The accounts in this link could not be read. Showing the first example.",
      "リンクのアカウントを読み取れないため、最初の例を表示しています。",
    )}</span>`;
}
function preset(delegated) {
  labels = undefined;
  fixture = false;
  members = start();
  if (delegated) members[0].delegate = members[1].delegate = 2;
  Object.assign(settings, { cap: 100, quorum: 50, wallets: 1 });
  $("error").textContent = "";
  render();
  site.remember(state());
}

// ---- Results ---------------------------------------------------------------
function status({ winner, turnout, total }) {
  return (
    {
      none: !total
        ? tr("의결권 없음", "No power", "議決権なし")
        : tr("표 없음", "No votes", "投票なし"),
      quorum: tr("정족수 미달", "No quorum", "定足数不足"),
      tie: tr("동률", "Tie", "同数"),
    }[winner] ?? winner + tr(" 우세", " leads", "が優勢")
  );
}
const decided = (r) => r.winner === "A" || r.winner === "B";
function update() {
  const all = labels ? members : splitWallets(members, settings.wallets);
  results = simulate(all, settings.cap, labels ? 0 : settings.quorum, !labels);
  const outcomes = new Set(results.map((r) => (decided(r) ? r.winner : "")));
  const [only] = outcomes;
  $("title").textContent =
    outcomes.size > 1
      ? tr(
          "같은 표, 규칙마다 다른 결과",
          "The rules disagree",
          "同じ票でも違う結果",
        )
      : only
        ? tr(
            `모든 방식에서 ${only} 우세`,
            `Every rule picks ${only}`,
            `どの規則でも${only}`,
          )
        : tr(
            "어느 방식에서도 승자가 없습니다",
            "No rule finds a winner",
            "どの規則でも勝者なし",
          );
  if (!$("bars").children.length)
    $("bars").innerHTML = keys
      .map((_, i) => `<button type="button" data-rule="${i}"></button>`)
      .join("");
  results.forEach((r, i) => {
    const button = $("bars").children[i];
    const text = status(r);
    button.ariaPressed = String(i === rule);
    // The circle carries the full result for screen readers and tests.
    button.innerHTML = `<span class="name">${names()[i]}</span>${
      decided(r)
        ? `<b class="token" style="--tint:var(--${r.winner.toLowerCase()})">${text.replace(/^(.)(.*)$/, '$1<span class="spoken">$2</span>')}</b><span class="score">${percent(r[r.winner], r.A + r.B)}</span>`
        : `<b class="token none"><span class="spoken">${text}</span></b><span class="score mark" aria-hidden="true">${text}</span>`
    }`;
  });
  renderTally(all);
  renderShares();
  renderTurning();
}
// The weight each listed account brings, with all wallets of account 1 as one.
function brought({ weights }) {
  return members.map((_, i) =>
    i || labels
      ? weights[i]
      : weights[0] + weights.slice(members.length).reduce((a, b) => a + b, 0),
  );
}
const follows = (i) => members[i].delegate ?? i;
function renderTally() {
  const r = results[rule];
  $("method").textContent = [
    tr(
      "계정마다 한 표입니다.",
      "Every account has one vote.",
      "アカウントごとに1票です。",
    ),
    labels
      ? tr(
          "가져온 의결권을 그대로 셉니다.",
          "Imported voting power counts in full.",
          "取り込んだ議決権をそのまま数えます。",
        )
      : tr(
          "토큰 하나가 한 표입니다.",
          "One token is one vote.",
          "トークン1つが1票です。",
        ),
    tr(
      "잔액의 제곱근이 의결권입니다.",
      "The square root of a balance counts.",
      "残高の平方根だけ数えます。",
    ),
    tr(
      `계정당 의결권은 최대 ${fmt(settings.cap)}입니다.`,
      `At most ${fmt(settings.cap)} per account counts.`,
      `アカウントごとに${fmt(settings.cap)}まで数えます。`,
    ),
  ][rule];
  const weights = brought(r);
  const part = (choice) => {
    const sum = choice ? r[choice] : r.total - r.A - r.B;
    if (!sum) return "";
    const tint = choice ? `--tint:var(--${choice.toLowerCase()})` : "";
    const inside = labels
      ? ""
      : members
          .map((_, i) =>
            members[follows(i)].choice === choice && weights[i]
              ? `<i style="flex-grow:${weights[i]}">${weights[i] / r.total > 0.05 ? i + 1 : ""}</i>`
              : "",
          )
          .join("");
    return `<div class="${choice ? "" : "idle"}" style="flex-grow:${sum};${tint}">${inside}</div>`;
  };
  $("tally").innerHTML =
    `<div class="sums"><span>${token("A")} ${fmt(r.A, decimals(r.A, r.B))}</span>${
      r.turnout === null
        ? ""
        : `<span class="muted small">${tr("참여", "Turnout", "投票率")} ${percent(r.A + r.B, r.total)}</span>`
    }<span>${fmt(r.B, decimals(r.A, r.B))} ${token("B")}</span></div><div class="track">${part("A")}${part(null)}${part("B")}</div>`;
  $("insight").textContent = explain(r);
}
function explain(r) {
  const cast = r.A + r.B;
  const score = [Math.max(r.A, r.B), Math.min(r.A, r.B)]
    .map((n) => fmt(n, decimals(r.A, r.B)))
    .join("\u2060–\u2060");
  const result = {
    none: tr(
      "행사된 의결권이 없습니다.",
      "No voting power was used.",
      "行使された議決権がありません。",
    ),
    quorum: tr(
      `의결권 행사 비율은 ${percent(cast, r.total)}입니다. 정족수 ${settings.quorum}%에 못 미칩니다.`,
      `Only ${percent(cast, r.total)} took part, short of the ${settings.quorum}% quorum.`,
      `参加は全体の${percent(cast, r.total)}で、定足数${settings.quorum}%に届きません。`,
    ),
    tie: tr(
      `A와 B의 득표가 ${ro(score)} 동률이라 승자가 없습니다.`,
      `A and B are level at ${score}, so nobody wins.`,
      `AとBが${score}で並び、勝者はいません。`,
    ),
  }[r.winner];
  const said = [
    result ??
      tr(
        `${r.winner}가 ${ro(score)} 앞섭니다.`,
        `${r.winner} leads ${score}.`,
        `${r.winner}が${score}で優勢です。`,
      ),
  ];
  // Who holds the most once delegations are followed.
  const weights = brought(r);
  const held = members.map(() => 0);
  weights.forEach((w, i) => (held[follows(i)] += w));
  const most = Math.max(...held);
  if (!r.total) return said[0];
  const share = percent(most, r.total);
  const top = held.indexOf(most);
  const level = held.filter(
    (x) => x && Math.abs(x - most) <= 1e-9 * most,
  ).length;
  if (labels)
    said.push(
      tr(
        `의결권이 가장 큰 계정의 비중은 ${share}입니다.`,
        `The largest account holds ${share}.`,
        `最大のアカウントの割合は${share}です。`,
      ),
    );
  else if (level > 1)
    said.push(
      tr(
        `${level}개 계정이 각각 ${share}로 가장 큰 비중을 차지합니다.`,
        `The largest share is ${share}, held by each of ${level} accounts.`,
        `最大の割合は${share}で、${level}アカウントが同じです。`,
      ),
    );
  else
    said.push(
      weights[top] < most
        ? tr(
            `계정 ${josa(top + 1, "이", "가")} 위임받은 표를 포함해 전체 의결권의 ${share}를 차지합니다.`,
            `Account ${top + 1} controls ${share} with the votes delegated to it.`,
            `アカウント${top + 1}が委任分も含め全体の${share}を握ります。`,
          )
        : tr(
            `계정 ${top + 1}의 의결권은 전체의 ${share}입니다.`,
            `Account ${top + 1} alone holds ${share}.`,
            `アカウント${top + 1}だけで全体の${share}を握ります。`,
          ),
    );
  return said.join(site.lang === "ja" ? "" : " ");
}

// ---- Where the results change ----------------------------------------------
function renderTurning() {
  $("dial").style.setProperty("--track", "none");
  if (labels) return;
  const { cap, quorum, wallets } = settings;
  const balance = balanceSteps(members, cap, quorum, wallets);
  const split = walletSteps(members, cap, quorum);
  // Colors along the slider show who wins there under the open rule.
  const last = niceValues.length - 1;
  const position = (x) => {
    const i = niceValues.findLastIndex((v) => v <= x);
    const next = niceValues[i + 1] ?? x;
    return (
      (i +
        (next > niceValues[i]
          ? (x - niceValues[i]) / (next - niceValues[i])
          : 0)) /
      last
    );
  };
  const stops = balance[rule].flatMap(({ from, outcome }, i, list) => {
    const color = `var(--${/^[AB]$/.test(outcome) ? outcome.toLowerCase() : "edge"})`;
    const at = (x) => `calc(14px + (100% - 28px) * ${position(x).toFixed(4)})`;
    return [
      `${color} ${i ? at(from) : "0"}`,
      `${color} ${list[i + 1] ? at(list[i + 1].from) : "100%"}`,
    ];
  });
  $("dial").style.setProperty(
    "--track",
    `linear-gradient(90deg, ${stops.join()})`,
  );
  // The steps of the open rule in words. A tie that one more token breaks is
  // not worth a step of its own.
  const describe = (list, step, same) =>
    list
      .slice(1)
      .filter((s, i, rest) => s.outcome !== "tie" || i === rest.length - 1)
      .map((s) => step(fmt(s.from), status({ winner: s.outcome, total: 1 })))
      .join(" · ") || same;
  $("turning").textContent = describe(
    balance[rule],
    (x, result) =>
      tr(
        `${names()[rule]}: ${x}부터 ${result}`,
        `${names()[rule]}: ${result} from ${x}`,
        `${names()[rule]}: ${x}から${result}`,
      ),
    tr(
      `${names()[rule]}: 잔액을 바꿔도 결과가 같습니다`,
      `${names()[rule]}: same result at any balance`,
      `${names()[rule]}: 残高を変えても結果は同じです`,
    ),
  );
  $("splitting").textContent = describe(
    split[rule],
    (x, result) =>
      tr(
        `지갑 ${x}개부터 ${result}`,
        `From ${x} wallets: ${result}`,
        `ウォレット${x}個から${result}`,
      ),
    tr(
      "지갑을 나눠도 결과가 같습니다",
      "Splitting the balance changes nothing",
      "ウォレットを分けても結果は同じです",
    ),
  );
}

// ---- Accounts --------------------------------------------------------------
function renderRows() {
  const rows = labels
    ? [...members.keys()]
        .sort((a, b) => members[b].power - members[a].power)
        .slice(0, 5)
    : [...members.keys()];
  $("rows").innerHTML =
    `<div class="member heads"><span>#</span><span>${tr("선택", "Vote", "選択")}</span><span>${
      labels ? "VP" : tr("잔액", "Balance", "残高")
    }</span><span>${labels ? "" : tr("위임", "Delegate", "委任")}</span><span>${tr("비중", "Share", "割合")}</span></div>` +
    rows
      .map((i, order) => {
        const m = members[i];
        const cells = labels
          ? `${token(m.choice)}<span>${fmt(m.power)}</span><span></span>`
          : `<select data-field="choice" aria-label="${tr(`계정 ${i + 1} 선택`, `Vote of account ${i + 1}`, `アカウント${i + 1}の選択`)}"></select
            ><input type="number" min="1" max="20000" value="${m.power}" aria-label="${tr(`계정 ${i + 1} 잔액`, `Balance of account ${i + 1}`, `アカウント${i + 1}の残高`)}"
            /><select data-field="delegate" aria-label="${tr(`계정 ${i + 1} 위임`, `Delegate of account ${i + 1}`, `アカウント${i + 1}の委任先`)}"></select>`;
        return `<div class="member" data-account="${i}"><span>${order + 1}</span>${cells}<span class="share"></span></div>`;
      })
      .join("");
  if (!labels) fillChoices();
}
function fillChoices() {
  members.forEach((m, i) => {
    const row = $("rows").querySelector(`[data-account="${i}"]`);
    const [choice, delegate] = row.querySelectorAll("select");
    const followed = follows(i) !== i;
    choice.replaceChildren(
      new Option("A", 0),
      new Option("B", 1),
      new Option(tr("불참", "Away", "不参加"), 2),
    );
    const { choice: cast } = members[follows(i)];
    choice.value = cast === "A" ? 0 : cast === "B" ? 1 : 2;
    choice.className = cast ?? "";
    // The vote of an account that delegates is the vote of its delegate.
    choice.disabled = followed;
    const trusted = members.some((_, j) => j !== i && follows(j) === i);
    delegate.replaceChildren(
      ...members.map((_, j) => {
        const option = new Option(j === i ? "–" : `→ ${j + 1}`, j);
        // One hop only: nobody delegates to an account that delegates.
        option.disabled = j !== i && follows(j) !== j;
        return option;
      }),
    );
    delegate.value = follows(i);
    delegate.disabled = trusted;
  });
}
function renderShares() {
  const r = results[rule];
  const weights = brought(r);
  for (const row of $("rows").querySelectorAll("[data-account]"))
    row.lastElementChild.textContent = percent(
      weights[row.dataset.account],
      r.total,
      1,
    );
  $("supply").textContent = labels
    ? tr(
        `${members.length}개 계정`,
        `${members.length} accounts`,
        `${members.length}アカウント`,
      )
    : tr("토큰 ", "Tokens ", "トークン ") +
      fmt(members.reduce((sum, m) => sum + m.power, 0));
}
function render() {
  const label = (id, ...words) => {
    $(id).textContent = $(id).dataset.label = tr(...words);
  };
  $("source").textContent = labels
    ? (fixture
        ? tr("합성 JSON 예시", "Synthetic JSON example", "合成JSONの例")
        : tr("가져온 표", "Imported votes", "取り込んだ票")) +
      ` · A\u00a0=\u00a0${labels[0]} · B\u00a0=\u00a0${labels[1]}`
    : tr(
        "가상 계정 다섯 개로 의결권을 계산하는 방식을 비교합니다.",
        "Five made-up accounts. Only the way a balance becomes votes changes.",
        "架空の5アカウントです。残高を票に換える規則だけが違います。",
      );
  label(
    "whaleLabel",
    "계정 1의 잔액",
    "Balance of account 1",
    "アカウント1の残高",
  );
  label(
    "walletsLabel",
    "계정 1의 지갑 수",
    "Wallets of account 1",
    "ウォレット数",
  );
  label("limit", "계정별 상한", "Cap per account", "アカウントごとの上限");
  label("threshold", "정족수 (%)", "Quorum (%)", "定足数 (%)");
  if (labels)
    label("ballots", "가장 큰 계정", "Largest accounts", "大きいアカウント");
  else label("ballots", "계정", "Accounts", "アカウント");
  if (labels)
    label(
      "tip",
      "투표한 계정만 있어 정족수와 위임은 계산하지 않습니다. 초기 상한은 평균 의결권(VP)에 가까운 값입니다.",
      "Only votes that were cast are included, so quorum and delegation do not apply. The cap starts near the average VP.",
      "投票したアカウントだけなので、定足数と委任は扱いません。上限は平均VPに近い値から始まります。",
    );
  else
    label(
      "tip",
      "위임한 표는 위임받은 계정의 선택을 따릅니다. 재위임은 할 수 없습니다.",
      "A delegated balance follows the vote of the chosen account, one step only.",
      "委任すると任せたアカウントの選択に従います。委任は1段階だけです。",
    );
  label("delegate", "위임 예시", "Delegation example", "委任の例");
  label("baseline", "기본 예시로", "First example", "最初の例に戻す");
  label(
    "copy",
    "현재 설정 링크 복사",
    "Copy link to this setup",
    "この設定のリンクをコピー",
  );
  $("copy").hidden = Boolean(labels);
  label(
    "importTitle",
    "Snapshot 투표로 비교하기",
    "Compare a Snapshot vote",
    "Snapshotの投票で比べる",
  );
  label(
    "help",
    "선택지가 두 개인 안건 하나의 투표 결과를 JSON 파일로 불러오세요. 파일은 이 브라우저에서만 처리합니다.",
    "Save the votes of one proposal with two choices as JSON and open the file. It is processed in this browser only.",
    "選択肢が2つの提案1件の投票をJSONで保存して開いてください。ファイルはこのブラウザ内だけで処理します。",
  );
  label("choose", "JSON 파일 선택", "Choose JSON file", "JSONファイルを選ぶ");
  label("fixture", "합성 JSON 예시", "Try synthetic JSON", "合成JSONの例");
  label(
    "queryTitle",
    "투표 결과 조회 쿼리",
    "Query for the JSON",
    "JSONを取得するクエリ",
  );
  label("copyQuery", "쿼리 복사", "Copy query", "クエリをコピー");
  label(
    "notes",
    "모스랜드의 실제 의결 규정이나 결과가 아닌 실험입니다. 계정 수는 사람 수와 다를 수 있습니다. 상한과 제곱근은 위임하기 전에 계정마다 계산합니다. 전체 의결권 중 실제로 행사한 비율로 정족수 충족 여부를 판단합니다. 동률이면 승자를 정하지 않습니다.",
    "This is an experiment, not a rule or result of an actual Mossland vote. Accounts are not people. Caps and square roots apply to each account before delegation. Quorum compares the voting power used with all voting power, and a tie has no winner.",
    "これは実験であり、Mosslandの実際の議決規定や結果ではありません。アカウント数と人数は一致しないことがあります。上限と平方根は委任の前にアカウントごとに計算します。定足数は全議決権のうち行使された割合で判断し、同数なら勝者を決めません。",
  );
  $("bars").setAttribute(
    "aria-label",
    tr("의결 규칙", "Voting rule", "議決の規則"),
  );
  $("holder").hidden = Boolean(labels);
  for (const id of ["wallets", "quorum"])
    $(id).parentElement.hidden = Boolean(labels);
  $("splitting").hidden = Boolean(labels);
  for (const id of Object.keys(settings)) $(id).value = settings[id];
  $("dial").max = niceValues.length - 1;
  showBalance();
  renderRows();
  update();
}
function showBalance(except) {
  if (labels) return;
  const { power } = members[0];
  $("dial").value = niceValues.findLastIndex((v) => v <= power);
  for (const field of [$("whale"), $("rows").querySelector("input")])
    if (field && field !== except) field.value = power;
}

// ---- Input -----------------------------------------------------------------
function invalid(field) {
  const bad = !field.value || !field.validity.valid;
  field.ariaInvalid = String(bad);
  $("error").textContent = "";
  if (bad)
    $("insight").textContent = tr(
      `${field.min}~${Number(field.max).toLocaleString("en-US")} 사이의 정수를 입력하세요. 직전에 입력한 유효한 값으로 계산합니다.`,
      `Use a whole number from ${field.min} to ${Number(field.max).toLocaleString("en-US")}. The last valid value is shown.`,
      `${field.min}〜${Number(field.max).toLocaleString("en-US")}の整数を入力してください。直前の値で計算しています。`,
    );
  return bad;
}
function changed() {
  update();
  site.remember(state());
}
$("dial").oninput = () => {
  members[0].power = niceValues[$("dial").value];
  showBalance();
  changed();
};
$("whale").oninput = () => {
  if (invalid($("whale"))) return;
  members[0].power = $("whale").valueAsNumber;
  showBalance($("whale"));
  changed();
};
for (const id of Object.keys(settings))
  $(id).oninput = () => {
    if (invalid($(id))) return;
    settings[id] = $(id).valueAsNumber;
    changed();
  };
$("rows").oninput = ({ target }) => {
  if (!target.matches("input") || invalid(target)) return;
  const i = Number(target.closest("[data-account]").dataset.account);
  members[i].power = target.valueAsNumber;
  if (!i) showBalance(target);
  changed();
};
$("rows").onchange = ({ target }) => {
  const { field } = target.dataset;
  if (!field) return;
  const m = members[target.closest("[data-account]").dataset.account];
  if (field === "choice") m.choice = ["A", "B", null][target.value];
  else m.delegate = Number(target.value);
  fillChoices();
  changed();
};
// A field left with something invalid returns to the value in use.
document.addEventListener("focusout", ({ target }) => {
  if (target.type !== "number" || target.ariaInvalid !== "true") return;
  target.ariaInvalid = "false";
  const row = target.closest("[data-account]");
  target.value =
    settings[target.id] ?? members[row ? row.dataset.account : 0].power;
  update();
});
$("bars").onclick = ({ target }) => {
  const button = target.closest("button");
  if (!button) return;
  rule = Number(button.dataset.rule);
  changed();
};
$("baseline").onclick = () => preset(false);
$("delegate").onclick = () => preset(true);
$("copy").onclick = () => site.copy($("copy"), state());
$("copyQuery").onclick = () =>
  site.copyText($("copyQuery"), $("query").textContent);
function loadVotes(data, synthetic) {
  const parsed = parseSnapshot(data);
  members = parsed.members;
  labels = parsed.labels;
  fixture = synthetic;
  const average = members.reduce((sum, m) => sum + m.power, 0) / members.length;
  settings.cap = Math.max(1, Number(average.toPrecision(1)));
  $("error").textContent = "";
  render();
  site.remember({});
  scrollTo({ top: 0 });
}
$("fixture").onclick = () =>
  loadVotes(
    {
      data: {
        votes: [1, 2, 2].map((choice, i) => ({
          choice,
          voter: "demo" + i,
          vp: i ? 25 : 75,
          proposal: {
            id: "demo",
            type: "single-choice",
            choices: ["For", "Against"],
          },
        })),
      },
    },
    true,
  );
$("file").onchange = async () => {
  const [file] = $("file").files;
  if (!file) return;
  try {
    if (file.size > 5000000) throw Error("Too large");
    loadVotes(JSON.parse(await file.text()), false);
  } catch {
    $("error").textContent = tr(
      "파일을 읽지 못했습니다. 선택지가 두 개인 안건인지, 중복 계정이 없는지 확인하세요. 최대 10,000표, 5MB까지 불러올 수 있습니다. 이전 결과는 그대로 유지됩니다.",
      "The file could not be read. Check that the proposal has two choices, no account appears twice, and it has at most 10,000 votes and 5 MB. The previous results are unchanged.",
      "ファイルを読み取れませんでした。選択肢が2つか、同じアカウントが重複していないか、1万票・5MB以下かを確認してください。前の結果はそのままです。",
    );
  } finally {
    $("file").value = "";
  }
};
site.onchange = () => {
  render();
  site.remember(state());
};
window.onhashchange = () => {
  site.read();
  open();
};
open();
