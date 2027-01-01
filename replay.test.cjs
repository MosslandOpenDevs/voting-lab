const assert = require("node:assert/strict");
const {
  sensitivity,
  parseReplay,
  compareRows,
  exportReplay,
  saturdays,
  allocation,
} = require("./replay");
const { simulate } = require("./dao");
const schema = "mossland.decisions.v1";
const ballots = {
  schema,
  kind: "ballots",
  rows: [
    ["G1", 12, 5],
    ["G2", 1, 3],
    ["G3", 2, 4],
  ],
};
function stationFixture(year = 2024) {
  return {
    schema,
    kind: "stations",
    source: "OA-12921",
    year,
    stations: [217, 218],
    hour: 13,
    percent: 5,
    limit: 100,
    rows: saturdays(year).map((day, i) => [
      day,
      ...(i % 2 ? [100, 200] : [5000, 2000]),
    ]),
  };
}
const encode = (x) => Buffer.from(JSON.stringify(x));
function run() {
  assert.deepEqual(sensitivity(ballots), []);
  const trial = stationFixture();
  trial.rows = trial.rows.map(([date]) => [date, 0, 0]);
  assert.ok(sensitivity(trial).every((x) => !x));
  trial.rows[0][1] = 40;
  trial.rows[1][2] = 40;
  assert.deepEqual(sensitivity(trial).filter(Boolean), ["≠", "≠"]);
  trial.rows[2][1] = 20;
  assert.deepEqual(sensitivity(trial).filter(Boolean), ["↕", "="]);
  sensitivity(trial).forEach((mark, i) => {
    const [a, b] = compareRows(trial, i).units;
    assert.equal(mark, a < b ? "↕" : a === b ? "=" : "");
  });
  const parse = (x) => parseReplay(encode(x));
  const reject = (x) => assert.throws(() => parse(x));
  assert.deepEqual(parse(ballots), ballots);
  assert.deepEqual(compareRows(ballots), {
    totals: [15, 12],
    wins: [1, 2],
    ties: 0,
    units: [0, 0],
  });
  const minus = exportReplay(ballots, 0);
  assert.deepEqual(minus.rows, [
    ["G1", 1, 3],
    ["G2", 2, 4],
  ]);
  assert.deepEqual(compareRows(minus), compareRows(ballots, 0));
  for (const year of [2023, 2024, 2025]) {
    const data = stationFixture(year);
    assert.equal(data.rows.length, 52);
    assert.equal(
      data.rows[0][0],
      { 2023: "2023-01-07", 2024: "2024-01-06", 2025: "2025-01-04" }[year],
    );
    assert.equal(
      data.rows.at(-1)[0],
      { 2023: "2023-12-30", 2024: "2024-12-28", 2025: "2025-12-27" }[year],
    );
    assert.deepEqual(compareRows(parse(data)), {
      totals: [132600, 57200],
      wins: [26, 26],
      ties: 0,
      units: [2730, 2860],
    });
    for (const limit of [100, 250, 275])
      assert.equal(parse({ ...data, limit }).limit, limit);
  }
  for (const n of [0, 1, 19, 20, 21, 1999, 2000, 5000000])
    assert.equal(allocation(n, 100), Math.min(100, Math.floor(n / 20)));
  const file = stationFixture();
  for (const diff of [
    { source: "other" },
    { year: 2026 },
    { year: 2023 },
    { stations: [218, 217] },
    { hour: 14 },
    { limit: 200 },
    { percent: 10 },
    { rows: file.rows.slice(1) },
    { rows: file.rows.slice().reverse() },
    { rows: file.rows.map((r, i) => (i === 3 ? file.rows[2] : r)) },
    { title: "x" },
  ])
    reject({ ...file, ...diff });
  for (const diff of [
    { schema: "v2" },
    { kind: "other" },
    { year: 2024 },
    { source: "OA-12921" },
    { title: "x" },
    { rows: [] },
    { rows: [["G2", 0, 0]] },
    { rows: [["G1", 1, 2, 3]] },
    { rows: [["2024-01-06", 1, 2]] },
  ])
    reject({ ...ballots, ...diff });
  for (const value of [-1, 5000001, null, true, "1", 1.1, 1e20])
    reject({ ...ballots, rows: [["G1", value, 1]] });
  const many = Array.from({ length: 100 }, (_, i) => [
    "G" + (i + 1),
    5000000,
    i % 2 ? 0 : 5000000,
  ]);
  assert.equal(compareRows(parse({ ...ballots, rows: many })).ties, 50);
  reject({ ...ballots, rows: [...many, ["G101", 1, 1]] });
  const raw = JSON.stringify(ballots);
  assert.deepEqual(parseReplay(Buffer.from(raw.padEnd(65536))), ballots);
  for (const bad of [
    "",
    raw.slice(1),
    raw.padEnd(65537),
    raw.replace("12", "12.0000000000000001"),
    raw.replace("{", '{"kind":"ballots",'),
  ])
    assert.throws(() => parseReplay(Buffer.from(bad)));
  assert.throws(() => parseReplay(Buffer.from([0xff])));
  for (const rows of [many, ballots.rows, [["G1", 0, 0]]]) {
    const { totals, wins, ties } = compareRows({ rows });
    const weights = rows.flatMap(([, a, b]) => [
      { choice: "A", power: a },
      { choice: "B", power: b },
    ]);
    const weighted = simulate(weights, 5000000, 0)[1];
    assert.deepEqual(totals, [weighted.A, weighted.B]);
    const equal = simulate(
      rows.map(([, a, b]) => ({
        choice: a === b ? null : a > b ? "A" : "B",
        power: 1,
      })),
      1,
      0,
    )[0];
    assert.deepEqual(wins, [equal.A, equal.B]);
    assert.equal(wins[0] + wins[1] + ties, rows.length);
  }
  console.log(
    "Replay schema, calendar, caps, omission and DAO cross-check passed",
  );
}
module.exports = { stationFixture, ballots };
if (require.main === module) run();
