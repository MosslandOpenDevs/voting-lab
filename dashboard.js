const el = (id) => document.getElementById(id);
let en = location.hash === "#en",
  members,
  labels,
  fixture = false;
const tr = (ko, eng) => (en ? eng : ko);
const fmt = (n) => n.toLocaleString("en-US", { maximumSignificantDigits: 6 });
function preset(delegated = false) {
  labels = null;
  fixture = false;
  el("file").value = "";
  members = Array.from({ length: 5 }, (_, i) => ({
    power: i ? 100 : 10000,
    choice: i ? "B" : "A",
    delegate: delegated && i < 2 ? 2 : i,
  }));
  el("cap").value = 100;
  el("quorum").value = 50;
  render();
}
function render() {
  document.documentElement.lang = tr("ko", "en");
  el("back").href = en ? "index.html#en" : "index.html";
  const copy = {
    back: tr("← 순위 투표", "← Ranked ballots"),
    lang: tr("English", "한국어"),
    title: tr("누가 결정을 좌우할까요?", "Who controls the vote?"),
    chartTitle: tr("같은 표, 네 가지 규칙", "One electorate, four rules"),
    limit: tr("계정별 상한", "Cap per account"),
    threshold: tr("정족수 (%)", "Quorum (%)"),
    baseline: tr("초기화", "Reset"),
    delegate: tr("위임 예시", "Delegate example"),
    tip: labels
      ? tr(
          "참여자만 포함하므로 정족수와 위임은 비활성화됩니다.",
          "Only cast votes are available. Quorum and delegation are disabled.",
        )
      : tr(
          "계정 1의 잔액을 움직여 보세요. 위임하면 본인의 선택 대신 수임자의 선택을 따릅니다. 미참여로 설정해 정족수를 실험하세요.",
          "Move account 1’s balance. Delegation follows the recipient’s choice. Set a choice to inactive to test quorum.",
        ),
    ballots: tr(
      "계정 · 잔액 · 선택 · 위임 대상",
      "Account · Balance · Choice · Delegate",
    ),
    importTitle: tr("Snapshot 투표 가져오기", "Import Snapshot votes"),
    help: tr(
      "단일 제안 · 양자택일 · Hub GraphQL JSON (최대 5 MB, 10,000표). README의 쿼리를 사용하세요.",
      "One binary single-choice proposal. Use the Hub GraphQL JSON query in the README. Up to 5 MB and 10,000 votes.",
    ),
    fixture: tr("합성 JSON 예시", "Try synthetic JSON"),
    privacy: tr(
      "로컬에서만 처리합니다. VP는 토큰 잔액과 다를 수 있습니다. 일부 표만 가져오면 해당 표만 비교합니다.",
      "Processed locally. VP may differ from token balances. Results describe only the supplied rows.",
    ),
    key: tr(
      "보라 A · 민트 B · 회색 미참여. 최대 비중은 위임 후 한 계정이 행사할 수 있는 권한입니다. 동률은 승자를 정하지 않습니다.",
      "Purple A · Mint B · Gray inactive. Largest share measures control after delegation. Ties have no winner.",
    ),
  };
  for (const [id, value] of Object.entries(copy)) el(id).textContent = value;
  el("source").textContent = labels
    ? (fixture
        ? tr("합성 예시", "Synthetic example")
        : tr("가져온 표", "Imported votes")) +
      " · " +
      members.length +
      " · A = " +
      labels[0] +
      " · B = " +
      labels[1] +
      " · VP"
    : tr(
        "합성 실험 · 5개 계정 · 가상 토큰",
        "Synthetic experiment · 5 accounts · simulated tokens",
      );
  el("editor").hidden = !!labels;
  for (const id of ["whale", "whaleLabel", "threshold", "quorum"])
    el(id).hidden = !!labels;
  el("rows").replaceChildren();
  if (!labels) {
    el("whale").value = members[0].power;
    members.forEach((m, i) => {
      const row = document.createElement("div");
      row.className = "member";
      row.textContent = "#" + (i + 1);
      const input = document.createElement("input");
      input.type = "number";
      input.min = 1;
      input.max = 20000;
      input.value = m.power;
      input.setAttribute("aria-label", tr("잔액 ", "Balance ") + (i + 1));
      input.oninput = () => {
        if (input.validity.valid && input.value) {
          m.power = input.valueAsNumber;
          if (!i) el("whale").value = m.power;
        }
        update();
      };
      row.append(input);
      for (const field of ["choice", "delegate"]) {
        const select = document.createElement("select");
        select.setAttribute(
          "aria-label",
          (field === "choice"
            ? tr("선택 ", "Choice ")
            : tr("위임 ", "Delegate ")) +
            (i + 1),
        );
        const options =
          field === "choice"
            ? ["A", "B", tr("미참여", "Inactive")]
            : members.map((_, j) =>
                j === i ? tr("직접", "Self") : "#" + (j + 1),
              );
        options.forEach((v, j) => select.add(new Option(v, j)));
        select.selectedIndex =
          field === "choice"
            ? m.choice === null
              ? 2
              : m.choice === "A"
                ? 0
                : 1
            : m.delegate;
        select.onchange = () => {
          m[field] =
            field === "choice"
              ? ["A", "B", null][select.selectedIndex]
              : select.selectedIndex;
          update();
        };
        row.append(select);
      }
      el("rows").append(row);
    });
  }
  update();
}
function showInvalidResult() {
  el("insight").textContent = "";
  el("bars").textContent = el("error").textContent;
}
function update() {
  el("bars").replaceChildren();
  el("insight").textContent = "";
  el("error").textContent = "";
  el("whaleLabel").textContent =
    tr("계정 1 잔액 · ", "Account 1 balance · ") + fmt(members[0].power);
  const inputs = [
    el("cap"),
    ...(labels
      ? []
      : [el("quorum"), ...document.querySelectorAll(".member input")]),
  ];
  if (inputs.some((i) => !i.value || !i.validity.valid)) {
    el("error").textContent = tr(
      "잔액 1~20,000, 상한 1~10¹⁵, 정족수 0~100의 정수를 입력하세요.",
      "Use integer balances 1–20,000, cap 1–10¹⁵ and quorum 0–100.",
    );
    return showInvalidResult();
  }
  let results;
  try {
    results = simulate(
      members,
      el("cap").valueAsNumber,
      labels ? 0 : el("quorum").valueAsNumber,
      !labels,
    );
  } catch {
    el("error").textContent = tr(
      "연쇄·순환 위임은 지원하지 않습니다. 직접 투표하는 계정에 위임하세요.",
      "Delegate only to a self-voting account. Chains and cycles are unsupported.",
    );
    return showInvalidResult();
  }
  const share = (r) => (r.total ? r.largest.toFixed(1) + "%" : "—");
  el("insight").textContent =
    tr("최대 의결권 · ", "Largest share · ") +
    (labels ? "VP" : tr("토큰", "Tokens")) +
    " " +
    share(results[1]) +
    tr(" → 상한 적용 ", " → Capped ") +
    share(results[3]);
  const rules = [
    tr("계정당 한 표", "Equal accounts"),
    labels ? "Snapshot VP" : tr("토큰 비례", "Token weight"),
    tr("제곱근", "Square root"),
    tr("상한 적용", "Capped"),
  ];
  results.forEach(({ A, B, total, turnout, winner, largest }, i) => {
    const row = document.createElement("div");
    const status =
      {
        none: tr("투표 없음", "No votes"),
        quorum: tr("정족수 미달", "No quorum"),
        tie: tr("동률", "Tie"),
      }[winner] || winner + tr(" 우세", " leads");
    row.innerHTML =
      '<div class="summary"><strong></strong><b></b></div><div class="track"><span></span><span></span></div><small></small>';
    row.querySelector("strong").textContent = rules[i];
    row.querySelector("b").textContent = status;
    row
      .querySelectorAll("span")
      .forEach(
        (bar, j) =>
          (bar.style.width = (total ? (100 * [A, B][j]) / total : 0) + "%"),
      );
    row.querySelector("small").textContent =
      "A " +
      fmt(A) +
      " · B " +
      fmt(B) +
      (turnout === null
        ? ""
        : tr(" · 참여 ", " · Turnout ") + fmt(turnout) + "%") +
      tr(" · 최대 ", " · Largest ") +
      fmt(largest) +
      "%";
    el("bars").append(row);
  });
}
el("whale").oninput = () => {
  members[0].power = el("whale").valueAsNumber;
  document.querySelector(".member input").value = members[0].power;
  update();
};
el("cap").oninput = el("quorum").oninput = update;
el("lang").onclick = () => {
  en = !en;
  render();
};
el("baseline").onclick = () => preset();
el("delegate").onclick = () => preset(true);
function loadVotes(data, synthetic) {
  const parsed = parseSnapshot(data);
  members = parsed.members;
  labels = parsed.labels;
  fixture = synthetic;
  el("cap").value = 100;
  render();
}
el("fixture").onclick = () =>
  loadVotes(
    {
      data: {
        votes: [1, 2, 2].map((choice, i) => ({
          choice,
          voter: "demo" + i,
          vp: i ? 25 : 75,
          proposal: { id: "demo", type: "single-choice", choices: ["A", "B"] },
        })),
      },
    },
    true,
  );
el("file").onchange = async () => {
  const file = el("file").files[0];
  if (!file) return;
  try {
    if (file.size > 5000000) throw Error();
    loadVotes(JSON.parse(await file.text()), false);
  } catch {
    el("error").textContent = tr(
      "가져오기 실패 · 파일 형식, 중복 투표와 크기를 확인하세요. 이전 결과를 유지합니다.",
      "Import failed. Check format, duplicate voters and size. Previous results retained.",
    );
  } finally {
    el("file").value = "";
  }
};
preset();
