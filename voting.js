const ranks = ["ABC", "BCA", "CBA", "ACB", "BAC", "CAB"];
const sample = [4, 3, 2, 0, 0, 0];
function count(weights, rule) {
  if (
    !["plurality", "runoff"].includes(rule) ||
    !Array.isArray(weights) ||
    weights.length !== 6 ||
    !Array.from(weights).every((n) => Number.isSafeInteger(n) && n >= 0) ||
    weights.reduce((a, b) => a + b, 0) > 99 ||
    !weights.some(Boolean)
  )
    throw Error("invalid input");
  function tally(options) {
    const totals = Object.fromEntries(options.map((x) => [x, 0]));
    ranks.forEach(
      (rank, i) =>
        (totals[[...rank].find((x) => options.includes(x))] += weights[i]),
    );
    return totals;
  }
  const order = (t) =>
    Object.keys(t).sort((a, b) => t[b] - t[a] || a.localeCompare(b));
  const rounds = [tally([..."ABC"])];
  if (rule === "runoff")
    rounds.push(tally(order(rounds[0]).slice(0, 2).sort()));
  return { rule, winner: order(rounds.at(-1))[0], rounds };
}
function* profiles(n, k = 6) {
  if (k === 1) {
    yield [n];
    return;
  }
  for (let i = n; i >= 0; i--)
    for (const rest of profiles(n - i, k - 1)) yield [i, ...rest];
}
function smallest({ allowTies = false } = {}) {
  for (let n = 1; n <= 9; n++)
    for (const w of profiles(n)) {
      const r = count(w, "runoff");
      if (
        r.winner !== count(w, "plurality").winner &&
        (allowTies ||
          r.rounds.every(
            (t) => new Set(Object.values(t)).size === Object.keys(t).length,
          ))
      )
        return w;
    }
}
if (typeof module !== "undefined")
  module.exports = { count, sample, profiles, smallest };
