"use strict";
const milestone = (() => {
  const budget = 1000,
    amounts = [400, 350, 250];
  function report(day, stage, id, evidence = true) {
    return {
      day,
      stage,
      id,
      type: "report",
      actor: "maker",
      evidence: evidence ? id : null,
    };
  }
  function review(day, stage, id, actor = "reviewer", amount = amounts[stage]) {
    return { day, stage, id, type: "review", actor, amount };
  }
  const start = [report(2, 0, "F"), review(3, 0, "F")];
  const middle = [report(5, 1, "R"), review(6, 1, "R")];
  const end = [report(10, 2, "M"), review(12, 2, "M")];
  const cases = {
    complete: [...start, ...middle, ...end],
    missing: [...start, report(5, 1, "R", false), review(6, 1, "R"), ...end],
    duplicate: [
      ...start,
      report(4, 0, "F"),
      ...middle,
      review(7, 1, "R"),
      ...end,
    ],
    repair: [
      ...start,
      report(5, 1, "R", false),
      review(6, 1, "R"),
      report(7, 1, "R2"),
      review(8, 1, "R2"),
      ...end,
    ],
    self: [...start, report(5, 1, "R"), review(6, 1, "R", "maker"), ...end],
    limit: [
      ...start,
      ...middle,
      report(10, 2, "M"),
      review(12, 2, "M", "reviewer", 251),
    ],
  };
  // Each report attempt consumes its ID. A correction needs a new ID.
  // Failed reviews never consume a stage or authorize a transfer.
  function simulate(events) {
    if (!Array.isArray(events)) throw TypeError();
    const frames = [],
      ids = new Set(),
      proofs = new Set(),
      paidIds = new Set();
    let next = 0,
      paid = 0,
      pending = null,
      last = 0;
    function frame(day, event, status, delta = 0) {
      frames.push({
        day,
        event,
        status,
        delta,
        next,
        paid,
        remaining: budget - paid,
        lump: budget,
        pending: pending?.id || null,
      });
    }
    frame(0, null, "adopted");
    for (const e of events) {
      if (!e || !Number.isSafeInteger(e.day) || e.day <= last)
        throw RangeError("Invalid timeline");
      last = e.day;
      const reject = (code) => frame(e.day, e, code);
      if (
        !Number.isInteger(e.stage) ||
        e.stage < 0 ||
        e.stage >= amounts.length ||
        typeof e.id !== "string" ||
        !e.id.trim() ||
        !["report", "review"].includes(e.type)
      ) {
        reject("invalid");
        continue;
      }
      if (e.type === "report" ? ids.has(e.id) : paidIds.has(e.id)) {
        reject("duplicate");
        continue;
      }
      if (e.stage !== next) {
        reject("order");
        continue;
      }
      if (e.type === "report") {
        if (e.actor !== "maker") {
          reject("role");
          continue;
        }
        if (pending) {
          reject("pending");
          continue;
        }
        ids.add(e.id);
        if (typeof e.evidence !== "string" || !e.evidence.trim()) {
          reject("missing");
          continue;
        }
        if (proofs.has(e.evidence)) {
          reject("duplicate");
          continue;
        }
        proofs.add(e.evidence);
        pending = { id: e.id, actor: e.actor };
        frame(e.day, e, "submitted");
        continue;
      }
      if (!pending || pending.id !== e.id) {
        reject("unmatched");
        continue;
      }
      if (e.actor === pending.actor) {
        reject("self");
        continue;
      }
      if (e.actor !== "reviewer") {
        reject("role");
        continue;
      }
      if (
        !Number.isSafeInteger(e.amount) ||
        e.amount !== amounts[next] ||
        e.amount > budget - paid
      ) {
        reject("limit");
        continue;
      }
      paidIds.add(e.id);
      paid += e.amount;
      next++;
      pending = null;
      frame(e.day, e, "approved", e.amount);
    }
    return frames;
  }
  // Delivery dates stay fixed. Only evidence receipt and review timing vary.
  const schedules = [
    cases.complete,
    [...start, report(7,1,"R"),review(8,1,"R"),...end],
    [...start, report(5,1,"R"),review(9,1,"R"),...end],
  ];
  function balances(day) {
    if (!Number.isInteger(day) || day < 0 || day > 12) throw RangeError();
    return schedules.map((events,i)=>{
      const f=simulate(events.filter(e=>e.day<=day)).at(-1);
      const held=f.pending ? amounts[f.next] : 0;
      const reason=i===2 && day>=6 && day<9 ? "disputed"
        : i===1 && day>=5 && day<7 ? "late"
        : held ? "checking" : f.next===3 ? "done"
        : f.next===2 ? (i===2?"resolved":"accepted") : "waiting";
      return {paid:f.paid,held,unknown:f.remaining-held,reason};
    });
  }
  return { budget, amounts, cases, simulate, report, review, balances };
})();
if (typeof module !== "undefined") module.exports = milestone;
