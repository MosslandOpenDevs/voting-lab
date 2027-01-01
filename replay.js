"use strict";
const schema = "mossland.decisions.v1";
const maxBytes = 65536;
const validCount = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 5000000;
function check(ok) {
  if (!ok) throw new Error("Invalid decision data");
}
function saturdays(year) {
  const days = [];
  // Calendar labels in Seoul, independent of the device's time zone.
  for (
    let day = Date.UTC(year, 0, 1);
    day < Date.UTC(year + 1, 0, 1);
    day += 86400000
  ) {
    const date = new Date(day);
    if (date.getUTCDay() === 6) days.push(date.toISOString().slice(0, 10));
  }
  return days;
}
function parseReplay(bytes) {
  check(bytes.byteLength && bytes.byteLength <= maxBytes);
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const data = JSON.parse(text);
  check(data?.schema === schema && Array.isArray(data.rows));
  const stations = data.kind === "stations";
  const fields = ["schema", "kind", "rows"];
  let dates;
  if (stations) {
    fields.push("source", "year", "stations", "hour", "percent", "limit");
    check(
      data.source === "OA-12921" &&
        [2023, 2024, 2025].includes(data.year) &&
        Array.isArray(data.stations) &&
        data.stations.length === 2 &&
        data.stations[0] === 217 &&
        data.stations[1] === 218 &&
        data.hour === 13 &&
        data.percent === 5 &&
        [100, 250, 275].includes(data.limit),
    );
    dates = saturdays(data.year);
    check(data.rows.length === dates.length);
  } else
    check(
      data.kind === "ballots" &&
        data.rows.length >= 1 &&
        data.rows.length <= 100,
    );
  check(
    Object.keys(data).length === fields.length &&
      fields.every((k) => Object.hasOwn(data, k)),
  );
  // Only the top level has keys. Reject duplicates and fractional literals
  // that would round to an integer during JSON decoding.
  const tokens = text.replace(/"(?:[^"\\]|\\.)*"/g, "");
  check(
    tokens.split(":").length === fields.length + 1 && !/[.eE]/.test(tokens),
  );
  data.rows.forEach((row, i) =>
    check(
      Array.isArray(row) &&
        row.length === 3 &&
        row[0] === (stations ? dates[i] : "G" + (i + 1)) &&
        validCount(row[1]) &&
        validCount(row[2]),
    ),
  );
  return data;
}
const allocation = (n, limit) => Math.min(limit, Math.floor((n * 5) / 100));
function compareRows(data, omit = -1) {
  const totals = [0, 0],
    wins = [0, 0],
    units = [0, 0];
  let ties = 0;
  data.rows.forEach(([, a, b], i) => {
    if (i === omit) return;
    if (a === b) ties++;
    else wins[a > b ? 0 : 1]++;
    for (const [j, value] of [a, b].entries()) {
      totals[j] += value;
      if (data.kind === "stations") units[j] += allocation(value, data.limit);
    }
  });
  return { totals, wins, ties, units };
}
function sensitivity(data) {
  if (data.kind !== "stations") return [];
  const [a, b] = compareRows(data).units;
  return data.rows.map(([, x, y]) => {
    const left = a - allocation(x, data.limit),
      right = b - allocation(y, data.limit);
    if (Math.sign(left - right) === Math.sign(a - b)) return "";
    return left === right ? "=" : a === b ? "≠" : "↕";
  });
}
function exportReplay(data, omit) {
  if (omit < 0 || data.kind === "stations") return data;
  check(data.rows.length > 1);
  return {
    ...data,
    rows: data.rows
      .filter((_, i) => i !== omit)
      .map(([, a, b], i) => ["G" + (i + 1), a, b]),
  };
}
if (typeof module !== "undefined")
  module.exports = {
    sensitivity,
    parseReplay,
    compareRows,
    exportReplay,
    saturdays,
    allocation,
  };
else startReplay();

function startReplay() {
  const example = {
    schema,
    kind: "ballots",
    rows: [
      ["G1", 12, 5],
      ["G2", 1, 3],
      ["G3", 2, 4],
    ],
  };
  let original,
    data,
    index = 0,
    omit = -1,
    request = 0,
    loaded = false,
    issue = "";
  const station = () => data.kind === "stations";
  const fmt = (n) => n.toLocaleString("en-US");
  const name = (i) => ["A", "B"][i];
  const stop = (i) =>
    i === 0
      ? tr("잠실새내", "Jamsilsaenae", "蚕室セネ")
      : tr("종합운동장", "Sports Complex", "総合運動場");
  const cards = ([a, b]) => {
    if (a === b)
      return tr(
        "두 역의 엽서 수가 같습니다.",
        "Both stations have the same number of postcards.",
        "両駅のはがきは同数です。",
      );
    const s = stop(a > b ? 0 : 1),
      d = fmt(Math.abs(a - b));
    return tr(
      s + "역이 " + d + "장 앞섭니다.",
      s +
        " leads by " +
        d +
        " postcard" +
        (Math.abs(a - b) === 1 ? "" : "s") +
        ".",
      s + "駅が" + d + "枚上回ります。",
    );
  };
  const tie = () => tr("동률", "Tie", "同数");
  const higher = ([a, b]) =>
    a === b
      ? tie()
      : name(a > b ? 0 : 1) +
        (station()
          ? tr(" 더 많음", " higher", " が多い")
          : tr(" 우세", " leads", " が上回る"));
  const bar = ([a, b]) => {
    const width = a + b ? (100 * a) / (a + b) : 0;
    return (
      '<div class="split" aria-hidden="true"><i style="width:' +
      width +
      '%"></i><i style="width:' +
      (a + b ? 100 - width : 0) +
      '%"></i></div>'
    );
  };
  function metric(title, values, extra = "", postcard = false) {
    if (station()) {
      const side = (i) =>
        "<b>" +
        name(i) +
        " · " +
        stop(i) +
        "<span>" +
        fmt(values[i]) +
        (postcard ? tr("장", "", "枚") : "") +
        "</span></b>";
      return (
        '<section class="metric rail"><h2>' +
        title +
        "</h2><small>" +
        extra +
        '</small><div class="values">' +
        side(0) +
        side(1) +
        "</div>" +
        bar(values) +
        "</section>"
      );
    }
    return (
      '<section class="metric"><h2>' +
      title +
      '</h2><div class="values"><b>' +
      name(0) +
      " · " +
      fmt(values[0]) +
      "</b><strong>" +
      higher(values) +
      "</strong><b>" +
      name(1) +
      " · " +
      fmt(values[1]) +
      "</b></div>" +
      bar(values) +
      "<small>" +
      extra +
      "</small></section>"
    );
  }
  function load(value, file) {
    original = value;
    loaded = file;
    issue = "";
    reset();
  }
  function reset() {
    $("invalid").textContent = "";
    $("save").disabled = $("pick").disabled = $("chart").inert = false;
    data = structuredClone(original);
    index = 0;
    omit = -1;
    selectRow();
    render();
  }
  function selectRow() {
    const [, a, b] = data.rows[index];
    for (const el of [$("countA"), $("countB")])
      el.removeAttribute("aria-invalid");
    $("countA").value = a;
    $("countB").value = b;
    $("pick").replaceChildren(
      ...data.rows.map(
        ([id], i) => new Option(id + (i === omit ? " −" : ""), i),
      ),
    );
    $("pick").value = index;
    $("cap").value = data.limit ?? 100;
  }
  function render() {
    const rail = station();
    const text = (id, ...words) => ($(id).textContent = tr(...words));
    text("openText", "JSON 열기", "Open JSON", "JSONを開く");
    text("reset", "원래대로", "Reset", "元に戻す");
    text("original", "원본 JSON 저장", "Save original JSON", "元のJSONを保存");
    text("save", "현재 JSON 저장", "Save current JSON", "現在のJSONを保存");
    text("example", "가상 예시로", "Try sample", "架空の例に戻る");
    text(
      "privacy",
      "64 KiB 이하의 활동 파일만 열 수 있습니다. 파일은 이 기기에서만 처리합니다.",
      "Open activity JSON up to 64 KiB. Files stay on this device.",
      "64 KiB以下の活動ファイルをこの端末内だけで処理します。",
    );
    $("error").textContent = issue
      ? tr(
          "파일을 열 수 없습니다. 형식과 크기를 확인하세요. 기존 결과는 그대로입니다.",
          "Cannot open file. Check the format and size. Current results kept.",
          "ファイルの形式とサイズを確認してください。現在の結果を保持します。",
        )
      : "";
    $("source").textContent = rail
      ? data.year +
        tr(
          " · 승하차 기록과 가상 배부량",
          " · Station records & model",
          " · 乗降記録と仮想配布数",
        )
      : loaded
        ? tr(
            "가상 투표 · 파일",
            "Simulated ballots · file",
            "架空の投票・ファイル",
          )
        : tr(
            "가상 투표 · 예시",
            "Simulated ballots · sample",
            "架空の投票・例",
          );
    $("question").textContent = rail
      ? tr(
          "더 많이 내린 역에서 엽서도 더 많이 나눠 줄까요?",
          "Do more exits mean more postcards?",
          "降車回数が多い駅ほど、配るはがきも多い？",
        )
      : tr(
          "표가 더 많아도 질 수 있을까요?",
          "Can more votes still mean a loss?",
          "得票が多くても負ける？",
        );
    $("model").hidden = $("seoul").hidden = !rail;
    $("editing").hidden = rail;
    text(
      "seoul",
      "서울 열린데이터광장 · OA-12921 ↗",
      "Seoul Open Data · OA-12921 ↗",
      "ソウル開かれたデータ広場 · OA-12921 ↗",
    );
    text(
      "capLabel",
      "역별 하루 배부 상한",
      "Daily cap per station",
      "各駅の1日当たりの上限",
    );
    $("editTitle").textContent = rail
      ? tr("하루씩 계산해 보기", "Inspect a day", "日別の計算")
      : tr("구역별 표 바꾸기", "Edit a district", "地区別に票を変更");
    $("pick").setAttribute(
      "aria-label",
      rail
        ? tr("토요일", "Saturday", "土曜日")
        : tr("구역", "District", "地区"),
    );
    $("context").textContent = rail
      ? tr(
          "서울 2호선 217 잠실새내역과 218 종합운동장역의 토요일 13~14시 하차 횟수입니다. 파일의 출처는 별도로 검증하지 않습니다. 개인의 이동 경로나 방문 목적은 알 수 없습니다. 배부량은 가정입니다.",
          "Line 2 · 217 Jamsilsaenae and 218 Sports Complex. Saturday exits, 13:00–14:00 Seoul time. File provenance is not verified. Counts reveal neither individual routes nor intent. Allocation is hypothetical.",
          "ソウル2号線の217蚕室セネ駅と218総合運動場駅。土曜13〜14時の降車回数です。ファイルの出所は未確認です。個人の経路や目的は分かりません。配布数は仮定です。",
        )
      : tr(
          "동률인 구역은 어느 쪽의 승수에도 넣지 않습니다. 이 실험은 실제 선거 결과가 아닙니다.",
          "Tied districts give neither side a win. These are simulated ballots, not election results.",
          "同数の地区はどちらの勝ちにも含めません。実際の選挙結果ではなく架空の投票です。",
        );
    if ($("save").disabled) edit();
    draw();
  }
  function drawGaps(all) {
    const gaps = data.rows.map(
      ([, a, b]) =>
        all[0] - all[1] - allocation(a, data.limit) + allocation(b, data.limit),
    );
    const max = Math.max(1, ...gaps.map(Math.abs));
    const plot = $("gaps");
    if (!plot.childElementCount)
      plot.replaceChildren(...gaps.map(() => document.createElement("i")));
    gaps.forEach((g, i) => {
      const col = plot.children[i];
      col.className =
        (g < 0 ? "lower" : g === 0 ? "level" : "upper") +
        (i === omit ? " active" : "");
      col.style.height =
        g === 0 ? "2px" : "max(3px," + (Math.abs(g) * 47) / max + "%)";
      col.title = data.rows[i][0] + " · " + cards(compareRows(data, i).units);
    });
    $("gapLegend").textContent = tr(
      "토요일을 한 번에 하루씩 뺀 뒤의 엽서 수 차이 · 위는 A, 아래는 B가 앞서고 가운데는 동률입니다.",
      "Postcard gap after omitting each Saturday separately. Above: A leads. Below: B leads. Center: tie.",
      "各土曜を1日ずつ除いたときのはがきの差。上はA、下はBが多く、中央は同数です。",
    );
    $("axis").replaceChildren(
      ...[0, 13, 26, 39, 51].map((i) => {
        const t = document.createElement("span");
        t.textContent = data.rows[i][0].slice(5);
        return t;
      }),
    );
    $("gapLegend").textContent +=
      " " +
      tr(
        "최대 격차 " + fmt(Math.max(...gaps.map(Math.abs))) + "장",
        "Largest gap: " + fmt(Math.max(...gaps.map(Math.abs))),
        "最大差 " + fmt(Math.max(...gaps.map(Math.abs))) + "枚",
      );
  }
  function showDays(marks, units) {
    const n = marks.filter(Boolean).length;
    const all = compareRows(data).units;
    drawGaps(all);
    $("sensitiveTitle").textContent =
      tr(
        "하루를 뺐을 때 엽서 수 순위가 바뀌는 경우",
        "Omissions that change the postcard ranking",
        "除くとはがきの枚数の順位が変わる日",
      ) +
      " · " +
      n +
      " / 52";
    $("dayHelp").textContent =
      (n
        ? tr(
            "날짜를 눌러 하루만 빼 보세요. ↕ 순위 역전 · = 동률 · ≠ 동률 해소",
            "Choose one date to omit. ↕ reversal · = tie · ≠ tie broken",
            "日付を選んで1日だけ除外。↕ 逆転・= 同数・≠ 同数解消",
          )
        : tr(
            "어느 하루를 빼도 순위는 그대로입니다.",
            "No single omission changes the ranking.",
            "どの1日を除いても順位は変わりません。",
          )) +
      tr(
        " 저장할 때는 52일을 모두 포함합니다.",
        " Saved files always include all 52 days.",
        " 保存時は全52日を含みます。",
      );
    const days = $("days");
    days.hidden = !n;
    if (days.dataset.key !== marks.join("|")) {
      days.dataset.key = marks.join("|");
      days.replaceChildren(
        ...marks.flatMap((mark, i) => {
          if (!mark) return [];
          const b = document.createElement("button");
          b.dataset.row = i;
          b.onclick = () => toggleDay(i);
          return [b];
        }),
      );
    }
    for (const b of days.children) {
      const i = Number(b.dataset.row);
      b.textContent = marks[i] + " " + data.rows[i][0].slice(5);
      b.setAttribute("aria-pressed", String(omit === i));
      b.setAttribute(
        "aria-label",
        data.rows[i][0] + " · " + cards(compareRows(data, i).units),
      );
    }
    const line = (v) =>
      "A " + fmt(v[0]) + " : B " + fmt(v[1]) + " · " + cards(v);
    $("dayResult").textContent =
      tr("전체 ", "All ", "全日 ") +
      line(all) +
      (omit < 0
        ? ""
        : "\n" +
          data.rows[omit][0] +
          tr(" 제외 → ", " omitted → ", " 除外 → ") +
          line(units));
    if (omit >= 0) {
      const shift = units[0] - units[1] - (all[0] - all[1]);
      const side = name(shift > 0 ? 0 : 1),
        amount = fmt(Math.abs(shift));
      $("dayResult").textContent +=
        "\n" +
        (shift
          ? tr(
              "두 역의 격차가 " +
                side +
                " 쪽으로 " +
                amount +
                "장 움직였습니다.",
              "The gap shifted by " + amount + " toward " + side + ".",
              "差は" + side + "側に" + amount + "枚動きました。",
            )
          : tr(
              "격차는 그대로입니다.",
              "The gap is unchanged.",
              "差は変わりません。",
            ));
    }
    $("restoreDay").hidden = omit < 0;
    $("restoreDay").textContent = tr(
      "52일 모두 복원",
      "Restore all 52 days",
      "全52日に戻す",
    );
    $("omitDay").textContent =
      omit === index
        ? $("restoreDay").textContent
        : data.rows[index][0] + tr("만 빼기", " · Omit this day", "だけ除外");
  }
  function toggleDay(i) {
    index = i;
    omit = omit === i ? -1 : i;
    selectRow();
    draw();
    const chart = $("chart"),
      row = chart.children[i];
    chart.scrollTop +=
      row.getBoundingClientRect().top - chart.getBoundingClientRect().top;
    (omit < 0 ? $("dayResult") : $("restoreDay")).scrollIntoView({
      block: "nearest",
    });
  }
  $("restoreDay").onclick = () => {
    const i = omit;
    toggleDay(i);
    ($("days").querySelector('[data-row="' + i + '"]') || $("omitDay")).focus();
  };
  $("omitDay").onclick = () => toggleDay(index);
  function draw() {
    const rail = station();
    const { totals, wins, ties, units } = compareRows(data, omit);
    const count = data.rows.length - Number(omit >= 0);
    const scope = rail
      ? tr(count + "일", count + " days", count + "日")
      : tr(count + "개 구역", count + " districts", count + "地区");
    const tieLabel = tie() + " " + ties;
    $("summary").innerHTML =
      metric(
        rail
          ? tr("하차 횟수 합계", "Total exits", "降車回数の合計")
          : tr("총득표", "Total votes", "総得票"),
        totals,
        scope,
      ) +
      metric(
        rail
          ? tr(
              "하차가 더 많았던 날",
              "Days with more exits",
              "降車回数が多かった日",
            )
          : tr("이긴 구역 수", "Districts won", "勝った地区数"),
        wins,
        tieLabel,
      ) +
      (rail
        ? metric(
            tr("엽서 수 · 모의 계산", "Simulated postcards", "はがきの試算"),
            units,
            tr(
              "하루 최대 " + data.limit + "장",
              "Daily cap " + data.limit,
              "1日の上限 " + data.limit + "枚",
            ),
            true,
          )
        : "");
    const margin = Math.abs(totals[0] - totals[1]);
    const lead = name(totals[0] > totals[1] ? 0 : 1);
    const winner = name(wins[0] > wins[1] ? 0 : 1);
    const verdict = rail
      ? cards(units)
      : margin
        ? tr(
            lead + "의 총득표가 " + fmt(margin) + "표 더 많습니다.",
            lead +
              " leads by " +
              fmt(margin) +
              (margin === 1 ? " vote." : " votes."),
            lead + "が総得票で" + fmt(margin) + "票上回ります。",
          )
        : tr(
            "총득표가 같습니다.",
            "Vote totals are tied.",
            "総得票は同数です。",
          );
    const outcome =
      wins[0] === wins[1]
        ? tr(
            "두 후보가 이긴 구역 수는 같습니다.",
            "District wins are tied.",
            "勝った地区数は同じです。",
          )
        : tr(
            "구역 수로는 " +
              winner +
              " 우세 (" +
              Math.max(...wins) +
              "곳 대 " +
              Math.min(...wins) +
              "곳)",
            "Districts: " +
              winner +
              " leads " +
              Math.max(...wins) +
              " to " +
              Math.min(...wins),
            "勝利地区数は" +
              Math.max(...wins) +
              "対" +
              Math.min(...wins) +
              "で" +
              winner +
              "が上回ります。",
          );
    $("reason").innerHTML =
      "<strong>" +
      verdict +
      "</strong> " +
      (rail
        ? tr(
            "파일에 기록된 각 역의 하루 하차 횟수에 5%를 곱해 소수점을 버리고, 하루 최대 " +
              data.limit +
              "장까지만 나눠 준다고 가정합니다.",
            "We take 5% of each station’s recorded daily exits, round down and cap the simulation at " +
              data.limit +
              " postcards per station per day.",
            "各駅の1日の降車回数の5%を小数点以下切り捨てで計算し、1駅1日" +
              data.limit +
              "枚を上限とする試算です。",
          )
        : "<strong>" +
          outcome +
          "</strong> " +
          tr(
            "한 표 차이든 큰 차이든 한 구역에서 이기면 1승입니다.",
            "Each district counts once, regardless of the margin.",
            "票差にかかわらず、1地区で勝つと1勝です。",
          ));
    $("basis").textContent = rail
      ? tr("토요일별 하차 횟수", "Saturday exits", "土曜の降車回数")
      : tr("구역별 득표", "Votes by district", "地区別の得票");
    if (rail) {
      const capped = [1, 2].map(
        (j) =>
          data.rows.filter(
            (r, i) => i !== omit && Math.floor(r[j] / 20) > data.limit,
          ).length,
      );
      const [x, y] = capped;
      $("reason").append(
        document.createElement("br"),
        tr(
          "상한 때문에 엽서 수가 줄어든 날은 A " +
            x +
            "일, B " +
            y +
            "일입니다.",
          "Days with fewer postcards due to the cap: A " + x + ", B " + y + ".",
          "上限で枚数が減った日はAが" + x + "日、Bが" + y + "日です。",
        ),
      );
    } else if (count <= 8) {
      const chips = document.createElement("div");
      chips.className = "districtMargins";
      for (const [i, [id, a, b]] of data.rows.entries()) {
        if (i === omit) continue;
        const chip = document.createElement("span");
        chip.className = a === b ? "" : a > b ? "first" : "second";
        const d = fmt(Math.abs(a - b));
        chip.textContent =
          id +
          " · " +
          (a === b
            ? tie()
            : name(a > b ? 0 : 1) +
              tr(" " + d + "표 차", " by " + d, " " + d + "票差"));
        chips.append(chip);
      }
      $("reason").append(chips);
    }
    const marks = sensitivity(data);
    $("sensitivity").hidden = !rail;
    if (rail) showDays(marks, units);
    const chart = $("chart");
    if (chart.children.length !== data.rows.length) {
      chart.replaceChildren(
        ...data.rows.map((_, i) => {
          const button = document.createElement("button");
          button.onclick = () => pick(i);
          return button;
        }),
      );
    }
    data.rows.forEach(([id, a, b], i) => {
      const button = chart.children[i];
      button.setAttribute("aria-pressed", String(i === index));
      button.className = i === omit ? "excluded" : "";
      if (marks[i]) button.classList.add("sensitive");
      const result =
        i === omit
          ? tr("제외", "Omitted", "除外")
          : a === b
            ? "="
            : name(a > b ? 0 : 1);
      button.innerHTML =
        "<b>" +
        (rail ? id.slice(5) + (marks[i] ? " " + marks[i] : "") : id) +
        "</b><span>" +
        fmt(a) +
        "</span>" +
        bar([a, b]) +
        "<span>" +
        fmt(b) +
        "</span><strong>" +
        result +
        "</strong>";
      button.setAttribute(
        "aria-label",
        id +
          ", " +
          name(0) +
          " " +
          fmt(a) +
          ", " +
          name(1) +
          " " +
          fmt(b) +
          ", " +
          (result === "=" ? tie() : result) +
          (marks[i]
            ? tr(
                " · 이날 제외 시 가상 배부량 ",
                " · Simulated units without this day ",
                " · この日を除く仮想配布数 ",
              ) + higher(compareRows(data, i).units)
            : ""),
      );
    });
    const [id, a, b] = data.rows[index];
    $("omit").disabled = $("save").disabled || data.rows.length === 1;
    $("omit").textContent =
      omit === index
        ? tr("다시 포함", "Include again", "再び含める")
        : tr(id + "만 빼기", "Omit " + id + " only", id + "だけ除外");
    $("pick").options[index].textContent = id + (index === omit ? " −" : "");
    $("detail").textContent = rail
      ? [a, b]
          .map(
            (n, i) =>
              name(i) +
              " · " +
              fmt(n) +
              " × 5% → " +
              fmt(Math.floor((n * 5) / 100)) +
              " → " +
              fmt(allocation(n, data.limit)),
          )
          .join("\n")
      : omit < 0
        ? tr("지금 한 구역을 빼면", "Without this district", "この地区を除くと")
        : tr("모두 포함하면", "With all districts", "全地区を含めると");
    if (!rail) {
      const alt = compareRows(data, omit < 0 ? index : -1);
      $("detail").textContent =
        data.rows.length === 1
          ? tr(
              "한 구역은 남겨야 합니다.",
              "Keep at least one district.",
              "最低1地区が必要です。",
            )
          : (omit < 0
              ? id + " · "
              : data.rows[omit][0] +
                tr(" 제외 중 · ", " omitted · ", " 除外中 · ")) +
            $("detail").textContent +
            "\n" +
            tr("총득표 ", "Votes ", "総得票 ") +
            alt.totals.join(" : ") +
            " · " +
            higher(alt.totals) +
            "\n" +
            tr("승리 구역 ", "Wins ", "勝利地区 ") +
            alt.wins.join(" : ") +
            " · " +
            higher(alt.wins);
    }
    $("explain").textContent = rail
      ? tr(
          "각 역의 하루 하차 횟수에 5%를 곱하고 소수점을 버린 뒤 상한을 적용합니다.",
          "Take 5% of each station’s exits per day, round down, then apply the cap.",
          "駅ごとに各日の降車回数の5%を切り捨ててから上限を適用します。",
        )
      : omit >= 0
        ? tr(
            "현재 JSON에는 제외한 구역을 빼고 G1부터 다시 번호를 매깁니다.",
            "Current JSON omits that district and renumbers from G1.",
            "現在のJSONでは除外した地区を省き、G1から番号を振り直します。",
          )
        : tr(
            "막대는 각 구역에서 A와 B가 받은 표의 비율입니다. 등호(=)는 동률입니다.",
            "Bars show each district’s vote split. = means a tie.",
            "棒は各地区の得票割合、＝は同数です。",
          );
  }
  function pick(i) {
    index = i;
    selectRow();
    draw();
    const row = $("chart").children[i];
    row.scrollIntoView({ block: "nearest" });
    if (innerWidth < 760)
      $("workspace")
        .querySelector("section")
        .scrollIntoView({ block: "nearest" });
  }
  $("pick").onchange = () => pick(Number($("pick").value));
  function edit() {
    const fields = [$("countA"), $("countB")];
    const valid = fields.every(
      (el) => /^\d+$/.test(el.value) && validCount(el.valueAsNumber),
    );
    for (const el of fields)
      el.setAttribute(
        "aria-invalid",
        String(!el.validity.valid || !/^\d+$/.test(el.value)),
      );
    $("invalid").textContent = valid
      ? ""
      : tr(
          "0~5,000,000 사이의 정수를 입력하세요. 마지막 결과를 표시합니다.",
          "Enter whole numbers from 0 to 5,000,000. Last valid results shown.",
          "0〜5,000,000の整数を入力してください。直前の結果を表示中です。",
        );
    $("save").disabled = $("omit").disabled = $("pick").disabled = !valid;
    $("chart").inert = !valid;
    if (valid) {
      data.rows[index][1] = fields[0].valueAsNumber;
      data.rows[index][2] = fields[1].valueAsNumber;
      draw();
    }
  }
  $("countA").oninput = $("countB").oninput = edit;
  $("cap").onchange = () => {
    data.limit = Number($("cap").value);
    draw();
  };
  $("omit").onclick = () => {
    omit = omit === index ? -1 : index;
    selectRow();
    draw();
  };
  $("reset").onclick = reset;
  $("example").onclick = () => {
    request++;
    load(example, false);
  };
  $("replayFile").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const token = ++request;
    try {
      check(file.size <= maxBytes);
      const parsed = parseReplay(await file.arrayBuffer());
      if (token === request) load(parsed, true);
    } catch {
      if (token === request) {
        issue = "invalid";
        render();
      }
    }
  };
  function download(value, tag) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(value)], { type: "application/json" }),
    );
    link.download = value.kind + "-" + tag + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  $("original").onclick = () => download(original, "original");
  $("save").onclick = () => download(exportReplay(data, omit), "current");
  site.onchange = () => {
    render();
    site.remember({});
  };
  window.addEventListener("hashchange", () => {
    site.read();
    render();
  });
  load(example, false);
}
