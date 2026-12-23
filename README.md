# Mossland Voting Lab

<!-- opendevs-badges:start -->
[![Voting Lab checks](https://github.com/MosslandOpenDevs/voting-lab/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/MosslandOpenDevs/voting-lab/actions/workflows/test.yml?query=branch%3Amain)
[![Website: voting-lab](https://img.shields.io/badge/Website-voting--lab-2563eb?style=flat)](https://mosslandopendevs.github.io/voting-lab/)
[![License (code): MIT](https://img.shields.io/badge/License%20%28code%29-MIT-64748b?style=flat)](https://github.com/MosslandOpenDevs/voting-lab/blob/main/LICENSE)
<!-- opendevs-badges:end -->

[한국어 안내](README.ko.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

[**Compare voting rules**](https://mosslandopendevs.github.io/voting-lab/#en) · [DAO simulator](https://mosslandopendevs.github.io/voting-lab/dao.html#en)

Nine voters keep the same rankings. A wins the first count 4–3–2. Trace the two votes for C to see why B wins the runoff 5–4.

![Ranked ballots and first-choice counts for nine voters](ranked-en.png)

**How much influence should a large holder have?** Compare token voting with equal accounts, square-root weights and a cap. Then switch to ranked ballots to see what happens when the counting rule changes.

Download or clone this repository. Open **dao.html** for the DAO simulator or **index.html** for ranked ballots. Select **English** or append **#en** to either local URL. Both pages work offline without a wallet or build step.

![Synthetic DAO example. The largest account controls 96.2% of token weight and 20% with a cap of 100.](dao-preview.png)

## DAO experiment

One account holds 10,000 simulated tokens and backs A. Four hold 100 each and back B. All five vote.

| Rule for balance x | A | B | Leader |
|---|---:|---:|---|
| One per account | 1 | 4 | B |
| Token weight x | 10,000 | 400 | A |
| Square root of x | 100 | 40 | A |
| Minimum of x and 100 | 100 | 400 | B |

- **Whale simulation.** Move account 1 to 400. Token votes tie. At 1,600 the square-root votes tie. Account splitting can change the results. Accounts do not establish unique identities.
- **Delegation.** Select Delegate example to route accounts 1 and 2 to account 3. Each weight is calculated before delegation. A recipient can control more than the cap. Chains and cycles are rejected. An inactive recipient leaves all delegated weight uncast.
- **Quorum.** Reset and make account 1 inactive. At 50%, equal accounts meet quorum (4/5), while token votes fall short (400/10,400). Each rule divides cast weight by all eligible weight. Equality meets quorum. A tie or zero votes produces no winner.
- **Snapshot.** Try synthetic JSON or import a [Hub response](SNAPSHOT.md). Imported voting power may already reflect delegation. The app compares only the supplied votes and disables quorum and delegation in this mode.

The lab models hypothetical rules. It does not execute transactions, authenticate voters or reproduce an official Mossland vote. Square-root weighting is a balance transformation, not a credit-spending mechanism. Calculations use JavaScript numbers and treat relative differences up to 1e-12 as ties.

## Ranked ballot experiment

**Nine voters keep their rankings. A wins by plurality. B wins the runoff.**

Mossland Voting Lab helps DAOs and open-source communities compare decision rules before adopting them. Change the number of voters behind each ranking, trace every ballot and print a comparison for a governance proposal.

![Synthetic election with four votes for A, three for B and two for C. Both orange votes move to B in the runoff.](overview.gif)

## Try it offline

Download or clone the repository and open **index.html** in a browser. Select **English** or append **#en** to the local URL. No server, wallet or sign-in is needed.

1. Select **Trace votes**. Each dot keeps the color of its first choice.
2. Try **Same winner**. Move one voter from A › B › C to C › B › A to reverse the outcome again.
3. Select a rule and **Export JSON**, or **Print comparison** to keep both rounds.

## A funding decision

Imagine a DAO choosing one of three grant programs. Four members rank tools (A) above documentation (B) and events (C). Three rank B › C › A. Two rank C › B › A. These ballots are synthetic.

| Rule | A | B | C | Winner |
|---|---:|---:|---:|---|
| Plurality | 4 | 3 | 2 | A |
| Top-two runoff | 4 | 5 | Eliminated | B |

Plurality counts first choices. The runoff always keeps the two leaders and credits each ballot to the higher-ranked finalist. Both voters who ranked events first prefer documentation to tools. That explains the two orange dots.

**Assumptions.** Ties favor A, then B, then C, including qualification for the runoff. This convention can decide the winner. We assume fixed turnout, complete rankings and one vote per member. No token weights, delegation, strategic voting or changes of mind are modeled. The lab does not collect real votes or establish which rule is fairer.

## Reproduce the result

The standalone [counting module](voting.js) takes six nonnegative integer frequencies in ABC, BCA, CBA, ACB, BAC, CAB order. The total must be 1–99.

```js
const { count, smallest } = require("./voting.js");
const profile = smallest(); // [4, 3, 2, 0, 0, 0]
console.log(count(profile, "runoff"));
```

Each export contains one object. Plurality returns one round.

```json
{"rule":"plurality","winner":"A","rounds":[{"A":4,"B":3,"C":2}]}
```

The runoff includes both rounds.

```json
{"rule":"runoff","winner":"B","rounds":[{"A":4,"B":3,"C":2},{"A":4,"B":5}]}
```

Run **npm test** with Node.js 22. The suite enumerates 5,004 anonymous profiles for 1–9 voters and checks both rules against separate formulas for each possible elimination. All rounds and winners agree. Nine is the smallest reversal when **all counts within each round are distinct**. The tests also check that every profile is unique and that the number for each electorate size matches the number of ways to distribute those voters across six rankings.

## What changes when votes tie?

Select **Three-way tie · 3** or call `smallest({ allowTies: true })`. One voter ranks A › B › C, one B › C › A and one C › B › A. All three options receive one first choice. Alphabetical priority gives A the plurality win and sends A and B to the runoff. The C ballot transfers to B, who wins 2–1.

Three voters are enough for a reversal under this tie rule. Select **Smallest tie-free reversal · 9** to return to the example where no tie-break is needed.

See [development instructions](CONTRIBUTING.md) for browser tests, rendering and tool licenses.

## Further reading

- [Voting Methods, Stanford Encyclopedia of Philosophy](https://plato.stanford.edu/entries/voting-methods/) discusses how voting rules translate rankings into collective choices.
- [International IDEA, Electoral System Design Database](https://www.idea.int/data-tools/data/electoral-system-design-database) provides context for real electoral systems.
- [GovXS](https://github.com/GovXS/Evaluating-Voting-Design-Tradeoffs-for-Retro-Funding) explores voting design trade-offs in retroactive funding. This demo uses its own synthetic data and implementation.

[UK Parliament · Commons Votes API](https://commonsvotes-api.parliament.uk/data/divisions.json/search?take=16)

Contains Parliamentary information licensed under the [Open Parliament Licence v3.0](https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/).

---

Authoring: **AI-assisted · human-reviewed** · [AI-Generated Content Labelling Policy v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

> Draft PR update (December 2026 badge block): **AI-assisted · human review pending before publication** (remove this temporary draft notice after human review and before merge).
