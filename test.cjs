const { count, sample, profiles, smallest } = require("./voting");
const assert = require("node:assert/strict");
let tested = 0;
for (let n = 1; n <= 9; n++)
  for (const w of profiles(n)) {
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
assert.equal(tested, 5004);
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
