const {
  count,
  sample,
  profiles,
  smallest,
  methods,
  maxGroups,
  countElection,
  possibleWinners,
  formatBallots,
  parseBallots,
} = require("./voting");
const assert = require("node:assert/strict");
let tested = 0;
// Stars and bars: C(n + 5, 5) distinct frequency vectors.
for (let n = 1; n <= 9; n++) {
  const seen = new Set();
  for (const w of profiles(n)) {
    assert.equal(w.length, 6);
    assert.ok(w.every((x) => Number.isInteger(x) && x >= 0));
    assert.equal(
      w.reduce((a, b) => a + b),
      n,
    );
    const key = w.join(",");
    assert.ok(!seen.has(key), "Duplicate profile " + key);
    seen.add(key);
    const [a, b, c, d, e, f] = w;
    const A = a + d,
      B = b + e,
      C = c + f;
    const first = { A, B, C };
    const last =
      C <= A && C <= B
        ? { A: A + f, B: B + c }
        : B <= A && B < C
          ? { A: A + e, C: C + b }
          : { B: B + a, C: C + d };
    for (const rule of ["plurality", "runoff"]) {
      const rounds = rule === "plurality" ? [first] : [first, last];
      const t = rounds.at(-1);
      const winner = "ABC"
        .split("")
        .find((x) => t[x] === Math.max(...Object.values(t)));
      assert.deepEqual(count(w, rule), { rule, winner, rounds });
    }
    tested++;
  }
  assert.equal(
    seen.size,
    ((n + 1) * (n + 2) * (n + 3) * (n + 4) * (n + 5)) / 120,
  );
}
assert.equal(tested, 5004);
const tie = smallest({ allowTies: true });
assert.deepEqual(tie, [1, 1, 1, 0, 0, 0]);
assert.equal(count(tie, "plurality").winner, "A");
assert.deepEqual(count(tie, "runoff"), {
  rule: "runoff",
  winner: "B",
  rounds: [
    { A: 1, B: 1, C: 1 },
    { A: 1, B: 2 },
  ],
});
for (const w of [
  [],
  sample.map(() => 0),
  [-1, ...sample.slice(1)],
  [100, ...sample.slice(1)],
])
  assert.throws(() => count(w, "plurality"));
console.log(
  tested,
  smallest(),
  ...["plurality", "runoff"].map((r) => JSON.stringify(count(sample, r))),
);
assert.deepEqual(smallest(), sample);
assert.throws(() => count([1, , , , , 0], "plurality"));
assert.throws(() => count(sample, "unknown"));
assert.deepEqual(count([33, 33, 33, 0, 0, 0], "runoff").rounds[1], {
  A: 33,
  B: 66,
});
assert.equal(count([2, 1, 1, 0, 0, 0], "runoff").winner, "A");

// ---- Ranked ballots with any number of blanks ------------------------------
const elect = (text, candidates = "ABC") => ({
  candidates,
  ballots: parseBallots(text, candidates),
});
const winners = (election) =>
  methods.map((m) => countElection(election, m).winner);
const totalsOf = (election, method) =>
  countElection(election, method).rounds.map((r) => r.totals);

// Worked by hand. First choices 4-3-2, so C drops out and both C ballots move
// to B (5-4). One on one, C beats A 5-4 and B 6-3. Points for A are 4 x 2,
// for B 3 x 2 + 2 x 1 and for C 2 x 2 + 7 x 1.
const three = elect("4ACB.3BCA.2CBA");
assert.deepEqual(winners(three), ["A", "B", "B", "C", "C"]);
assert.deepEqual(totalsOf(three, "runoff"), [
  { A: 4, B: 3, C: 2 },
  { A: 4, B: 5 },
]);
assert.deepEqual(totalsOf(three, "borda"), [{ A: 8, B: 8, C: 11 }]);
assert.deepEqual(countElection(three, "borda").places, {
  A: [4, 0, 5],
  B: [3, 2, 4],
  C: [2, 7, 0],
});
assert.deepEqual(totalsOf(three, "pairwise"), [
  { A: 4, B: 5 },
  { A: 4, C: 5 },
  { B: 3, C: 6 },
]);

// Swapping only the lower choices of the B group closes a loop: B beats A
// 5-4, A beats C 7-2 and C beats B 6-3. Nobody beats everyone.
const loop = elect("4ACB.3BAC.2CBA");
assert.deepEqual(winners(loop), ["A", "B", "B", "A", null]);
assert.deepEqual(totalsOf(loop, "pairwise"), [
  { A: 4, B: 5 },
  { A: 7, C: 2 },
  { B: 3, C: 6 },
]);
assert.equal(countElection(loop, "pairwise").cycle, "ACB");
assert.deepEqual(totalsOf(loop, "borda"), [{ A: 11, B: 8, C: 8 }]);

// The two C voters leave the rest blank. Their ballots are exhausted, so A
// wins the runoff 4-3 with four of nine ballots. C still wins one on one:
// 3 + 2 against 4, and 4 + 2 against 3. A blank earns no points.
const blank = elect("4ACB.3BCA.2C");
assert.deepEqual(winners(blank), ["A", "A", "A", "C", "C"]);
assert.deepEqual(countElection(blank, "runoff").rounds, [
  { totals: { A: 4, B: 3, C: 2 }, exhausted: 0, out: "C" },
  { totals: { A: 4, B: 3 }, exhausted: 2 },
]);
assert.deepEqual(totalsOf(blank, "borda"), [{ A: 8, B: 6, C: 11 }]);
// Two candidates left blank are not compared by that ballot.
assert.deepEqual(totalsOf(elect("1A.1BA"), "pairwise"), [
  { A: 1, B: 1 },
  { A: 2, C: 0 },
  { B: 1, C: 0 },
]);

// Five of nine first choices are a majority, yet B collects more points:
// A 5 x 2, B 5 x 1 + 3 x 2 + 1 x 1, C 3 x 1 + 1 x 2.
const majority = elect("5ABC.3BCA.1CBA");
assert.deepEqual(winners(majority), ["A", "A", "A", "B", "A"]);
assert.deepEqual(totalsOf(majority, "borda"), [{ A: 10, B: 12, C: 5 }]);
// The same first choices as the opening example. Other lower choices make A
// win every time.
assert.deepEqual(winners(elect("4ABC.3BAC.2CAB")), Array(5).fill("A"));

// A draw stops a candidate from beating everyone without forming a loop.
const draw = countElection(elect("1ABC.1BAC"), "pairwise");
assert.deepEqual([draw.winner, draw.cycle], [null, null]);

// 55 ballots and five candidates. Every method elects somebody else.
// Eliminations by hand: E (6) sends 4 to B and 2 to C, then D (9) to C,
// then B (16) to C, which passes A 37-18.
const five = elect("18ADECB.12BEDCA.10CBEDA.9DCEBA.4EBDCA.2ECDBA", "ABCDE");
assert.deepEqual(winners(five), ["A", "B", "C", "D", "E"]);
assert.deepEqual(totalsOf(five, "irv"), [
  { A: 18, B: 12, C: 10, D: 9, E: 6 },
  { A: 18, B: 16, C: 12, D: 9 },
  { A: 18, B: 16, C: 21 },
  { A: 18, C: 37 },
]);
assert.deepEqual(totalsOf(five, "runoff")[1], { A: 18, B: 37 });
assert.deepEqual(totalsOf(five, "borda"), [
  { A: 72, B: 101, C: 107, D: 136, E: 134 },
]);
assert.ok(
  totalsOf(five, "pairwise").every((t) => !("E" in t) || t.E > 55 - t.E),
);

// Ties follow the listed order and are reported as such.
const level = elect("1ABC.1BCA.1CBA");
assert.deepEqual(possibleWinners(level, "plurality"), ["A", "B", "C"]);
// The order's last name drops out. B then wins unless B itself was dropped.
assert.deepEqual(possibleWinners(level, "runoff"), ["B", "C"]);
assert.deepEqual(possibleWinners(level, "borda"), ["B"]);
for (const m of methods)
  assert.deepEqual(possibleWinners(three, m), [countElection(three, m).winner]);

// Recount from individual voters. Points must equal the sum of a candidate's
// one-on-one votes, whether or not rankings stop early.
function recount({ candidates, ballots }, method) {
  const voters = ballots.flatMap((b) => Array(b.count).fill(b.ranking));
  const place = (v, c) => (v.includes(c) ? v.indexOf(c) : Infinity);
  const prefer = (a, b) =>
    voters.filter((v) => place(v, a) < place(v, b)).length;
  const lead = (score, names) =>
    names.reduce((best, c) => (score(c) > score(best) ? c : best));
  const names = [...candidates];
  if (method === "borda")
    return lead(
      (c) => names.reduce((s, x) => s + (x === c ? 0 : prefer(c, x)), 0),
      names,
    );
  if (method === "pairwise")
    return (
      names.find((c) =>
        names.every((x) => x === c || prefer(c, x) > prefer(x, c)),
      ) ?? null
    );
  const votes = (c, field) =>
    voters.filter((v) => [...v].find((x) => field.includes(x)) === c).length;
  if (method === "plurality") return lead((c) => votes(c, names), names);
  let field = names;
  while (field.length > 2) {
    const drop = field.reduceRight((worst, c) =>
      votes(c, field) < votes(worst, field) ? c : worst,
    );
    if (method === "irv") field = field.filter((c) => c !== drop);
    else {
      const first = lead((c) => votes(c, names), names);
      const rest = names.filter((c) => c !== first);
      const second = lead((c) => votes(c, names), rest);
      field = names.filter((c) => c === first || c === second);
    }
  }
  return lead((c) => votes(c, field), field);
}
// Fixed seed, up to five candidates, rankings of every length.
let seed = 1977;
const random = (n) =>
  Math.floor(
    ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32) * n,
  );
const seen = { cycle: 0, draw: 0, exhausted: 0, tie: 0 };
for (let i = 0; i < 4000; i++) {
  const candidates = "ABCDE".slice(0, 3 + random(3));
  const ballots = Array.from({ length: 1 + random(6) }, () => {
    const pool = [...candidates];
    const ranking = Array.from(
      { length: 1 + random(candidates.length) },
      () => pool.splice(random(pool.length), 1)[0],
    ).join("");
    return { ranking, count: 1 + random(12) };
  });
  const election = { candidates, ballots };
  const total = ballots.reduce((sum, b) => sum + b.count, 0);
  const votes = (r) => Object.values(r.totals).reduce((a, b) => a + b, 0);
  for (const method of methods) {
    const result = countElection(election, method);
    assert.equal(result.winner, recount(election, method), method);
    if (method === "borda") continue;
    for (const round of result.rounds)
      assert.equal(votes(round) + round.exhausted, total);
    if (method !== "pairwise") {
      assert.ok(possibleWinners(election, method).includes(result.winner));
      if (possibleWinners(election, method).length > 1) seen.tie++;
      if (result.rounds.at(-1).exhausted) seen.exhausted++;
    } else if (!result.winner) {
      const score = (a, b) =>
        result.rounds.find((r) => a in r.totals && b in r.totals).totals;
      if (result.cycle) {
        seen.cycle++;
        [...result.cycle].forEach((a, j) => {
          const b = result.cycle[(j + 1) % result.cycle.length];
          assert.ok(score(a, b)[a] > score(a, b)[b]);
        });
      } else {
        seen.draw++;
        assert.ok(
          result.rounds.some(
            ({ totals }) => new Set(Object.values(totals)).size === 1,
          ),
        );
      }
    }
  }
}
assert.ok(
  Object.values(seen).every((n) => n > 50),
  JSON.stringify(seen),
);

// The general engine and the documented six-number API agree everywhere, and
// with three complete rankings an instant runoff is the same as a runoff.
const order = ["ABC", "BCA", "CBA", "ACB", "BAC", "CAB"];
let smallestThree;
for (let n = 1; n <= 9; n++)
  for (const w of profiles(n)) {
    const election = {
      candidates: "ABC",
      ballots: order.map((ranking, i) => ({ ranking, count: w[i] })),
    };
    for (const method of ["plurality", "runoff"]) {
      const { winner, rounds } = count(w, method);
      const general = countElection(election, method);
      assert.equal(general.winner, winner);
      assert.deepEqual(
        general.rounds.map((r) => r.totals),
        rounds,
      );
    }
    assert.deepEqual(
      countElection(election, "irv").rounds,
      countElection(election, "runoff").rounds,
    );
    if (smallestThree) continue;
    const [p, r, , , c] = winners(election);
    const decisive = ["plurality", "runoff", "pairwise"].every((m) =>
      countElection(election, m).rounds.every(
        ({ totals }) =>
          new Set(Object.values(totals)).size === Object.keys(totals).length,
      ),
    );
    if (c && decisive && new Set([p, r, c]).size === 3) smallestThree = n;
  }
// The opening example is as small as a tie-free three-way split can be.
assert.equal(smallestThree, 9);

for (const text of ["4ACB.3BCA.2C", "1A", "18ADECB.12BEDCA"])
  assert.equal(formatBallots(parseBallots(text, "ABCDE")), text);
for (const [text, candidates] of [
  ["", "ABC"],
  ["4ABB", "ABC"],
  ["4ABD", "ABC"],
  ["0ABC", "ABC"],
  ["99ABC.1BCA", "ABC"],
  ["-1ABC", "ABC"],
  ["4abc", "ABC"],
  ["4ABC.", "ABC"],
  ["100A", "ABC"],
  [
    Array(maxGroups + 1)
      .fill("1A")
      .join("."),
    "ABC",
  ],
  ["1A", "ABCDEF"],
  ["1A", undefined],
])
  assert.throws(() => parseBallots(text, candidates), /invalid/, text);
assert.throws(() => countElection(three, "unknown"), /unknown method/);
console.log("Five methods, blanks, loops and ties match hand counts", seen);
