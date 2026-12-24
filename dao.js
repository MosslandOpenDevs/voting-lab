// A and B are competing proposals. A null choice means nonparticipation.
function simulate(members, cap, quorum, eligible = true) {
  if (
    !Array.isArray(members) ||
    !members.length ||
    members.length > 10000 ||
    !Number.isFinite(cap) ||
    cap <= 0 ||
    !Number.isFinite(quorum) ||
    quorum < 0 ||
    quorum > 100
  )
    throw Error("Invalid settings");
  for (const m of members)
    if (
      !Number.isFinite(m.power) ||
      m.power < 0 ||
      m.power > 1e15 ||
      !["A", "B", null].includes(m.choice)
    )
      throw Error("Invalid ballot");
  const targets = members.map((m, i) => {
    const d = m.delegate ?? i;
    if (
      !Number.isInteger(d) ||
      !members[d] ||
      (d !== i && members[d].delegate != null && members[d].delegate !== d)
    )
      throw Error("Use one-hop delegation");
    return d;
  });
  return [() => 1, (x) => x, Math.sqrt, (x) => Math.min(cap, x)].map(
    (weight) => {
      let total = 0,
        A = 0,
        B = 0;
      const controlled = members.map(() => 0);
      const weights = members.map((m) => weight(m.power));
      weights.forEach((amount, i) => {
        const d = targets[i],
          choice = members[d].choice;
        total += amount;
        controlled[d] += amount;
        if (choice === "A") A += amount;
        if (choice === "B") B += amount;
      });
      const cast = A + B;
      const turnout = eligible && total ? (100 * cast) / total : null;
      const winner = !cast
        ? "none"
        : turnout !== null && turnout + 1e-10 < quorum
          ? "quorum"
          : Math.abs(A - B) <= 1e-12 * Math.max(A, B)
            ? "tie"
            : A > B
              ? "A"
              : "B";
      return {
        A,
        B,
        total,
        turnout,
        winner,
        largest: total ? (100 * Math.max(...controlled)) / total : 0,
        weights,
        controlled,
      };
    },
  );
}
function parseSnapshot(json) {
  const votes = json?.data?.votes;
  if (
    json.errors ||
    !Array.isArray(votes) ||
    !votes.length ||
    votes.length > 10000
  )
    throw Error("Invalid response");
  const seen = new Set();
  const proposal = votes[0]?.proposal;
  const members = votes.map((v) => {
    const p = v?.proposal;
    if (
      !p?.id ||
      typeof p.id !== "string" ||
      p.id !== proposal.id ||
      p.type !== "single-choice" ||
      !Array.isArray(p.choices) ||
      p.choices.length !== 2 ||
      !p.choices.every((c) => typeof c === "string" && c.trim()) ||
      JSON.stringify(p.choices) !== JSON.stringify(proposal.choices) ||
      typeof v.voter !== "string" ||
      !v.voter.trim() ||
      seen.has(v.voter.trim().toLowerCase()) ||
      ![1, 2].includes(v.choice) ||
      !Number.isFinite(v.vp) ||
      v.vp < 0 ||
      v.vp > 1e15
    )
      throw Error("Invalid vote");
    seen.add(v.voter.trim().toLowerCase());
    return { power: v.vp, choice: v.choice === 1 ? "A" : "B" };
  });
  return { members, labels: proposal.choices };
}
// Account 1 spread over equal wallets that all vote alike. Accounts that
// delegate to it keep following its first wallet.
function splitWallets(members, wallets) {
  const [first, ...rest] = members;
  const power = first.power / wallets;
  const own = first.delegate == null || first.delegate === 0;
  const extra = Array.from({ length: wallets - 1 }, (_, i) => ({
    ...first,
    power,
    delegate: own ? members.length + i : first.delegate,
  }));
  return [{ ...first, power }, ...rest, ...extra];
}
// Steps for a slider from 1 to 20,000 that gives every decade its own room.
const niceValues = [1, 10, 100, 1000].flatMap((unit) =>
  Array.from({ length: unit === 1 ? 9 : 90 }, (_, i) =>
    unit === 1 ? i + 1 : ((i + 10) * unit) / 10,
  ),
);
for (let x = 10000; x <= 20000; x += 1000) niceValues.push(x);
// Where the outcomes change as one whole number grows from 1 to the last
// checkpoint: for each rule the value from which a new outcome holds.
function outcomeSteps(outcomesAt, checkpoints) {
  const start = outcomesAt(1);
  const steps = start.map((outcome) => [{ from: 1, outcome }]);
  let low = 1,
    before = start;
  for (const high of checkpoints) {
    const after = outcomesAt(high);
    after.forEach((outcome, rule) => {
      let at = low,
        current = before[rule];
      while (current !== outcome) {
        let same = at,
          changed = high;
        while (changed - same > 1) {
          const middle = Math.floor((same + changed) / 2);
          if (outcomesAt(middle)[rule] === current) same = middle;
          else changed = middle;
        }
        at = changed;
        current = outcomesAt(at)[rule];
        steps[rule].push({ from: at, outcome: current });
      }
    });
    low = high;
    before = after;
  }
  return steps;
}
const outcomes = (members, cap, quorum) =>
  simulate(members, cap, quorum).map((r) => r.winner);
const balanceSteps = (members, cap, quorum, wallets = 1) =>
  outcomeSteps(
    (power) =>
      outcomes(
        splitWallets([{ ...members[0], power }, ...members.slice(1)], wallets),
        cap,
        quorum,
      ),
    niceValues,
  );
const walletSteps = (members, cap, quorum) =>
  outcomeSteps(
    (n) => outcomes(splitWallets(members, n), cap, quorum),
    Array.from({ length: 100 }, (_, i) => i + 1),
  );
// Accounts as they appear in a link: balance, choice (N for none) and the
// number of the account they delegate to. 10000A.100B.100B3
const formatAccounts = (members) =>
  members
    .map(
      (m, i) =>
        m.power +
        (m.choice ?? "N") +
        (m.delegate == null || m.delegate === i ? "" : m.delegate + 1),
    )
    .join(".");
function parseAccounts(text) {
  const members = String(text)
    .split(".")
    .map((part, i) => {
      const [, power, choice, target] =
        /^(\d{1,5})([ABN])([1-5])?$/.exec(part) ?? [];
      return {
        power: Number(power),
        choice: choice === "N" ? null : choice,
        delegate: target ? target - 1 : i,
      };
    });
  if (
    members.length !== 5 ||
    members.some((m) => !(m.power >= 1 && m.power <= 20000))
  )
    throw Error("Invalid accounts");
  // Rejects chains and cycles as well.
  simulate(members, 1, 0);
  return members;
}
if (typeof module !== "undefined")
  module.exports = {
    simulate,
    parseSnapshot,
    splitWallets,
    niceValues,
    balanceSteps,
    walletSteps,
    formatAccounts,
    parseAccounts,
  };
