const assert = require("node:assert/strict");
const { cases, simulate, review, report, amounts } = require("./milestone");
const finals = {
  complete: 1000,
  missing: 400,
  duplicate: 1000,
  repair: 1000,
  self: 400,
  limit: 750,
};
for (const [key, total] of Object.entries(finals)) {
  const events = cases[key],
    source = JSON.stringify(events),
    frames = simulate(events);
  assert.equal(frames.at(-1).paid, total);
  for (const [i, f] of frames.entries()) {
    assert.equal(f.paid + f.remaining, 1000);
    assert.equal(f.lump, 1000);
    assert.equal(
      f.paid,
      amounts.slice(0, f.next).reduce((a, b) => a + b, 0),
    );
    assert.equal(f.delta, f.paid - (frames[i - 1]?.paid || 0));
    if (f.delta) assert.equal(f.event.actor, "reviewer");
    assert.deepEqual(simulate(events.slice(0, i)).at(-1), f);
  }
  assert.equal(JSON.stringify(events), source);
}
assert.equal(
  simulate(cases.duplicate).filter((x) => x.status === "duplicate").length,
  2,
);
assert.equal(simulate(cases.repair).find((x) => x.day === 8).paid, 750);
assert.equal(simulate(cases.self).find((x) => x.day === 6).status, "self");
const r = report(1, 0, "a"),
  v = review(2, 0, "a");
for (const amount of [0, 399, 401, -1, NaN, "400", 400.1, Infinity])
  assert.equal(simulate([r, { ...v, amount }]).at(-1).status, "limit");
for (const actor of ["maker", "", null, "stranger"])
  assert.equal(simulate([r, { ...v, actor }]).at(-1).paid, 0);
for (const evidence of [null, false, "", "  "])
  assert.equal(simulate([{ ...r, evidence }, v]).at(-1).paid, 0);
assert.equal(simulate([r, { ...v, id: "z" }]).at(-1).status, "unmatched");
assert.equal(
  simulate([r, v, { ...report(3, 1, "b"), evidence: "a" }]).at(-1).status,
  "duplicate",
);
assert.equal(simulate([r, report(2, 0, "b")]).at(-1).status, "pending");
assert.equal(simulate([report(1, 1, "b")]).at(-1).status, "order");
assert.equal(
  simulate([r, { ...v, actor: "maker" }, review(3, 0, "a")]).at(-1).paid,
  400,
);
assert.throws(() => simulate([r, r]));
console.log(
  "Six timelines, replay prefixes, roles, evidence, duplicates, order and caps passed",
);
const {balances}=require("./milestone");
for(let d=0;d<=12;d++){
 const rows=balances(d);
 rows.forEach(({paid,held,unknown},i)=>{
 assert.equal(paid+held+unknown,1000);
 assert.ok(Math.min(paid,held,unknown)>=0);
 assert.equal(paid,(d>=3?400:0)+(d>=[6,8,9][i]?350:0)+(d===12?250:0));
 });
}
assert.deepEqual(balances(6).map(r=>[r.paid,r.held,r.unknown]),[[750,0,250],[400,0,600],[400,350,250]]);
assert.deepEqual(balances(9).map(r=>r.paid),[750,750,750]);
for(const d of [-1,13,NaN,1.2])assert.throws(()=>balances(d));
