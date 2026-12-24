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
// Ranked ballots with two to five candidates. A ranking may stop early:
// {candidates: "ABC", ballots: [{ranking: "ACB", count: 4}, {ranking: "C", count: 2}]}
const methods = ["plurality", "runoff", "irv", "borda", "pairwise"];
const maxGroups = 30;
function checkElection({ candidates, ballots } = {}) {
  if (
    !["AB", "ABC", "ABCD", "ABCDE"].includes(candidates) ||
    !Array.isArray(ballots) ||
    ballots.length > maxGroups
  )
    throw Error("invalid election");
  let total = 0;
  for (const { ranking, count: n } of ballots) {
    if (
      typeof ranking !== "string" ||
      !ranking ||
      new Set(ranking).size !== ranking.length ||
      ![...ranking].every((c) => candidates.includes(c)) ||
      !Number.isSafeInteger(n) ||
      n < 0
    )
      throw Error("invalid ballot");
    total += n;
  }
  if (total < 1 || total > 99) throw Error("invalid total");
  return total;
}
// Each ballot supports its highest candidate still standing. A ballot whose
// ranking has run out supports nobody and is reported as exhausted.
function tallyStanding(ballots, standing) {
  const totals = Object.fromEntries([...standing].map((c) => [c, 0]));
  let exhausted = 0;
  for (const { ranking, count: n } of ballots) {
    const c = [...ranking].find((x) => standing.includes(x));
    if (c) totals[c] += n;
    else exhausted += n;
  }
  return { totals, exhausted };
}
// Most votes first. The priority list settles ties.
function rankBy(totals, priority) {
  return Object.keys(totals).sort(
    (a, b) =>
      totals[b] - totals[a] || priority.indexOf(a) - priority.indexOf(b),
  );
}
// One count per pair. A ranked candidate beats one left blank, and a ballot
// that leaves both blank expresses no preference between them.
function countDuels({ candidates, ballots }) {
  return [...candidates].flatMap((a, i) =>
    [...candidates].slice(i + 1).map((b) => tallyStanding(ballots, a + b)),
  );
}
// A loop of head-to-head wins that no candidate outside it can break.
// Without draws one always exists when nobody beats everyone, so null means
// that a draw is part of the reason.
function findCycle(candidates, beats) {
  const outsiders = (group) =>
    [...candidates].filter((c) => !group.includes(c));
  let best = null;
  (function walk(path) {
    if (best && path.length >= best.length) return;
    for (const next of candidates) {
      if (path && !beats(path.at(-1), next)) continue;
      const closed =
        path.length > 2 &&
        next === path[0] &&
        outsiders(path).every((x) => ![...path].some((c) => beats(x, c)));
      if (closed) best = path;
      else if (!path.includes(next)) walk(path + next);
    }
  })("");
  return best;
}
function countElection(election, method, priority = election.candidates) {
  checkElection(election);
  const { candidates, ballots } = election;
  if (method === "pairwise") {
    const rounds = countDuels(election);
    const beats = (a, b) =>
      rounds.some(({ totals: t }) => a in t && b in t && t[a] > t[b]);
    const winner =
      [...candidates].find((a) =>
        [...candidates].every((b) => a === b || beats(a, b)),
      ) ?? null;
    const cycle = winner ? null : findCycle(candidates, beats);
    return { method, winner, rounds, cycle };
  }
  if (method === "borda") {
    // With k candidates a first place earns k - 1 points and a blank earns 0.
    const places = {},
      totals = {};
    for (const c of candidates) {
      places[c] = [...candidates].map((_, i) =>
        ballots.reduce((sum, b) => sum + (b.ranking[i] === c && b.count), 0),
      );
      totals[c] = places[c].reduce(
        (sum, n, i) => sum + n * (candidates.length - 1 - i),
        0,
      );
    }
    const rounds = [{ totals, exhausted: 0 }];
    return { method, winner: rankBy(totals, priority)[0], rounds, places };
  }
  if (!methods.includes(method)) throw Error("unknown method");
  const rounds = [];
  for (let standing = candidates; ;) {
    const round = tallyStanding(ballots, standing);
    rounds.push(round);
    const order = rankBy(round.totals, priority);
    if (method === "plurality" || order.length === 2)
      return { method, winner: order[0], rounds };
    const kept = method === "runoff" ? 2 : order.length - 1;
    round.out = order.slice(kept).sort().join("");
    standing = order.slice(0, kept).sort().join("");
  }
}
// Every winner that some fixed tie-breaking order would produce. More than
// one means that the listed order, not the ballots, settled the result.
function possibleWinners(election, method) {
  const found = new Set();
  (function permute(prefix, rest) {
    if (!rest) found.add(countElection(election, method, prefix).winner);
    for (const c of rest) permute(prefix + c, rest.replace(c, ""));
  })("", election.candidates);
  return [...election.candidates].filter((c) => found.has(c));
}
// Ballots as they appear in a shared link: 4ACB.3BCA.2C
const formatBallots = (ballots) =>
  ballots.map((b) => b.count + b.ranking).join(".");
function parseBallots(text, candidates) {
  const ballots = String(text)
    .split(".")
    .map((part) => {
      const [, n, ranking] = /^(\d{1,2})([A-E]{1,5})$/.exec(part) ?? [];
      return { ranking, count: Number(n) };
    });
  checkElection({ candidates, ballots });
  return ballots;
}
if (typeof module !== "undefined")
  module.exports = {
    count,
    sample,
    profiles,
    smallest,
    methods,
    maxGroups,
    checkElection,
    countElection,
    possibleWinners,
    formatBallots,
    parseBallots,
  };
