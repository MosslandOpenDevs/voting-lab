const assert = require("node:assert/strict"),
  fs = require("node:fs");
const {
  projectLock,
  snapshots,
  trace,
  names,
  compare,
  split,
} = require("./funds");
const files = process.argv.slice(2);
if (files.length) {
  assert.equal(files.length, 3);
  files.forEach((p, i) =>
    assert.deepEqual(
      projectLock(JSON.parse(fs.readFileSync(p, "utf8"))),
      snapshots[i],
    ),
  );
  console.log("Three lockfile projections match");
}
assert.equal(names.length, 4);
const fixture = {
  runtime: { a: "1", b: "1" },
  tools: { b: "1" },
  edges: { a: { c: "1", b: "1" }, b: { c: "1" }, c: { a: "1" } },
};
assert.equal(trace(fixture).size, 3);
assert.equal(trace(fixture).get("b").path.length, 1);
assert.equal(trace(fixture, false, false).size, 2);
assert.throws(() =>
  projectLock({
    lockfileVersion: 3,
    packages: { "": {}, "node_modules/a/node_modules/b": {} },
  }),
);
for (const [tools, indirect, expected] of [
  [true, true, [1, 1, 2, 2]],
  [true, false, [1, 1, 1, 2]],
  [false, true, [1, 0, 0, 2]],
  [false, false, [1, 0, 0, 2]],
]) {
  for (const weights of [
    [0, 0, 0, 0],
    [2, 1, 3, 4],
    [0, 10, 0, 0],
    [10, 10, 10, 10],
  ]) {
    for (const budget of [
      ...Array.from({ length: 1001 }, (_, i) => i + 1),
      1000000,
    ]) {
      const { counts, methods, fallback } = compare(
        budget,
        weights,
        tools,
        indirect,
      );
      assert.deepEqual(counts, expected);
      assert.equal(fallback, !weights.some((x, i) => x && counts[i]));
      for (const m of methods) {
        assert.equal(
          m.points.reduce((x, y) => x + y),
          budget,
        );
        m.points.forEach((x, i) =>
          assert.ok(x >= 0 && Number.isInteger(x) && (counts[i] || x === 0)),
        );
      }
    }
  }
}
assert.deepEqual(split(1001, [1, 1, 1, 1]).points, [251, 250, 250, 250]);
assert.equal(split(1001, [1, 1, 1, 1]).tied, true);
assert.deepEqual(split(1000, [1, 1, 2, 2]).points, [167, 167, 333, 333]);
for (const v of [0, -1, 0.1, 1000001, NaN])
  assert.throws(() => split(v, [1, 1, 1, 1]));
console.log("Counts, deduplication, ties and 48,096 allocations passed");
