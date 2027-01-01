const assert = require("node:assert/strict"),
  { days, dump } = require("./evidence-data"),
  { csv, splitPoints, session, replayPass, readLog } = require("./evidence");
assert.equal(days.length, 26);
days.forEach((d, i) => {
  assert.equal(
    d.date,
    new Date(Date.UTC(2026, 6, 6 + i * 7)).toISOString().slice(0, 10),
  );
  for (const top of [1, 10, 25]) {
    let last = 10000;
    for (let k = 0; k <= 100; k++) {
      const r = splitPoints(d, top, k);
      assert.equal(r.points + r.rest, 10000);
      assert.ok(r.points <= last && r.points >= 0);
      assert.ok(
        Math.abs(
          r.points -
            100 *
              ((k * Math.ceil((d.n * top) / 100)) / d.n +
                ((100 - k) * d.top[top]) / d.bytes),
        ) < 0.50001,
      );
      last = r.points;
    }
  }
});
assert.equal(csv(10, 30).split("\r\n").length, 27);
assert.equal(splitPoints(days[25], 10, 30).points, 5042);
for (const r of dump) {
  assert.ok(r.allFor);
  assert.equal(r.size, 2);
  assert.equal(session(r, 0, "balance", 34).used, 10898896676301n);
  for (const [absent, q, outcome] of [
    [0, 34, "met"],
    [0, 35, "short"],
    [1, 3, "short"],
    [2, 30, "met"],
    [3, 0, "empty"],
  ])
    assert.equal(session(r, absent, "balance", q).outcome, outcome);
  assert.equal(session(r, 0, "totalSupply", 1).outcome, "short");
  assert.equal(
    session({ votes: ["5000000", "0"] }, 0, "totalSupply", 1).outcome,
    "met",
  );
}
assert.deepEqual(
  replayPass(["use", "issue", "use", "other", "show", "use", "use"]).results,
  ["missing", "issued", "unseen", "wrong", "ready", "accepted", "repeat"],
);
assert.equal(
  replayPass(["issue", "show", "expire", "use"]).results.at(-1),
  "late",
);
for (const v of [
  "",
  "[]",
  "{}",
  "[0]",
  '["unknown"]',
  '["issue","issue"]',
  JSON.stringify(Array(51).fill("use")),
])
  assert.throws(() => readLog(v));
console.log(
  "26 Mondays × 303 allocations, quorum boundaries and pass transitions passed",
);
const { spread, deviceAverages } = require("./evidence");
assert.deepEqual(spread([2, 4]), { min: 2, max: 4, sd: 1 });
for (const day of days)
  for (const k of [1, 10, 25]) {
    const n = Math.ceil((day.n * k) / 100);
    for (const equal of [0, 30, 100]) {
      const a = deviceAverages(day, k, equal, 1),
        b = deviceAverages(day, k, equal, n);
      assert.equal(b.perOwner, b.first);
      assert.equal(a.perOwner, splitPoints(day, k, equal).points);
      assert.equal(a.devices, n);
      assert.ok(Math.abs(a.first * n + a.other * (day.n - n) - 10000) < 1e-8);
      assert.equal(a.equalUnit, (equal * 100) / day.n);
      assert.equal(a.gap, b.gap);
    }
    assert.throws(() => deviceAverages(day, k, 50, n + 1));
  }
assert.deepEqual(dump[0].votes, dump[1].votes);

{
  const { trafficDocument, checkTraffic } = require("./evidence");
  const handoff = JSON.stringify(trafficDocument());
  assert.ok(checkTraffic(handoff));
  assert.ok(checkTraffic(JSON.stringify(trafficDocument(), null, 2)));
  for (const bad of [
    "",
    null,
    {},
    "[]",
    handoff.replace("2026-12-28", "2026-12-29"),
    handoff.replace('{"schema":', '{"id":"extra","schema":'),
    handoff.replace('{"schema":', '{"schema":"other","schema":'),
    handoff + "x".repeat(16384),
  ]) {
    assert.equal(checkTraffic(bad), false);
  }
}

{
  const {
    missingTraffic,
    trafficDocument,
    checkedBackup,
  } = require("./evidence");
  const text = JSON.stringify(trafficDocument());
  assert.equal(missingTraffic(text), null);
  const d = trafficDocument();
  for (const [i, row] of d.days.entries()) {
    const missing = { ...d, days: d.days.filter((_, j) => i !== j) };
    const raw = JSON.stringify(missing);
    assert.deepEqual(missingTraffic(raw), [row.date]);
    for (const corrupt of [
      { ...missing, days: [] },
      { ...missing, days: missing.days.slice().reverse() },
      { ...missing, days: [missing.days[0], ...missing.days] },
      { ...missing, extra: 1 },
      { ...missing, snapshot: "0" },
      {
        ...missing,
        days: [{ ...missing.days[0], bytes: 1 }, ...missing.days.slice(1)],
      },
    ])
      assert.equal(missingTraffic(JSON.stringify(corrupt)), null);
    assert.equal(
      missingTraffic(raw.replace('{"schema"', '{"schema":"bad","schema"')),
      null,
    );
  }
  checkedBackup().then((backup) => assert.equal(backup, text));
}
