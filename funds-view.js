"use strict";
(() => {
  const $ = (id) => document.getElementById(id),
    { names, projects, compare } = funds;
  const params = new URLSearchParams(location.search),
    hash = new URLSearchParams(location.hash.slice(1));
  const supported = ["ko", "en", "ja"];
  const read = (k) => hash.get(k) ?? params.get(k);
  let lang =
    [read("lang"), ...navigator.languages.map((l) => l.slice(0, 2))].find((l) =>
      supported.includes(l),
    ) || "en";
  const t = (ko, en, ja) => ({ ko, en, ja })[lang],
    fmt = (n) => n.toLocaleString("en-US");
  const init = [2, 1, 3, 4];
  let weights = (read("w") || "").split(",").map(Number);
  if (
    weights.length !== 4 ||
    !weights.every((n) => Number.isInteger(n) && n >= 0 && n <= 10)
  )
    weights = init.slice();
  const amount = Number(read("budget"));
  let budget =
    Number.isInteger(amount) && amount >= 1 && amount <= 1000000
      ? amount
      : 1000;
  $("tools").checked = read("tools") !== "0";
  $("indirect").checked = read("indirect") !== "0";
  $("budget").value = budget;
  function remember() {
    const state = new URLSearchParams({
      lang,
      budget,
      tools: +$("tools").checked,
      indirect: +$("indirect").checked,
      w: weights.join(","),
    });
    history.replaceState(null, "", "#" + state);
  }
  const full = funds.matrix();
  function language() {
    document.documentElement.lang = lang;
    $("language").value = lang;
    $("otherPlan").href = "milestone.html?lang=" + lang;
    $("otherPlan").textContent = t(
      "선정한 뒤에는 언제 지급할까요? →",
      "When should a grant be paid? →",
      "採択後、いつ支払う？ →",
    );
    $("language").setAttribute("aria-label", t("언어", "Language", "言語"));
    $("home").href = "index.html#" + lang;
    $("title").textContent = t(
      "공용 소프트웨어에 후원금을 어떻게 나눌까요?",
      "How should shared software be funded?",
      "共通ソフトウェアに支援をどう配る？",
    );
    document.title = $("title").textContent + " · Mossland Voting Lab";
    $("guide").textContent = t(
      "세 프로젝트의 패키지 기록을 바탕으로 가상 MOC를 나눕니다. 개발 도구를 빼거나 우선순위를 바꿔 보세요. 실제 투표나 송금은 없습니다.",
      "Allocate simulated MOC using three project lockfiles. Try excluding developer tools or changing priorities. No real votes or transfers.",
      "3つのプロジェクトの依存記録を使い、仮のMOCを配ります。開発ツールを外したり優先度を変えたりしてください。実際の投票や送金はありません。",
    );
    $("budgetLabel").textContent = t(
      "가상 예산 · MOC",
      "Simulated budget · MOC",
      "仮の予算 · MOC",
    );
    $("toolsLabel").textContent = t(
      "개발 도구 포함",
      "Include developer tools",
      "開発ツールを含める",
    );
    $("indirectLabel").textContent = t(
      "간접 의존성 포함",
      "Include indirect dependencies",
      "間接依存を含める",
    );
    $("reset").textContent = t("초기화", "Reset", "リセット");
    $("allocation").textContent = t(
      "같은 예산, 세 가지 배분 기준",
      "One budget, three allocation rules",
      "同じ予算を3つのルールで配分",
    );
    $("tie").textContent = t(
      "1,001 MOC로 동점 실험",
      "Try a tie with 1,001 MOC",
      "1,001 MOCで同点を試す",
    );
    $("mapTitle").textContent = t(
      "어느 프로젝트에 연결되어 있나요?",
      "Which projects depend on each package?",
      "どのプロジェクトが利用している？",
    );
    $("mapHelp").textContent = t(
      "프로젝트 하나당 한 번만 셉니다. 직접 연결은 ●, 다른 패키지를 거치는 연결은 ↳로 표시합니다. 취소선이 그어진 항목은 이번 계산에서 제외됩니다.",
      "Each project counts once. ● direct · ↳ via another package. Crossed-out entries are excluded.",
      "1プロジェクトにつき1回数えます。● 直接、↳ 他のパッケージ経由。取り消し線は集計対象外です。",
    );
    $("impact").textContent = t(
      "개발 도구를 넣으면 얼마나 달라질까요?",
      "What changes when tools are included?",
      "開発ツールを含めるとどう変わる？",
    );
    $("impactHelp").textContent = t(
      "프로젝트 수에 따라 나눈 가상 MOC입니다. 간접 의존성 설정은 유지합니다.",
      "Simulated MOC by project count. The indirect-dependency setting stays fixed.",
      "プロジェクト数による仮のMOC配分です。間接依存の設定は固定します。",
    );
    $("limits").textContent = t(
      "근거는 세 npm 잠금 파일에 기록된 의존 관계입니다. 실행 빈도, 이용자 수, 유지관리 비용이나 후원 자격은 알 수 없습니다. 수동 가중치는 예시이며 실제 표가 아닙니다.",
      "Three npm lockfiles describe dependencies, not runtime frequency, audience size, maintenance costs or funding eligibility. Manual weights are hypothetical.",
      "3件のnpmロックファイルに基づきます。実行頻度、利用者数、保守費用、支援資格は分かりません。手動の重みは架空です。",
    );
    $("weights").innerHTML =
      `<h3>${t("나의 우선순위 · 0~10", "My priorities · 0–10", "優先度 · 0〜10")}</h3>` +
      names
        .map(
          (n, i) =>
            `<label data-i="${i}">${n}<output for="w${i}" id="v${i}"></output><input type="range" id="w${i}" min="0" max="10" value="${weights[i]}"></label>`,
        )
        .join("");
    $("weights")
      .querySelectorAll("input")
      .forEach(
        (el, i) =>
          (el.oninput = () => {
            weights[i] = el.valueAsNumber;
            draw();
          }),
      );
    draw();
  }
  function draw() {
    const tools = $("tools").checked,
      indirect = $("indirect").checked;
    const valid = $("budget").validity.valid;
    $("error").textContent = valid
      ? ""
      : t(
          "1부터 1,000,000까지 정수를 입력하세요. 직전 예산을 표시합니다.",
          "Enter a whole number from 1 to 1,000,000. Showing the previous budget.",
          "1〜1,000,000の整数を入力してください。直前の予算を表示しています。",
        );
    $("budget").setAttribute("aria-invalid", String(!valid));
    if (valid) budget = $("budget").valueAsNumber;
    const { methods, counts, rows, fallback } = compare(
      budget,
      weights,
      tools,
      indirect,
    );
    const labels = [
      t("동일 배분", "Equal", "均等"),
      t("프로젝트 수", "Projects", "利用数"),
      t("내 가중치", "My weights", "優先度"),
    ];
    const off = t("제외", "Excluded", "対象外");
    $("bars").innerHTML =
      `<div class="line labels"><span>${t("패키지", "Package", "パッケージ")}</span>${labels.map((l) => `<b>${l}</b>`).join("")}</div>` +
      names
        .map((n, i) => {
          const active = counts[i] > 0;
          $("w" + i).disabled = !active;
          $("v" + i).textContent = active ? weights[i] : off;
          return `<div class="line package ${active ? "" : "off"}"><strong>${n}<small>${active ? t(counts[i] + "곳", counts[i] + " project" + (counts[i] === 1 ? "" : "s"), counts[i] + "件") : off}</small></strong>${methods.map((m, j) => `<div class="score c${j}"><span class="sr">${labels[j]} </span>${fmt(m.points[i])}<div class="track"><i style="width:${(100 * m.points[i]) / budget}%"></i></div></div>`).join("")}</div>`;
        })
        .join("") +
      `<div class="line sum"><b>Σ MOC</b>${methods.map((m) => `<b>${fmt(m.points.reduce((a, b) => a + b, 0))}</b>`).join("")}</div>`;
    const peak = Math.max(...methods[2].points),
      leaders = names.filter((n, i) => methods[2].points[i] === peak);
    $("insight").textContent = fallback
      ? t(
          "대상 패키지의 가중치가 모두 0이라 동일하게 나눴습니다.",
          "All eligible weights are zero. Equal allocation applies.",
          "対象の重みがすべて0のため均等配分です。",
        )
      : t(
          "내 가중치로 가장 많이 받는 패키지",
          "Highest allocation by my weights",
          "優先度配分の最多額",
        ) +
        " · " +
        leaders.join(", ") +
        " · " +
        fmt(peak) +
        " MOC (" +
        ((100 * peak) / budget).toFixed(1) +
        "%)";
    $("rounding").textContent = t(
      "소수점을 버린 뒤 남은 1 MOC씩은 소수 부분이 큰 순서로 나눕니다. 동점이면 패키지 이름의 문자 코드순입니다.",
      "After rounding down, each remaining MOC goes to the largest fractions first. Ties use package-name code order.",
      "切り捨てた残りは小数部分が大きい順に1 MOCずつ配ります。同点はパッケージ名の文字コード順です。",
    );
    methods.forEach((m, j) => {
      if (m.bonus.length)
        $("rounding").textContent +=
          "\n" +
          labels[j] +
          (m.tied ? t(" · 동점", " · tie", " · 同点") : "") +
          " +1 → " +
          m.bonus.map((i) => names[i]).join(", ");
    });
    $("matrix").innerHTML = projects
      .map(
        (p, j) =>
          `<article><h3>${p}</h3>${names
            .map((n, i) => {
              const source = full[i][j];
              return source
                ? `<p class="${rows[i][j] ? "" : "off"}">${source.path.length === 1 ? "●" : "↳"} ${n} <small>${source.version} · ${source.scope === "tools" ? t("개발", "Dev", "開発") : t("일반", "Runtime", "通常")}${rows[i][j] ? "" : " · " + off}</small></p>`
                : "";
            })
            .join("")}</article>`,
      )
      .join("");
    $("path").textContent =
      "Parallel Cities → playwright → playwright-core · " +
      t(
        "간접 연결입니다. Voting Lab은 playwright-core를 직접 지정합니다. 현재 집계는 " +
          counts[2] +
          "곳입니다.",
        "This path is indirect. Voting Lab declares playwright-core directly. Projects counted: " +
          counts[2] +
          ".",
        "間接依存です。Voting Labはplaywright-coreを直接指定しています。現在の集計は" +
          counts[2] +
          "件です。",
      );
    const before = compare(budget, weights, false, indirect).methods[1].points,
      after = compare(budget, weights, true, indirect).methods[1].points;
    $("changes").innerHTML =
      `<div class="line labels"><span>MOC</span><b>${t("도구 제외", "Without", "除外")}</b><b>${t("포함", "With", "含む")}</b><b>${t("변화", "Change", "差")}</b></div>` +
      names
        .map((n, i) => {
          const diff = after[i] - before[i];
          return `<div class="line package"><strong>${n}</strong><span>${fmt(before[i])}</span><span>${fmt(after[i])}</span><b class="${diff < 0 ? "loss" : "gain"}">${diff > 0 ? "+" : ""}${fmt(diff)}</b></div>`;
        })
        .join("");
    remember();
  }
  $("language").onchange = (e) => {
    lang = e.target.value;
    language();
  };
  $("tools").onchange = $("indirect").onchange = $("budget").oninput = draw;
  function restart(tie) {
    $("tools").checked = $("indirect").checked = true;
    $("budget").value = tie ? 1001 : 1000;
    weights = init.map((w) => (tie ? 1 : w));
    language();
  }
  $("reset").onclick = () => restart(false);
  $("tie").onclick = () => restart(true);
  language();
})();
