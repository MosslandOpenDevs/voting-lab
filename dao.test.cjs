const assert = require("node:assert/strict");
const {
  simulate,
  parseSnapshot,
  splitWallets,
  niceValues,
  balanceSteps,
  walletSteps,
  formatAccounts,
  parseAccounts,
} = require("./dao");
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
assert.throws(() => parse([null]), /Invalid vote/);

// By hand, with four accounts of 100 for B: tokens tie at 400, and square
// roots tie at 1,600 because 40 = 4 x 10. One vote each and a cap of 100
// never let one account outweigh four.
const plain = members.map((m, i) => ({ ...m, delegate: i }));
const steps = (list) =>
  list.map((rule) => rule.map((s) => [s.from, s.outcome]));
assert.deepEqual(steps(balanceSteps(plain, 100, 50)), [
  [[1, "B"]],
  [
    [1, "B"],
    [400, "tie"],
    [401, "A"],
  ],
  [
    [1, "B"],
    [1600, "tie"],
    [1601, "A"],
  ],
  [[1, "B"]],
]);
// The same 10,000 tokens in five wallets outvote four accounts, and reach
// 5 x 100 under the cap. Square roots grow to 5 x sqrt(2,000) = 223.6.
assert.deepEqual(steps(walletSteps(plain, 100, 50)), [
  [
    [1, "B"],
    [4, "tie"],
    [5, "A"],
  ],
  [[1, "A"]],
  [[1, "A"]],
  [
    [1, "B"],
    [4, "tie"],
    [5, "A"],
  ],
]);
const wallets = run(splitWallets(plain, 5));
assert.deepEqual(
  wallets.map((r) => [Math.round(r.A * 10) / 10, r.B, r.winner]),
  [
    [5, 4, "A"],
    [10000, 400, "A"],
    [223.6, 40, "A"],
    [500, 400, "A"],
  ],
);
// An inactive holder does not decide, but a large balance blocks the quorum:
// 400 of 800 tokens is half, and 40 of 80 is half for square roots.
const away = [{ power: 10000, choice: null, delegate: 0 }, ...plain.slice(1)];
assert.deepEqual(steps(balanceSteps(away, 100, 50)), [
  [[1, "B"]],
  [
    [1, "B"],
    [401, "quorum"],
  ],
  [
    [1, "B"],
    [1601, "quorum"],
  ],
  [[1, "B"]],
]);
// Every step agrees with counting each balance one by one.
for (const rows of [
  plain,
  away,
  plain.map((m, i) => ({ ...m, delegate: i > 2 ? 0 : i })),
])
  for (const quorum of [0, 50, 90]) {
    const found = balanceSteps(rows, 100, quorum);
    for (let power = 1; power <= 2500; power++)
      run([{ ...rows[0], power }, ...rows.slice(1)], quorum).forEach((r, i) =>
        assert.equal(
          r.winner,
          found[i].findLast((s) => s.from <= power).outcome,
          `${power} ${i}`,
        ),
      );
  }
assert.equal(niceValues[0], 1);
assert.equal(niceValues.at(-1), 20000);
assert.ok(niceValues.every((x, i) => !i || x > niceValues[i - 1]));
// Wallets of a delegating holder all follow the same account.
const guided = plain.map((m, i) => ({ ...m, delegate: i === 0 ? 2 : i }));
assert.equal(run(splitWallets(guided, 3))[1].controlled[2], 10100);

for (const text of ["10000A.100B.100B.100B.100B", "10000A3.100B3.100B.100N.7A"])
  assert.equal(formatAccounts(parseAccounts(text)), text);
for (const text of [
  "",
  "1A.1B",
  "0A.1B.1B.1B.1B",
  "20001A.1B.1B.1B.1B",
  "1A2.1B1.1B.1B.1B",
  "1A2.1B3.1B.1B.1B",
  "1C.1B.1B.1B.1B",
  "1A.1B.1B.1B.1B.1B",
])
  assert.throws(() => parseAccounts(text), undefined, text);
console.log("DAO rules, delegation, quorum and Snapshot checks passed");
