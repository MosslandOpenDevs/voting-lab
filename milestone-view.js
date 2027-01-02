"use strict";
(() => {
  const $ = (id) => document.getElementById(id),
    { budget, amounts, cases, simulate } = milestone;
  const query = new URLSearchParams(location.search),
    fragment = new URLSearchParams(location.hash.slice(1));
  const read = (k) => fragment.get(k) ?? query.get(k);
  let lang =
    [read("lang"), ...navigator.languages.map((v) => v.slice(0, 2))].find((v) =>
      ["ko", "en", "ja"].includes(v),
    ) || "en";
  let example = Object.hasOwn(cases, read("case")) ? read("case") : "missing";
  let day = /^(?:[0-9]|1[0-2])$/.test(read("day")) ? Number(read("day")) : 5;
  let timer = null,
    frames,
    stages,
    reasons;
  const t = (ko, en, ja) => ({ ko, en, ja })[lang],
    num = (x) => x.toLocaleString("en-US");
  const date = (d) => t(d + "일차", "Day " + d, d + "日目");
  const action = (e) =>
    !e
      ? t("가상 과제 채택", "Mock task adopted", "架空の課題を採択")
      : stages[e.stage] +
        " · " +
        (e.type === "report"
          ? t("보고", "Report", "報告")
          : t("검토", "Review", "審査"));
  const actor = (e) =>
    e.actor === "maker"
      ? t("개발자", "Builder", "開発者")
      : t("별도 검토자", "Reviewer", "別の審査者");
  const bad = (f) => !["adopted", "approved", "submitted"].includes(f.status);
  let from=5,until=6,cursor=6,rangeTimer=null;
  const rangeDays=Array.from({length:13},(_,i)=>i);
  function timing(){
    $("timingTitle").textContent=t("같은 납품, 다른 증빙 일정","Same delivery, different evidence timelines","同じ納品、異なる証拠の到着時期");
    $("timingNote").textContent=t("위 사례와 별개로 모두 2·5·10일차에 납품합니다. 독립 재현 350 MOC의 처리 시점만 바꿉니다.","Separate comparison. All deliver on days 2, 5 and 10. Only the timing of the 350 MOC reproduction check varies.","上の例とは別に、すべて2・5・10日目に納品します。独立再現の350 MOCの処理時期だけを変えます。");
    $("startLabel").textContent=t("시작","From","開始");
    $("endLabel").textContent=t("끝","To","終了");
    $("timingKey").textContent=t("왼쪽부터 지급, 빗금은 증빙 접수 후 검토·이의 처리 중인 보류액, 나머지는 증빙 미접수액입니다. 합계는 항상 1,000 MOC입니다.","Left to right: paid, hatched funds held for review or dispute, then funds without evidence. Total: 1,000 MOC.","左から支払済み、斜線は審査・異議処理中の保留額、残りは証拠未着分です。合計は1,000 MOCです。");
    for(const id of ["from","until"])$(id).replaceChildren(...rangeDays.map(d=>new Option(date(d),d)));
    $("timingRows").replaceChildren(...[t("정상 검토","On time","通常審査"),t("증빙 지연","Late evidence","証拠の遅延"),t("이의 제기","Dispute","異議申立て")].map((title,i)=>{
      const el=document.createElement("article");el.className="schedule";
      const note=[t("5일차 접수 · 6일차 승인","Filed 5 · approved 6","5日目受付・6日目承認"),t("7일차 접수 · 8일차 승인","Filed 7 · approved 8","7日目受付・8日目承認"),t("6일차 이의 · 9일차 해소 및 승인","Disputed 6 · cleared and approved 9","6日目異議・9日目解決と承認")][i];
      el.innerHTML=`<h3>${title}</h3><p>${note}</p><div class="stack" aria-hidden="true"><i></i><i></i><i></i></div><div class="breakdown"></div><strong></strong>`;return el;
    }));
    showRange();
  }
  function showRange(){
    const start=milestone.balances(from),now=milestone.balances(cursor);
    $("from").value=from;$("until").value=until;
    $("runRange").textContent=rangeTimer?t("정지","Stop","停止"):t("구간 재생","Play interval","区間再生");
    const status={checking:t("검토 중","In review","審査中"),late:t("재현 증빙 미도착","Awaiting evidence","再現証拠が未着"),disputed:t("이의 처리 중","Disputed","異議処理中"),accepted:t("재현 승인","Reproduction approved","再現承認"),resolved:t("이의 해소 · 승인","Resolved · approved","解決・承認"),done:t("지급 완료","Fully paid","支払完了"),waiting:t("다음 증빙 대기","Awaiting next report","次の証拠待ち")};
    const labels=[t("지급","Paid","支払済み"),t("보류","Held","保留"),t("미확인","Unverified","未確認")];
    now.forEach((r,i)=>{
      const el=$("timingRows").children[i];
      el.querySelector(".breakdown").innerHTML=`<span>MOC</span><b>${date(from)}</b><b>${date(cursor)}</b>`+["paid","held","unknown"].map((key,j)=>{
        el.querySelectorAll("i")[j].style.width=r[key]/10+"%";
        return `<span>${labels[j]}</span><span>${num(start[i][key])}</span><b>${num(r[key])}</b>`;
      }).join("");
      el.querySelector("strong").textContent=status[r.reason];
    });
    $("timingResult").textContent=date(cursor)+" · "+t("정상 일정 대비 미지급 차이","Payment shortfall vs on time","通常時との差額")+" · "+t("증빙 지연 ","Late ","遅延 ")+(now[0].paid-now[1].paid)+" MOC · "+t("이의 제기 ","Dispute ","異議 ")+(now[0].paid-now[2].paid)+" MOC";
  }
  function haltRange(){clearInterval(rangeTimer);rangeTimer=null;showRange()}
  $("from").onchange=()=>{from=+$("from").value;until=Math.max(from,until);cursor=until;haltRange()};
  $("until").onchange=()=>{until=+$("until").value;from=Math.min(from,until);cursor=until;haltRange()};
  $("runRange").onclick=()=>{
    if(rangeTimer)return haltRange();
    seek(day);cursor=from;
    if(from<until)rangeTimer=setInterval(()=>{cursor++;if(cursor===until)haltRange();else showRange()},1400);
    showRange();
  };
  function init() {
    clearInterval(rangeTimer);rangeTimer=null;timing();
    document.documentElement.lang = lang;
    $("language").value = lang;
    $("otherPlan").href = "funds.html?lang=" + lang;
    $("otherPlan").textContent = t(
      "← 오픈소스 지원금 배분",
      "← Funding shared software",
      "← 支援配分に戻る",
    );
    $("language").setAttribute("aria-label", t("언어", "Language", "言語"));
    $("home").href = "index.html#" + lang;
    $("heading").textContent = t(
      "과제 채택 직후, 전액을 지급할까요?",
      "Pay in full when a task is adopted?",
      "課題の採択直後に全額を支払う？",
    );
    document.title = $("heading").textContent + " · Voting Lab";
    $("guide").textContent = t(
      "오픈소스 과제에 가상 1,000 MOC를 배정했습니다. 재생을 눌러 증거가 빠졌을 때 어디서 지급이 멈추는지 확인하세요. 실제 DAO 결정이나 송금은 없습니다.",
      "A simulated 1,000 MOC funds an open-source task. Press Play to see where missing evidence stops payment. No real DAO decision or transfer.",
      "架空のオープンソース課題に仮の1,000 MOCを配分します。再生して証拠が不足したときの停止箇所を確認できます。実際のDAO決定や送金はありません。",
    );
    $("scenarioLabel").textContent = t("모의 기록", "Scenario", "模擬記録");
    const labels = {
      complete: t("정상 완료", "All checks pass", "正常に完了"),
      missing: t("중간 증거 누락", "Missing evidence", "途中の証拠不足"),
      duplicate: t(
        "중복 보고와 재승인",
        "Repeated report and approval",
        "報告と承認の重複",
      ),
      repair: t(
        "증거 보완 후 재검토",
        "Correct and review",
        "証拠を補って再審査",
      ),
      self: t("개발자가 직접 검토", "Self-review", "自己審査"),
      limit: t("예산 1 MOC 초과", "Over budget by 1 MOC", "予算を1 MOC超過"),
    };
    $("scenario").replaceChildren(
      ...Object.keys(cases).map((k) => new Option(labels[k], k)),
    );
    $("scenario").value = example;
    stages = [
      t("기능 구현", "Implementation", "機能実装"),
      t("독립 재현", "Independent reproduction", "独立した再現"),
      t("유지관리", "Maintenance", "保守"),
    ];
    reasons = {
      adopted: t(
        "일괄 방식은 지금 전액을 지급합니다. 단계별 방식은 검토를 기다립니다.",
        "Upfront pays in full now. Staged payments wait for review.",
        "一括では全額を支払い、段階払いでは審査を待ちます。",
      ),
      submitted: t(
        "증거 접수 · 별도 검토자가 확인할 때까지 보류",
        "Evidence submitted. Waiting for an independent reviewer.",
        "証拠を受領。別の審査者の確認待ちです。",
      ),
      approved: t(
        "검토 완료 · 단계별 지급 승인",
        "Review passed. Stage released.",
        "審査完了。段階分を支払いました。",
      ),
      missing: t(
        "증거 누락 · 보완한 보고서를 새로 제출해야 합니다.",
        "Missing evidence. Submit a corrected report with a new ID.",
        "証拠不足。新しい報告番号で再提出が必要です。",
      ),
      unmatched: t(
        "검토할 수 있는 보고서가 없습니다.",
        "No matching report with evidence.",
        "証拠のある報告が見つかりません。",
      ),
      self: t(
        "자기 검토 거절 · 다른 검토자가 필요합니다.",
        "Self-review rejected. A different reviewer is required.",
        "自己審査を拒否。別の審査者が必要です。",
      ),
      duplicate: t(
        "중복 기록 무시 · 추가 지급 없음",
        "Duplicate ignored. No additional payment.",
        "重複を無視。追加支払いはありません。",
      ),
      order: t(
        "이전 단계가 끝나지 않아 진행할 수 없습니다.",
        "An earlier stage is unfinished.",
        "前の段階が完了していません。",
      ),
      limit: t(
        "251 MOC 요청 거절 · 남은 한도는 250 MOC입니다.",
        "251 MOC rejected. Only 250 MOC remain.",
        "251 MOCの申請を拒否。残りは250 MOCです。",
      ),
    };
    $("restart").textContent = t("처음부터", "Restart", "最初から");
    $("prev").textContent = t("이전", "Back", "前へ");
    $("next").textContent = t("다음", "Next", "次へ");
    $("finish").textContent = t("마지막", "End", "最後へ");
    $("time").setAttribute(
      "aria-label",
      t("모의 날짜", "Simulated day", "仮の日付"),
    );
    $("flowTitle").textContent = t(
      "단계별 지급 조건",
      "Stage checks",
      "段階ごとの条件",
    );
    $("logTitle").textContent = t(
      "기록 선택 · 해당 시점으로 이동",
      "Select a record to revisit it",
      "記録を選んで移動",
    );
    $("limits").textContent = t(
      "날짜·성과·검토자·MOC는 모두 가정입니다. 보고서에 증거가 있다는 표시와 검토 역할만 확인하며 실제 신원이나 코드 품질은 검증하지 않습니다. 일괄 지급은 환수하지 않고, 미지급액은 그대로 남깁니다.",
      "Dates, work, reviewers and MOC are simulated. The model checks evidence flags and roles, not identity or software quality. Upfront payments have no clawback. Unreleased funds stay reserved.",
      "日付、成果、審査者、MOCはすべて仮定です。証拠の有無と役割だけを判定し、実際の本人確認や品質検証は行いません。一括分は回収せず、未払い分は留保します。",
    );
    frames = simulate(cases[example]);
    $("events").replaceChildren(
      ...frames.map((f) => {
        const b = document.createElement("button");
        b.onclick = () => {
          seek(f.day);
          $("status").scrollIntoView({ block: "nearest" });
        };
        b.innerHTML = `<b>${date(f.day)}</b><span>${action(f.event)}${f.event ? " · " + actor(f.event) + " / " + f.event.id : ""}</span><strong>${f.delta ? "+" + f.delta : bad(f) ? "×" : "—"}</strong><small>${reasons[f.status]}</small>`;
        b.className = bad(f) ? "failed" : "";
        return b;
      }),
    );
    draw();
  }
  function plot(current) {
    const x = (d) => 62 + d * 35,
      y = (n) => 172 - n * 0.14;
    let path = "M62 172";
    for (const f of frames)
      if (f.day <= day) path += " H" + x(f.day) + " V" + y(f.paid);
    path += " H" + x(day);
    const label = t(
      "누적 지급액 · MOC",
      "Cumulative MOC paid",
      "累計支払額 · MOC",
    );
    $("chart").innerHTML =
      `<svg role="img" aria-label="${label} · ${date(day)} · 1,000 / ${current.paid}" viewBox="0 0 510 212">
 <text x="6" y="17">${label}</text>
 ${[0, 500, 1000].map((n) => `<line x1="62" x2="482" y1="${y(n)}" y2="${y(n)}" class="grid"/><text x="52" y="${y(n) + 6}" text-anchor="end">${num(n)}</text>`).join("")}
 ${[0, 3, 6, 9, 12].map((d) => `<text x="${x(d)}" y="200" text-anchor="middle">${d}</text>`).join("")}
 <path class="area" d="${path} V172 H62 Z"/>
 <path class="lump" d="M62 32 H${x(day)}"/><path class="staged" d="${path}"/>
 <line class="cursor" x1="${x(day)}" x2="${x(day)}" y1="23" y2="178"/>
 <rect x="${x(day) - 6}" y="26" width="12" height="12" class="mark"/>
 <circle cx="${x(day)}" cy="${y(current.paid)}" r="6" class="dot"/>
 </svg>`;
  }
  function draw() {
    const current = frames.filter((f) => f.day <= day).at(-1);
    $("date").textContent = date(day);
    $("time").value = day;
    $("time").setAttribute("aria-valuetext", date(day));
    $("prev").disabled = day === 0;
    $("next").disabled = $("finish").disabled = day === 12;
    $("play").textContent = timer
      ? t("일시 정지", "Pause", "一時停止")
      : t("재생", "Play", "再生");
    $("figures").innerHTML =
      `<div>■ ${t("일괄 지급", "Upfront", "一括払い")}<b>1,000</b></div><div>● ${t("단계별 지급", "Staged", "段階払い")}<b>${num(current.paid)}</b></div>`;
    plot(current);
    $("status").className = bad(current) ? "failed" : "";
    $("status").innerHTML =
      `<b>${date(current.day)} · ${action(current.event)}${current.delta ? " +" + current.delta + " MOC" : ""}</b><p>${reasons[current.status]}</p>`;
    const blocker = frames
      .filter(
        (f) =>
          f.day <= day &&
          f.event?.stage === current.next &&
          ["missing", "self", "limit"].includes(f.status),
      )
      .at(-1);
    const reason =
      blocker && (!current.pending || blocker.event.id === current.pending)
        ? blocker.status
        : "";
    if (
      $("flow").dataset.stage !==
      [lang, current.next, current.pending, reason].join("-")
    ) {
      $("flow").dataset.stage = [
        lang,
        current.next,
        current.pending,
        reason,
      ].join("-");
      $("flow").innerHTML = stages
        .map((s, i) => {
          const done = i < current.next,
            active = i === current.next;
          const state = done
            ? t("지급 완료", "Paid", "支払済み")
            : !active
              ? t("대기", "Queued", "順番待ち")
              : reason === "self"
                ? t("자기 검토 거절", "Self-review rejected", "自己審査を拒否")
                : reason === "limit"
                  ? t("지급 한도 초과", "Limit exceeded", "上限超過")
                  : reason === "missing"
                    ? t("증거 누락", "Missing evidence", "証拠不足")
                    : current.pending
                      ? t("검토 필요", "Needs review", "審査待ち")
                      : t("증거 필요", "Needs evidence", "証拠待ち");
          return `<div class="stage ${done ? "done" : active ? "active" : ""}"><b>${done ? "✓" : i + 1}</b><span>${s}<small>${state}</small></span><strong>${amounts[i]}</strong></div>`;
        })
        .join("");
    }
    if (!$("balance").childElementCount)
      $("balance").innerHTML =
        '<p><span></span><b></b></p><div class="rail"><i></i></div><small></small>';
    $("balance").querySelector("span").textContent = t(
      "미지급",
      "Reserved",
      "未払い",
    );
    $("balance").querySelector("b").textContent =
      num(current.remaining) + " MOC";
    $("balance").querySelector("small").textContent =
      t("지급액 + 미지급액", "Paid + reserved", "支払済み + 未払い") +
      " · " +
      num(current.paid) +
      " + " +
      num(current.remaining) +
      " = 1,000";
    $("balance").querySelector("i").style.width = current.paid / 10 + "%";
    Array.from($("events").children).forEach((el, i) =>
      el.setAttribute("aria-current", frames[i] === current ? "step" : "false"),
    );
    history.replaceState(
      null,
      "",
      "#" + new URLSearchParams({ lang, case: example, day }),
    );
  }
  function stop() {
    clearInterval(timer);
    timer = null;
  }
  function seek(n) {
    stop();
    day = n;
    draw();
  }
  $("scenario").onchange = (e) => {
    stop();
    example = e.target.value;
    day = 0;
    init();
  };
  $("language").onchange = (e) => {
    stop();
    lang = e.target.value;
    init();
  };
  $("restart").onclick = () => seek(0);
  $("finish").onclick = () => seek(12);
  $("prev").onclick = () =>
    seek(frames.filter((f) => f.day < day).at(-1)?.day ?? 0);
  $("next").onclick = () => seek(frames.find((f) => f.day > day)?.day ?? 12);
  $("time").oninput = (e) => seek(e.target.valueAsNumber);
  $("play").onclick = () => {
    if(rangeTimer)haltRange();
    if (timer) return seek(day);
    if (day === 12) day = 0;
    timer = setInterval(() => {
      day++;
      if (day === 12) stop();
      draw();
    }, 1400);
    draw();
  };
  document.addEventListener("visibilitychange", () => {
    if(document.hidden&&rangeTimer)haltRange();
    if (document.hidden && timer) seek(day);
  });
  init();
})();
