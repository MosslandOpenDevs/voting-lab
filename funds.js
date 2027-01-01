"use strict";
// A projection of flat npm v3 locks. Retain edges and versions, never registry URLs.
const funds = (() => {
  const projects = ["Parallel Cities", "Physical Sim Lab", "Voting Lab"];
  const snapshots = [
    {
      runtime: { three: "0.187.0" },
      tools: { playwright: "1.66.1" },
      edges: { playwright: { "playwright-core": "1.66.1" } },
    },
    {
      runtime: { "@mujoco/mujoco": "4.1.0", three: "0.187.0" },
      tools: {},
      edges: {},
    },
    { runtime: {}, tools: { "playwright-core": "1.66.1" }, edges: {} },
  ];
  function check(ok) {
    if (!ok) throw new RangeError("Unsupported snapshot or scenario");
  }
  function projectLock(lock) {
    check(lock.lockfileVersion === 3);
    const pkgs = lock.packages;
    const resolve = (deps) =>
      Object.fromEntries(
        Object.keys(deps || {})
          .sort()
          .map((name) => {
            const v = pkgs["node_modules/" + name]?.version;
            check(typeof v === "string");
            return [name, v];
          }),
      );
    const root = pkgs[""],
      edges = {};
    for (const [key, item] of Object.entries(pkgs)) {
      check(
        !item.link &&
          !item.optionalDependencies &&
          !item.peerDependencies &&
          !item.optional,
      );
      if (!key) continue;
      check(/^node_modules\/(?:@[^/]+\/)?[^/]+$/.test(key) && !item.name);
      if (Object.keys(item.dependencies || {}).length)
        edges[key.slice(13)] = resolve(item.dependencies);
    }
    const snapshot = {
      runtime: resolve(root.dependencies),
      tools: resolve(root.devDependencies),
      edges,
    };
    check(trace(snapshot).size === Object.keys(pkgs).length - 1);
    return snapshot;
  }
  // A direct path wins over indirect paths within a scope; runtime wins across scopes.
  function trace(snapshot, tools = true, indirect = true) {
    const result = new Map();
    for (const scope of tools ? ["runtime", "tools"] : ["runtime"]) {
      const queue = Object.keys(snapshot[scope]).map((n) => [n]);
      while (queue.length) {
        const path = queue.shift(),
          name = path.at(-1);
        if (result.has(name)) continue;
        const version =
          path.length === 1
            ? snapshot[scope][name]
            : snapshot.edges[path.at(-2)][name];
        result.set(name, { scope, path, version });
        if (indirect)
          for (const child of Object.keys(snapshot.edges[name] || {}))
            queue.push([...path, child]);
      }
    }
    return result;
  }
  const names = [
    ...new Set(snapshots.flatMap((s) => [...trace(s).keys()])),
  ].sort();
  function matrix(tools = true, indirect = true) {
    const list = snapshots.map((s) => trace(s, tools, indirect));
    return names.map((n) => list.map((m) => m.get(n) || null));
  }
  // Largest remainders, with a stable npm package-name tie break.
  function split(budget, weights) {
    check(
      Number.isInteger(budget) &&
        budget >= 1 &&
        budget <= 1000000 &&
        weights.length === names.length &&
        weights.every((w) => Number.isInteger(w) && w >= 0 && w <= 10),
    );
    const total = weights.reduce((a, b) => a + b, 0);
    check(total > 0);
    const points = weights.map((w) => Math.floor((w * budget) / total));
    const remainders = weights.map((w) => (w * budget) % total);
    const order = names
      .map((_, i) => i)
      .sort((a, b) => remainders[b] - remainders[a] || a - b);
    const left = budget - points.reduce((a, b) => a + b, 0),
      bonus = order.slice(0, left);
    for (const i of bonus) points[i]++;
    return {
      points,
      bonus,
      tied: left > 0 && remainders[order[left - 1]] === remainders[order[left]],
    };
  }
  function compare(budget, weights, tools, indirect) {
    check(
      weights.length === names.length &&
        weights.every((w) => Number.isInteger(w) && w >= 0 && w <= 10),
    );
    const rows = matrix(tools, indirect),
      counts = rows.map((row) => row.filter(Boolean).length),
      equal = counts.map((n) => Number(n > 0));
    const manual = weights.map((w, i) => (counts[i] ? w : 0)),
      fallback = !manual.some(Boolean);
    const methods = [equal, counts, fallback ? equal : manual].map((w) =>
      split(budget, w),
    );
    return { rows, counts, methods, fallback };
  }
  return {
    projects,
    snapshots,
    projectLock,
    trace,
    names,
    matrix,
    split,
    compare,
  };
})();
if (typeof module !== "undefined") module.exports = funds;
