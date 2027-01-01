"use strict";
const facts =
  typeof module === "undefined" ? evidenceData : require("./evidence-data");
function splitPoints(d, top, equal) {
  if (
    ![1, 10, 25].includes(top) ||
    !Number.isInteger(equal) ||
    equal < 0 ||
    equal > 100
  )
    throw RangeError();
  const devices = Math.ceil((d.n * top) / 100),
    traffic = d.top[top];
  const divisor = BigInt(d.n) * BigInt(d.bytes);
  const weight =
    BigInt(equal * devices) * BigInt(d.bytes) +
    BigInt((100 - equal) * d.n) * BigInt(traffic);
  const points = Number((100n * weight + divisor / 2n) / divisor);
  return { devices, traffic, points, rest: 10000 - points };
}
// Population spread of the 26 sampled days, not an estimate for other days.
function spread(values) {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    min: Math.min(...values),
    max: Math.max(...values),
    sd: Math.sqrt(
      values.reduce((s, x) => s + (x - mean) ** 2, 0) / values.length,
    ),
  };
}
function deviceAverages(d, top, equal, owners) {
  const r = splitPoints(d, top, equal);
  if (!Number.isInteger(owners) || owners < 1 || owners > r.devices)
    throw RangeError();
  const first = r.points / r.devices,
    other = r.rest / (d.n - r.devices);
  // Equal component before the final group rounding.
  return {
    first,
    other,
    gap: first - other,
    perOwner: r.points / owners,
    devices: r.devices / owners,
    equalUnit: (equal * 100) / d.n,
  };
}
function csv(top, equal) {
  return [
    "date_utc,active_devices,total_bytes,top_percent,top_devices,top_bytes,equal_percent,sim_top_points,sim_other_points",
    ...facts.days.map((d) => {
      const r = splitPoints(d, top, equal);
      return [
        d.date,
        d.n,
        d.bytes,
        top,
        r.devices,
        r.traffic,
        equal,
        r.points,
        r.rest,
      ].join(",");
    }),
  ].join("\r\n");
}
function scale(v) {
  const [a, b = ""] = String(v).split(".");
  return BigInt(a + b.padEnd(8, "0"));
}
function session(record, absent, base, q) {
  if (
    ![0, 1, 2, 3].includes(absent) ||
    !["balance", "totalSupply"].includes(base) ||
    !Number.isInteger(q) ||
    q < 0 ||
    q > 100
  )
    throw RangeError();
  const votes = record.votes.map(scale);
  const used = votes.reduce((s, x, i) => s + (absent & (1 << i) ? 0n : x), 0n);
  const reference = scale(facts[base]);
  const required = reference * BigInt(q);
  return {
    used,
    reference,
    required,
    count: 2 - (absent & 1) - (absent >> 1),
    outcome: used === 0n ? "empty" : used * 100n >= required ? "met" : "short",
  };
}
function replayPass(actions) {
  if (!Array.isArray(actions) || actions.length > 50) throw RangeError();
  let issued = false,
    used = false,
    expired = false,
    shown = false;
  const results = [];
  for (const action of actions) {
    let result;
    switch (action) {
      case "issue":
        if (issued) throw RangeError();
        issued = true;
        result = "issued";
        break;
      case "expire":
        if (!issued || expired || used) throw RangeError();
        expired = true;
        shown = false;
        result = "expired";
        break;
      case "show":
      case "other":
      case "use":
        result = !issued
          ? "missing"
          : action === "other"
            ? "wrong"
            : used
              ? "repeat"
              : expired
                ? "late"
                : action === "show"
                  ? "ready"
                  : !shown
                    ? "unseen"
                    : "accepted";
        shown = result === "ready";
        used ||= result === "accepted";
        break;
      default:
        throw RangeError();
    }
    results.push(result);
  }
  return { issued, used, expired, shown, results };
}
function readLog(text) {
  if (typeof text !== "string" || text.length > 2048) throw RangeError();
  const a = JSON.parse(text);
  if (!a?.length) throw RangeError();
  replayPass(a);
  return a;
}
// The traffic builder emits only counts and byte totals. Check the complete
// pinned sample, never merge a file into the observed data.
function trafficDocument() {
  return {
    schema: "mossland.mobile-volume.v1",
    snapshot: "2987826782184557252",
    days: facts.days,
  };
}
// Allow replacement of whole missing rows only. Extra fields, changed counts,
// duplicates, reordered days and other snapshots never trigger repair.
const trafficHash =
  "fb35517ccacc6a7f104f0aaeb306d3f630d65f66266e1a6d04e900da8410c936";
function missingTraffic(raw) {
  if (typeof raw !== "string" || raw.length > 16384) return null;
  try {
    const parsed = JSON.parse(raw);
    const ref = trafficDocument();
    if (
      !Array.isArray(parsed?.days) ||
      !parsed.days.length ||
      parsed.days.length >= ref.days.length
    )
      return null;
    const subset = { ...ref, days: parsed.days };
    if (JSON.stringify(subset) !== raw.replace(/[ \r\n\t]/g, "")) return null;
    const skipped = [];
    let cursor = 0;
    for (const row of ref.days) {
      if (JSON.stringify(row) === JSON.stringify(parsed.days[cursor])) cursor++;
      else skipped.push(row.date);
    }
    return cursor === parsed.days.length ? skipped : null;
  } catch {
    return null;
  }
}
async function checkedBackup() {
  try {
    const text = JSON.stringify(trafficDocument());
    const buf = await globalThis.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(text),
    );
    const hash = Array.from(new Uint8Array(buf), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    return hash === trafficHash ? text : null;
  } catch {
    return null;
  }
}
function checkTraffic(raw) {
  if (typeof raw !== "string" || raw.length > 16384) return false;
  try {
    const parsed = JSON.parse(raw);
    const compact = JSON.stringify(parsed);
    return (
      compact === raw.replace(/\s/g, "") &&
      compact === JSON.stringify(trafficDocument())
    );
  } catch {
    return false;
  }
}
if (typeof module !== "undefined")
  module.exports = {
    trafficDocument,
    checkTraffic,
    checkedBackup,
    missingTraffic,
    spread,
    deviceAverages,
    csv,
    splitPoints,
    session,
    replayPass,
    readLog,
  };
else launch();
function launch() {
  const t = tr,
    cases = ["network", "participation", "pass"],
    params = new URLSearchParams(location.search);
  const mode = cases.includes(params.get("case"))
    ? params.get("case")
    : "network";
  const f = (x) => x.toLocaleString("en-US", { maximumFractionDigits: 10 });
  const pct = (x, y) =>
    Number(((100 * Number(x)) / Number(y)).toFixed(5)) + "%";
  const money = (x) =>
    f(Number(x / 100000000n)) + "." + String(x % 100000000n).padStart(8, "0");
  const select = (id, title, items, v) =>
    `<label>${title}<select id="${id}">${items.map(([k, l]) => `<option value="${k}" ${k === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>`;
  const slider = (id, title, v) =>
    `<label>${title} <output id="value" for="${id}">${v}%</output><input id="${id}" type="range" min="0" max="100" value="${v}"></label>`;
  function bar(label, value, portion, cls = "") {
    return `<div class="pair"><span>${label}</span><b>${value}</b></div><div class="track ${cls}" aria-hidden="true"><i style="width:${portion}%"></i></div>`;
  }
  function download(body, file) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([body], {
        type: file.endsWith("csv") ? "text/csv" : "application/json",
      }),
    );
    a.download = file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  let owners = 0,
    revealed = false,
    day = 25,
    top = 10,
    equal = 30,
    proposal = 0,
    absent = 0,
    base = "balance",
    q = 30,
    log = [],
    full = false;
  // The handoff is a proposed simulation, never an authenticated entitlement.
  const tickets = params.getAll("ticket");
  if (mode === "pass" && tickets.length === 1) {
    if (tickets[0] === "issued") log = ["issue", "show"];
    else if (tickets[0] === "missing") log = ["show"];
  }
  const title = (question, guide) => {
    $("question").textContent = question;
    $("guide").textContent = guide;
  };
  const source = (url, name) =>
    `<a href="${url}" rel="noreferrer">${name} ↗</a>`;
  function quick(text) {
    let el = $("quick");
    if (!el) {
      el = document.createElement("strong");
      el.id = "quick";
      $("controls").prepend(el);
    }
    el.textContent = text;
  }
  function distribution(d, r) {
    const averages = deviceAverages(d, top, equal, owners || r.devices);
    const raw = facts.days.map((v) => (100 * v.top[top]) / v.bytes);
    const sim = facts.days.map((v) => splitPoints(v, top, equal).points / 100);
    const delta = sim[day] - raw[day];
    const row = (values, heading, style) => {
      const { min, max, sd } = spread(values);
      const lo = Math.floor(min),
        hi = Math.max(lo + 1, Math.ceil(max));
      const y = (v) => (100 * (hi - v)) / (hi - lo);
      return `<div class="pair"><b>${heading} · ${values[day].toFixed(2)}%</b><span>${t("표준편차", "Std. dev.", "標準偏差")} ${sd.toFixed(2)}%p</span></div>
 <div class="series ${style}"><span>${hi}%</span><span>${lo}%</span><div class="plot" aria-hidden="true">
 <svg viewBox="0 0 250 100" preserveAspectRatio="none"><polyline points="${values.map((v, i) => i * 10 + "," + y(v)).join(" ")}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
 ${values.map((v, i) => `<i class="${i === day ? "chosen" : ""}" style="left:${i * 4}%;top:${y(v)}%"></i>`).join("")}</div></div>`;
    };
    return `<section id="historyPlot"><h2>${t("상위 집단의 몫은 어떻게 달라졌나요?", "How did the top share change?", "上位グループの割合の変化")}</h2>
 <div class="pair"><strong>${d.date} · ${delta > 0 ? "+" : ""}${delta.toFixed(2)}%p</strong><span>${t("배분 비중 − 전송량 비중", "Allocation minus traffic", "配分割合 − 通信量割合")}</span></div>
 <p class="small">${t("각 그래프의 세로 눈금이 다릅니다. 점을 누르거나 아래에서 날짜를 바꿔 보세요.", "Vertical scales differ. Tap a point or change the date below.", "縦軸の目盛りは別々です。点を押すか下で日付を変更できます。")}</p>
 ${row(raw, t("전송량", "Traffic", "通信量"), "actual")}
 ${row(sim, t("가상 배분", "Simulation", "仮の配分"), "trend")}
 <div class="pair"><span>07-06</span><span style="position:absolute;left:52%;transform:translateX(-50%)">10-05</span><span>12-28</span></div>
 <div class="dayNav"><button id="prev" aria-label="${t("이전 월요일", "Previous Monday", "前の月曜")}">←</button><input aria-label="${t("월요일 선택", "Select Monday", "月曜を選択")}" aria-valuetext="${d.date}" type="range" id="week" min="0" max="25" value="${day}"><button id="next" aria-label="${t("다음 월요일", "Next Monday", "次の月曜")}">→</button></div>
 <p class="small">${t("표준편차가 작을수록 26일간 비중의 변동이 작습니다. 장치 간 격차와는 다릅니다.", "Lower standard deviation means less variation across the 26 days. It does not measure inequality among devices.", "標準偏差が小さいほど26日間の割合の変動が小さく、端末間の格差とは別です。")}</p>
 </section>
 <section class="analysis"><h2>${t("장치 한 대당 평균 점수", "Mean points per device", "端末1台あたりの平均点")}</h2>
 ${bar(t("상위 집단", "Top group", "上位"), averages.first.toFixed(3), (100 * averages.first) / Math.max(averages.first, averages.other))}
 ${bar(t("나머지 집단", "Others", "その他"), averages.other.toFixed(3), (100 * averages.other) / Math.max(averages.first, averages.other), "stripe")}
 <p class="small">${t("집단별 총점을 반올림한 뒤 장치 수로 나눠서, 균등 배분 100%에서도 미세한 차이가 날 수 있습니다.", "Rounding each group total before division can leave a small difference even at 100% equal allocation.", "合計点の丸めにより、均等配分100%でもわずかな差が出る場合があります。")}</p>
 <p>${t("상위 평균 − 나머지 평균", "Top minus others", "上位とその他の差")} · ${averages.gap.toFixed(3)}</p>
 <h2>${t("같은 사람이 여러 대를 가진다면?", "What if one person owns many devices?", "1人で複数台を持つと？")}</h2>
 ${select(
   "owners",
   t(
     "상위 집단 소유자 수 가정",
     "Assumed top-group owners",
     "上位の所有者数の仮定",
   ),
   [
     [0, t("한 대씩 보유", "One per device", "1人1台")],
     [100, "100"],
     [10, "10"],
     [1, "1"],
   ],
   owners,
 )}
 <p class="hint">${equal === 0 ? t("균등분은 0점입니다. 한 사람당 평균 " + averages.perOwner.toFixed(2) + "점은 모두 전송량에서 나옵니다.", "No equal share. All " + averages.perOwner.toFixed(2) + " points per owner on average come from traffic.", "均等分は0点です。1人平均" + averages.perOwner.toFixed(2) + "点はすべて通信量によるものです。") : t("한 사람당 평균 " + averages.devices.toFixed(2) + "대, " + averages.perOwner.toFixed(2) + "점입니다. 균등분은 장치마다 " + averages.equalUnit.toFixed(3) + "점씩 붙어 10대를 보유하면 이 부분만 10배입니다.", "Per owner: " + averages.devices.toFixed(2) + " devices and " + averages.perOwner.toFixed(2) + " points on average. Each device adds " + averages.equalUnit.toFixed(3) + " equal-share points. Ten devices receive ten such shares.", "1人平均" + averages.devices.toFixed(2) + "台、" + averages.perOwner.toFixed(2) + "点。均等分は1台あたり" + averages.equalUnit.toFixed(3) + "点で、10台なら均等分は10倍です。")}</p>
 ${t("집단 총점은 그대로입니다. 실제 소유자 수와 통신 품질은 알 수 없습니다.", "Group totals stay fixed. Actual ownership and service quality are unknown.", "総配分は変わりません。実際の所有者数や通信品質は不明です。")}</section>`;
  }
  function network() {
    title(
      t(
        "많이 전송한 장치에 얼마나 더 줄까요?",
        "How much more should high-traffic devices get?",
        "通信量の多い端末にどれだけ多く配る？",
      ),
      t(
        "균등 배분 비율을 바꿔 보세요. 실제 전송량을 기준으로 매일 1만 점을 나눠 보는 실험입니다.",
        "Change the equal share. Each sampled day has 10,000 simulated points based on recorded traffic.",
        "均等配分の割合を変えてください。実際の通信量を使い、各観測日に仮の1万点を配ります。",
      ),
    );
    $("controls").innerHTML =
      slider("equal", t("균등 배분", "Equal allocation", "均等配分"), equal) +
      select(
        "top",
        t("상위 장치 비율", "Top devices", "上位端末"),
        [1, 10, 25].map((n) => [n, n + "%"]),
        top,
      ) +
      select(
        "day",
        t("월요일 · UTC", "Monday · UTC", "月曜日 · UTC"),
        facts.days.map((d, i) => [i, d.date]),
        day,
      ) +
      `<button id="csv">${t("26일 비교표 저장 · CSV", "Save 26 days · CSV", "26日分を保存 · CSV")}</button>`;
    $("notes").innerHTML =
      source(
        "https://docs.helium.com/network-data/mobile-network-data/",
        "Helium Mobile · hotspots.usage_stats",
      ) +
      t(
        " · UTC 기준 월요일 26일의 기록입니다. 하루 전송량이 0보다 큰 장치만 집계하고 상위 장치 수는 올림합니다. 날짜마다 장치가 다를 수 있습니다. 실제 보상이나 소유자별 분포가 아닙니다.",
        " · 26 Mondays UTC. Positive traffic only. Top device counts round up. Devices can differ by day. These are simulated points, not actual payouts or ownership shares.",
        " · UTCの月曜26日分。通信量が正の端末のみで、上位の台数は切り上げます。日によって端末は異なります。実際の報酬や所有者別の分布ではありません。",
      );
    function update() {
      const d = facts.days[day],
        r = splitPoints(d, top, equal),
        share = (100 * r.traffic) / d.bytes;
      quick(
        d.date +
          " · " +
          t("상위 ", "Top ", "上位 ") +
          top +
          "% → " +
          f(r.points) +
          " / 10,000",
      );
      $("value").textContent = equal + "%";
      $("view").innerHTML =
        `<h2>${d.date} · ${t("전송량 상위", "Top", "通信量上位")} ${top}%</h2><div class="hero">${f(r.points)} <small>/ 10,000 ${t("점", "pts", "点")}</small></div>
 <p>${t("전체 " + f(d.n) + "대 중 " + f(r.devices) + "대의 몫입니다. 나머지 장치에는 " + f(r.rest) + "점이 돌아갑니다.", f(r.devices) + " of " + f(d.n) + " devices share these points. The rest share " + f(r.rest) + ".", f(d.n) + "台中" + f(r.devices) + "台の取り分です。残りの端末には" + f(r.rest) + "点を配ります。")}</p>
 ${bar(t("기록된 전송량 비중", "Recorded traffic share", "実測通信量の割合"), share.toFixed(2) + "%", share)}
 ${bar(t("모의 배분 비중", "Simulated share", "仮の配分割合"), (r.points / 100).toFixed(2) + "%", r.points / 100, "stripe")}
 <p class="hint">${t(f(equal * 100) + "점은 똑같이, " + f(10000 - equal * 100) + "점은 전송량에 따라 나눕니다. 균등 비율이 높을수록 쏠림은 줄지만 추가 전송에 따른 보상도 줄어듭니다.", f(equal * 100) + " points split equally, " + f(10000 - equal * 100) + " by traffic. More equal sharing reduces concentration and the incentive for extra traffic.", f(equal * 100) + "点は均等に、" + f(10000 - equal * 100) + "点は通信量に応じて配ります。均等分を増やすと集中が和らぐ一方、追加通信の見返りも減ります。")}</p>
 ${distribution(d, r)}`;
      const move = (i, focus) => {
        day = Math.max(0, Math.min(25, i));
        $("day").value = day;
        update();
        if (focus) $(focus).focus({ preventScroll: true });
      };
      $("prev").onclick = () => move(day - 1, "prev");
      $("next").onclick = () => move(day + 1, "next");
      $("week").onchange = (e) => move(+e.target.value, "week");
      for (const plot of $("view").querySelectorAll(".plot"))
        plot.onclick = (e) => {
          const rect = plot.getBoundingClientRect();
          move(Math.round((25 * (e.clientX - rect.left)) / rect.width), "week");
        };
      $("owners").onchange = (e) => {
        owners = +e.target.value;
        update();
        $("owners").focus({ preventScroll: true });
      };
    }
    $("equal").oninput = (e) => {
      equal = +e.target.value;
      update();
    };
    $("top").onchange = (e) => {
      top = +e.target.value;
      update();
    };
    $("day").onchange = (e) => {
      day = +e.target.value;
      update();
    };
    const audit = document.createElement("details");
    audit.className = "checkTraffic";
    audit.innerHTML =
      "<summary>" +
      t("집계 자료 대조하기", "Check the aggregate data", "集計データを照合") +
      "</summary>" +
      "<p>" +
      t(
        "Parallel Cities에서 만든 26일치 집계 파일을 이 기기에서 비교합니다. 원본 장치 기록은 열지 마세요.",
        "Compare all 26 days with an aggregate from Parallel Cities on this device. Use only the summary JSON.",
        "Parallel Citiesで作成した26日分の集計ファイルを端末内で比較します。集計JSONのみ使用してください。",
      ) +
      "</p>" +
      '<button id="trafficSample">' +
      t("비교용 JSON 저장", "Save reference JSON", "照合用JSONを保存") +
      "</button>" +
      '<button id="trafficRead">' +
      t("집계 파일 열기", "Check summary", "集計ファイルを開く") +
      "</button>" +
      '<input id="trafficFile" type="file" accept=".json,application/json" hidden><p id="trafficVerdict" role="status"></p>';
    audit.insertAdjacentHTML(
      "beforeend",
      '<div class="recoveryPanel"><strong>' +
        t(
          "한 주가 빠진 파일 복구",
          "Recover a missing week",
          "1週間の欠落を復元",
        ) +
        "</strong><p>" +
        t(
          "7월 6일 자료를 뺀 예시도 확인하세요. 남은 행이 모두 맞고 내장 사본의 SHA-256이 일치하면 온전한 파일을 새로 저장합니다. 원본은 고치지 않습니다.",
          "Try an example without July 6. Save a new complete file only if the remaining rows match and the built-in copy passes its SHA-256 check. The original stays intact.",
          "7月6日を抜いた例をお試しください。残りの行と内蔵の控えのSHA-256を確認し、復元したファイルを別名で保存します。",
        ) +
        '</p><button id="missingDemo">' +
        t("한 주 빼고 검사", "Test a missing week", "1週間分を除いて確認") +
        '</button><button id="recoverTraffic" disabled>' +
        t("복구본 저장", "Save restored JSON", "復元して保存") +
        '</button><div id="weekStrip" aria-hidden="true"></div><p id="recoveryStatus" role="status"></p><details><summary>' +
        t("기준 자료와 해시", "Reference and hash", "基準とハッシュ") +
        "</summary><p>Helium Mobile · 2987826782184557252 · 2026-07-06 – 2026-12-28<br>SHA-256 · JSON (UTF-8, JSON.stringify)<br><code>" +
        trafficHash +
        '</code></p><a href="https://docs.helium.com/network-data/mobile-network-data/" rel="noreferrer">Helium · ' +
        t("자료 설명", "Source table", "元データ") +
        ' ↗</a> · <a href="https://github.com/MosslandOpenDevs/parallel-cities-oss" rel="noreferrer">Parallel Cities ↗</a></details></div>',
    );
    $("notes").append(audit);
    const file = $("trafficFile"),
      verdict = $("trafficVerdict");
    $("trafficSample").onclick = () =>
      download(JSON.stringify(trafficDocument()), "network.json");
    $("trafficRead").onclick = () => file.click();
    let version = 0;
    const strip = $("weekStrip"),
      repair = $("recoverTraffic"),
      ready = $("recoveryStatus");
    function showMissing(absent) {
      strip.replaceChildren();
      if (!absent) return;
      for (const d of facts.days) {
        const mark = document.createElement("i");
        if (absent.includes(d.date)) {
          mark.className = "gap";
          mark.textContent = "×";
        }
        strip.append(mark);
      }
    }
    function beginCheck() {
      repair.disabled = true;
      repair.onclick = null;
      ready.textContent = "";
      verdict.textContent = "";
      delete verdict.dataset.match;
      showMissing(null);
      return ++version;
    }
    async function checkGap(raw, counter) {
      const dates = missingTraffic(raw);
      if (!dates) return;
      const backup = await checkedBackup();
      if (counter !== version || !ready.isConnected) return;
      showMissing(dates);
      ready.textContent =
        t("누락", "Missing", "欠落") +
        " " +
        dates.length +
        " / 26 · " +
        dates.join(", ") +
        " · " +
        (backup
          ? t("사본 확인 완료", "Verified copy", "控えを確認済み")
          : t(
              "사본 확인 실패",
              "Cannot verify backup",
              "控えを確認できません",
            ));
      if (!backup) return;
      repair.disabled = false;
      repair.onclick = () => {
        if (counter !== version) return;
        download(backup, "restored-network.json");
        showMissing([]);
        ready.textContent = t(
          "복구본 26일 중 26일 일치",
          "Restored copy matches 26 of 26 days",
          "復元した26日分が一致",
        );
      };
    }
    $("missingDemo").onclick = () => {
      const counter = beginCheck(),
        example = trafficDocument();
      example.days = example.days.slice(1);
      verdict.dataset.match = "false";
      verdict.textContent = t(
        "예시 · 25일만 있는 파일",
        "Example · only 25 days",
        "例・25日分しかないファイル",
      );
      checkGap(JSON.stringify(example), counter);
    };
    file.onchange = async () => {
      const next = file.files?.[0];
      if (!next) return;
      file.value = "";
      const counter = beginCheck();
      let ok = false,
        raw = "";
      try {
        if (next.size <= 16384) raw = await next.text();
        ok = checkTraffic(raw);
      } catch {
        /* Reject unreadable data. */
      }
      if (counter !== version) return;
      verdict.dataset.match = String(ok);
      if (ok) showMissing([]);
      else checkGap(raw, counter);
      verdict.textContent = ok
        ? t(
            "26일의 장치 수·총전송량·상위 3개 구간 집계가 일치합니다.",
            "All 26 device counts, daily totals and three traffic groups match.",
            "26日分の台数、総通信量、上位3区分の集計が一致しました。",
          )
        : t(
            "집계가 일치하지 않거나 읽을 수 없습니다. 화면의 원자료는 그대로입니다.",
            "Different or unreadable summary. The source data is unchanged.",
            "集計が異なるか、読み取れません。元データは変更しません。",
          );
    };
    $("csv").onclick = () => download(csv(top, equal), "network.csv");
    update();
  }
  function participation() {
    title(
      t(
        "모두 찬성했다면 참여도 충분했을까요?",
        "Does unanimous approval mean broad participation?",
        "全員賛成なら参加も十分？",
      ),
      t(
        "먼저 비교 기준과 가상 정족수를 정한 뒤 두 공시를 열어 보세요.",
        "Set a reference amount and hypothetical quorum before opening both disclosures.",
        "先に基準額と仮の定足数を決めてから両方の開示を確認してください。",
      ),
    );
    const labels = ["Activation S1", "MIP-1"],
      record = facts.dump[proposal];
    $("controls").innerHTML =
      select(
        "proposal",
        t("공시 안건 · 2026년", "Disclosure · 2026", "開示議案 · 2026年"),
        labels.map((v, i) => [i, v]),
        proposal,
      ) +
      select(
        "absent",
        t("결석 가정", "Absent wallets", "欠席の仮定"),
        [t("없음", "None", "なし"), "A", "B", "A + B"].map((v, i) => [i, v]),
        absent,
      ) +
      select(
        "base",
        t("비교 기준", "Reference amount", "比較基準"),
        [
          [
            "balance",
            t(
              "Passport 확인 보유자 잔액",
              "Passport holder balance",
              "Passport確認済み保有者の残高",
            ),
          ],
          ["totalSupply", t("총공급량", "Total supply", "総供給量")],
        ],
        base,
      ) +
      slider("quorum", t("가상 정족수", "Test quorum", "仮の定足数"), q) +
      '<button id="reveal"></button>';
    $("reveal").onclick = () => {
      revealed = !revealed;
      update();
    };
    $("notes").innerHTML =
      facts.dump
        .map((r, i) => source(r.source, labels[i] + " · " + r.block))
        .join(" / ") +
      t(
        " · 비교 기준은 시점과 대상이 달라 투표 자격자의 총잔액으로 볼 수 없습니다. 지갑 수는 사람 수와 다릅니다. 공시 결과는 바뀌지 않습니다.",
        " · Reference populations and dates differ. Neither amount establishes eligible voting weight. Wallets do not count people. Disclosures remain unchanged.",
        " · 時点や対象が異なるため、比較基準は有権者の総残高を示しません。ウォレット数は人数ではなく、公表結果は変わりません。",
      );
    function update() {
      const r = session(record, absent, base, q);
      $("value").textContent = q + "%";
      const outcome = {
        empty: t("참여 없음", "No votes", "参加なし"),
        met: t("정족수 충족", "Quorum met", "定足数を満たす"),
        short: t("정족수 미달", "Below quorum", "定足数に不足"),
      }[r.outcome];
      const threshold = money((r.required + 99n) / 100n);
      const condition = `<div class="hint"><h2>${t("2026년 공시 · 가상 조건", "2026 disclosures · test rule", "2026年の開示・仮の条件")}</h2><p>${t("기준액", "Reference", "基準額")} ${f(facts[base])} MOC × ${q}%</p><strong>${t("최소 참여액", "Minimum weight", "最低参加額")} ${threshold} MOC</strong>
<p>${t("참여가 없으면 판정하지 않습니다. 이 조건은 공식 규칙이 아닙니다.", "No verdict without votes. This rule is hypothetical.", "参加ゼロなら判定しません。公式ルールではありません。")}</p></div>`;
      $("reveal").textContent = revealed
        ? t(
            "결과 숨기고 다시 정하기",
            "Hide results and reconsider",
            "結果を隠して再設定",
          )
        : t(
            "두 공시와 비교하기",
            "Compare both disclosures",
            "両方の開示と比較",
          );
      if (!revealed) {
        quick(
          t("가상 기준", "Test threshold", "仮の基準") +
            " · " +
            threshold +
            " MOC",
        );
        $("view").innerHTML =
          condition +
          `<p>${t("같은 두 지갑이 두 안건 모두에 참여했습니다. 전체 유자격 지갑 수는 알 수 없습니다. 결과를 보기 전에 기준액과 정족수를 정해 보세요.", "The same two wallets voted in both cases. The eligible wallet count is unknown. Choose a reference and quorum before revealing the results.", "同じ2つのウォレットが両方に参加しました。有資格ウォレット総数は不明です。結果を見る前に基準額と定足数を決めてください。")}</p>`;
        return;
      }
      const comparison = facts.dump
        .map((v, i) => {
          const total = session(v, 0, base, 0).used;
          const first = (100 * Number(scale(v.votes[0]))) / Number(total);
          return `<article class="record ${i === proposal ? "picked" : ""}"><b>${labels[i]} · 2026-${i ? "09-02" : "08-14"}</b><div class="share"><span style="width:${first}%"></span></div><div class="pair"><span>A ${first.toFixed(2)}%</span><span>B ${(100 - first).toFixed(2)}%</span></div><p>${money(total)} MOC · ${t("찬성", "Approval", "賛成")} 100%</p></article>`;
        })
        .join("");
      quick(
        outcome +
          " · " +
          pct(r.used, r.reference) +
          t(" (기준 ", " (target ", " (基準 ") +
          q +
          "%)",
      );
      $("view").innerHTML =
        `<h2>${t("공시된 참여 비중 · 동일한 두 지갑", "Published weights · same two wallets", "開示された投票比率・同じ2ウォレット")}</h2>
<p>${t("A와 B는 두 공시에서 같은 지갑을 가리킵니다. 전체 유자격 지갑 수는 알 수 없습니다.", "A and B refer to the same wallets in both votes. The number eligible is unknown.", "両議案でAとBは同じウォレットです。有資格ウォレット総数は不明です。")}</p>
<div class="records">${comparison}</div>
<p class="small">A · ${f(+record.votes[0])} MOC / B · ${f(+record.votes[1])} MOC</p>
<div class="hint"><h2>${labels[proposal]} · ${outcome}</h2>
<p>${t("가정에서 참여한 지갑 수", "Wallets in scenario", "仮定での参加数")} ${r.count} · ${t("찬성률", "Approval", "賛成率")} ${r.count ? "100%" : t("계산 불가", "undefined", "計算不可")}</p>
${bar(t("기준액 대비 참여 비중", "Share of reference", "基準額に対する参加割合"), pct(r.used, r.reference), (100 * Number(r.used)) / Number(r.reference))}
<p>${money(r.used)} / ${f(facts[base])} MOC</p>
<p>${t("세로선은 가상 정족수입니다. 찬성률은 참여한 표의 가중치만 분모로 씁니다.", "The marker is the test quorum. Approval uses only the weight of votes cast.", "縦線は仮の定足数です。賛成率の分母は投票された重みだけです。")}</p></div>${condition}`;
      $("view")
        .querySelector(".track")
        .style.setProperty("--threshold", q + "%");
    }
    $("proposal").onchange = (e) => {
      proposal = +e.target.value;
      render();
      $("proposal").focus();
    };
    $("base").onchange = (e) => {
      base = e.target.value;
      update();
    };
    $("absent").onchange = (e) => {
      absent = +e.target.value;
      update();
    };
    $("quorum").oninput = (e) => {
      q = +e.target.value;
      update();
    };
    update();
  }
  function pass() {
    title(
      t(
        "체험권을 쓸 때 무엇까지 보여 줘야 할까요?",
        "What does a pop-up need to see?",
        "体験券の提示にどこまで情報が必要？",
      ),
      t(
        "가상 체험권을 발급하고 제시한 뒤 사용해 보세요. 공개 범위를 바꿔도 사용 조건은 같습니다.",
        "Issue, present and redeem a mock pass. Disclosure changes the view, not the rules.",
        "架空の体験券を発行し、提示してから使ってください。開示範囲を変えても利用条件は同じです。",
      ),
    );
    const actions = {
      issue: t("발급", "Issue", "発行"),
      show: t("행사 A에 제시", "Present at A", "会場Aで提示"),
      use: t("사용", "Redeem", "使用"),
      other: t("행사 B에 제시", "Present at B", "会場Bで提示"),
      expire: t("만료시키기", "Expire", "期限を過ぎる"),
    };
    const words = {
      issued: t("발급 완료", "Issued", "発行済み"),
      missing: t("거절 · 미발급", "Denied · not issued", "拒否 · 未発行"),
      unseen: t(
        "거절 · 먼저 제시하세요",
        "Denied · present first",
        "拒否 · 先に提示",
      ),
      wrong: t("거절 · 다른 행사", "Denied · wrong event", "拒否 · 別の会場"),
      late: t("거절 · 만료", "Denied · expired", "拒否 · 期限切れ"),
      repeat: t("거절 · 이미 사용", "Denied · already used", "拒否 · 使用済み"),
      ready: t("사용 가능", "Ready to redeem", "利用可能"),
      accepted: t("사용 완료", "Redeemed", "使用完了"),
      expired: t("기간 종료", "Expired", "期限終了"),
    };
    $("controls").innerHTML =
      select(
        "scope",
        t("운영자에게 보여 줄 정보", "Operator disclosure", "運営者への開示"),
        [
          [0, t("최소 정보", "Minimum", "最小限")],
          [1, t("전체 예시", "All sample fields", "すべての例示項目")],
        ],
        Number(full),
      ) +
      `<div id="examples"><b>${t("한 번에 체험", "Quick demos", "使用例")}</b><div class="actionsList"><button id="normal">${t("정상 사용", "Redeem once", "通常利用")}</button><button id="retry">${t("재사용", "Try again", "再利用")}</button><button id="timeout">${t("만료 후 제시", "After expiry", "期限後に提示")}</button></div></div><div class="actionsList">${Object.entries(
        actions,
      )
        .map(([k, v]) => `<button id="${k}">${v}</button>`)
        .join(
          "",
        )}</div><button id="saveLog">${t("기록 저장", "Save log", "履歴を保存")}</button><label class="file button">${t("기록 다시 열기", "Replay log", "履歴を再生")}<input type="file" id="logFile" accept=".json"></label><p id="error" role="alert"></p>`;
    $("notes").textContent = t(
      "행사 A 전용 모의 체험권입니다. 사용과 만료는 이 화면의 상태일 뿐입니다. 기록은 동작만 최대 50개 저장하며 누구나 바꿀 수 있습니다. 실제 인증, 중복 사용 방지, 영지식 증명을 제공하지 않습니다.",
      "A mock pass for A. Redemption and expiry exist only on this page. Logs hold up to 50 actions and can be edited. No authentication, replay protection or zero-knowledge proof.",
      "会場A専用の模擬券です。使用や期限は画面内の状態です。最大50件の操作だけを保存し、編集可能です。本人認証、再利用防止、ゼロ知識証明の機能はありません。",
    );
    if (params.has("ticket") && log.length) {
      const summary = replayPass(log);
      $("guide").textContent = summary.issued
        ? t(
            "충전 자리 예약 후 체험권을 제시했습니다. ‘사용’을 두 번 눌러 두 번째 결과를 확인하세요.",
            "The booking produced a pass. It has been presented. Press Redeem twice to compare outcomes.",
            "充電予約で体験券を発行し、提示しました。「使用」を2回押して結果を比べましょう。",
          )
        : t(
            "발권되지 않아 체험권이 없습니다. ‘사용’을 눌러 미발급 상태에서 거절되는지 확인하세요.",
            "No booking ticket was issued. Try Redeem to see why the pass cannot be used.",
            "予約は未発券です。「使用」を押して体験券なしでは利用できないことを確認しましょう。",
          );
    }
    function update() {
      const s = replayPass(log),
        last = s.results.at(-1);
      const state = !s.issued
        ? t("미발급", "Not issued", "未発行")
        : s.used
          ? words.accepted
          : s.expired
            ? words.expired
            : s.shown
              ? words.ready
              : words.issued;
      const fields = [
        t("행사", "Event", "会場"),
        t("상태", "Status", "状態"),
        t("좌석", "Seat", "座席"),
        t("팀", "Team", "チーム"),
        t("기념품", "Gift", "記念品"),
      ];
      const values = ["A", state, "C7", t("파랑", "Blue", "青"), "2"];
      const hidden = t("비공개", "Hidden", "非開示");
      const timeline = log
        .map(
          (action, i) =>
            `<span class="${["issued", "accepted", "ready"].includes(s.results[i]) ? "ok" : "denied"}">${i + 1} · ${actions[action]}<br>${words[s.results[i]]}</span>`,
        )
        .slice(-4)
        .join("");

      const seen =
        log
          .slice(log.indexOf("issue") + 1)
          .some((x) => x === "show" || x === "other") && s.issued;
      quick(
        (last ? words[last] : state) +
          " · " +
          (seen ? (full ? "5 / 5" : "2 / 5") : "0 / 5"),
      );
      const table = `<table class="pass-fields"><thead><tr><th scope="col">${t("항목", "Field", "項目")}</th><th scope="col">${t("사용자", "Holder", "利用者")}</th><th scope="col">${t("운영자", "Operator", "運営者")}</th></tr></thead><tbody>${fields.map((field, i) => `<tr><th scope="row">${field}</th><td>${s.issued ? values[i] : "—"}</td><td class="${seen && (full || i < 2) ? "shared" : "private"}">${seen ? (full || i < 2 ? values[i] : hidden) : "—"}</td></tr>`).join("")}</tbody></table>`;
      $("view").innerHTML =
        `<div class="ticket"><h2>${t("사용자 · 가상 체험권", "Holder · mock ticket", "利用者 · 模擬券")}</h2><div class="hero">A · ${state}</div></div>
 <div class="hint"><h2>${t("운영자 · 공개 미리보기", "Operator · disclosure preview", "運営者 · 開示プレビュー")}</h2><b>${seen ? (full ? "5 / 5" : "2 / 5") : "0 / 5"}</b> · ${seen ? "A · " + state : t("제시 전", "Not presented", "提示前")}</div>
 ${table}<div class="steps">${timeline || t("발급 → 제시 → 사용", "Issue → Present → Redeem", "発行 → 提示 → 使用")}</div>
 <h2>${t("최근 결과", "Last result", "直近の結果")} · ${last ? words[last] : "—"}</h2>
 <ol reversed>${log
   .map((x, i) => `<li>${actions[x]} → ${words[s.results[i]]}</li>`)
   .reverse()
   .join("")}</ol>${log.length} / 50`;
      for (const a of Object.keys(actions))
        $(a).disabled =
          log.length >= 50 ||
          (a === "issue" && s.issued) ||
          (a === "expire" && (!s.issued || s.expired || s.used));
      $("saveLog").disabled = !log.length;
      $("examples").hidden = log.length > 0;
    }
    for (const [key, seq] of Object.entries({
      normal: ["issue", "show", "use"],
      retry: ["issue", "show", "use", "use"],
      timeout: ["issue", "expire", "show"],
    })) {
      $(key).onclick = () => {
        log = seq.slice();
        update();
        $("scope").focus({ preventScroll: true });
        $("view").scrollIntoView({ block: "nearest" });
      };
    }
    for (const a of Object.keys(actions))
      $(a).onclick = () => {
        log.push(a);
        update();
      };
    $("scope").onchange = (e) => {
      full = !!+e.target.value;
      update();
    };
    $("saveLog").onclick = () => download(JSON.stringify(log), "pass.json");
    $("logFile").onchange = async (e) => {
      const el = e.target,
        file = el.files[0];
      el.value = "";
      if (!file) return;
      const previous = log,
        length = log.length,
        version = (el.version = (el.version || 0) + 1);
      try {
        if (!file.size || file.size > 2048) throw RangeError();
        const next = readLog(await file.text());
        if (
          version !== el.version ||
          !el.isConnected ||
          previous !== log ||
          log.length !== length
        )
          return;
        log = next;
        full = false;
        $("scope").value = "0";
        $("error").textContent = "";
        update();
      } catch {
        if (version === el.version && el.isConnected)
          $("error").textContent = t(
            "기록을 열 수 없습니다. 기존 상태를 유지합니다.",
            "Invalid log. Current state kept.",
            "履歴が無効です。現在の状態を保持します。",
          );
      }
    };
    update();
  }
  function render() {
    const labels = [
      t("통신망 분배", "Network", "通信網の配分"),
      t("DAO 참여", "DAO participation", "DAO参加"),
      t("체험권", "Pass", "体験券"),
    ];
    $("cases").innerHTML = cases
      .map(
        (c, i) =>
          `<a href="evidence.html?case=${c}#${site.lang}" ${mode === c ? 'aria-current="page"' : ""}>0${i + 1} · ${labels[i]}</a>`,
      )
      .join("");
    document.title = labels[cases.indexOf(mode)] + " · Voting Lab";
    $("back").href = document.querySelector(".mast").href =
      "index.html#" + site.lang;
    $("back").textContent = t("처음으로", "Home", "ホーム");
    $("view").setAttribute("aria-live", "polite");
    ({ network, participation, pass })[mode]();
    const reset = document.createElement("button");
    reset.id = "reset";
    reset.textContent = t("처음부터 다시", "Reset", "リセット");
    reset.onclick = () => {
      day = 25;
      owners = 0;
      revealed = false;
      top = 10;
      equal = 30;
      proposal = 0;
      absent = 0;
      base = "balance";
      q = 30;
      log = [];
      full = false;
      if (params.has("ticket")) {
        params.delete("ticket");
        history.replaceState(
          null,
          "",
          location.pathname.split("/").pop() + "?" + params + "#" + site.lang,
        );
      }
      render();
      $("controls").querySelector("input,select").focus();
    };
    $("controls").append(reset);
    $("pages").lastElementChild.href =
      "evidence.html?case=" + mode + "#" + site.lang;
  }
  site.onchange = () => {
    history.replaceState(null, "", "#" + site.lang);
    render();
  };
  window.onhashchange = () => {
    site.read();
    render();
  };
  render();
}
