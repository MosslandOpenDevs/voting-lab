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
      members.forEach((m, i) => {
        const amount = weight(m.power),
          d = targets[i],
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
  const proposal = votes[0].proposal;
  const members = votes.map((v) => {
    const p = v.proposal;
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
if (typeof module !== "undefined") module.exports = { simulate, parseSnapshot };
