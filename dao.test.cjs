const assert = require("node:assert/strict");
const { simulate, parseSnapshot } = require("./dao");
const members = [10000, 100, 100, 100, 100].map((power, i) => ({
  power,
  choice: i ? "B" : "A",
}));
const run = (rows, q = 50) => simulate(rows, 100, q);
assert.deepEqual(
  run(members).map((r) => [r.A, r.B, r.winner]),
  [
    [1, 4, "B"],
    [10000, 400, "A"],
    [100, 40, "A"],
    [100, 400, "B"],
  ],
);
const delegated = members.map((m, i) => ({ ...m, delegate: i === 0 ? 1 : i }));
assert.equal(run(delegated)[3].B, 500);
assert.equal(run(delegated)[1].largest, (100 * 10100) / 10400);
assert.throws(() =>
  run([
    { ...members[0], delegate: 1 },
    { ...members[1], delegate: 0 },
  ]),
);
assert.throws(() =>
  run([
    { ...members[0], delegate: 1 },
    { ...members[1], delegate: 2 },
    members[2],
  ]),
);
const absent = [{ power: 100, choice: null }, ...members.slice(1)];
assert.equal(run(absent, 80)[1].winner, "B");
assert.equal(run(absent, 81)[1].winner, "quorum");
assert.equal(run(absent.slice(0, 1), 0)[1].winner, "none");
assert.equal(
  run([
    { power: 1, choice: "A" },
    { power: 1, choice: "B" },
  ])[2].winner,
  "tie",
);
const vote = {
  proposal: { id: "test", type: "single-choice", choices: ["tools", "docs"] },
  choice: 1,
  voter: "demo",
  vp: 1.25,
};
const parse = (votes) => parseSnapshot({ data: { votes } });
assert.equal(simulate(parse([vote]).members, 1, 99, false)[1].turnout, null);
for (const patch of [
  { choice: 3 },
  { choice: [1] },
  { vp: -1 },
  { vp: "1" },
  { voter: "DEMO" },
  { proposal: { ...vote.proposal, id: "other" } },
  { proposal: { ...vote.proposal, type: "weighted" } },
])
  assert.throws(() => parse([vote, { ...vote, voter: "second", ...patch }]));
assert.throws(() => parse([]));
for (let n = 1; n <= 100; n++) {
  const rows = Array.from({ length: n }, (_, i) => ({
    power: i + 1,
    choice: ["A", "B", null][i % 3],
  }));
  for (const r of run(rows))
    assert.ok(r.A + r.B <= r.total + 1e-8 && r.turnout <= 100.000001);
}
console.log("DAO rules, delegation, quorum and Snapshot checks passed");
