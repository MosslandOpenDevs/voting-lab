# Mossland Voting Lab

<!-- opendevs-badges:start -->
[![Voting Lab checks](https://github.com/MosslandOpenDevs/voting-lab/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/MosslandOpenDevs/voting-lab/actions/workflows/test.yml?query=branch%3Amain)
[![Website: voting-lab](https://img.shields.io/badge/Website-voting--lab-2563eb?style=flat)](https://mosslandopendevs.github.io/voting-lab/)
[![License (code): MIT](https://img.shields.io/badge/License%20%28code%29-MIT-64748b?style=flat)](https://github.com/MosslandOpenDevs/voting-lab/blob/main/LICENSE)
<!-- opendevs-badges:end -->

[한국어 안내](README.ko.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

[**Count one set of ballots five ways**](https://mosslandopendevs.github.io/voting-lab/#en) · [DAO simulator](https://mosslandopendevs.github.io/voting-lab/dao.html#en)

Nine voters keep the same rankings. A has the most first choices, B wins a runoff, and C wins on rank points and in one-on-one contests. Change the ballots, trace each count and share the exact case by link.

![The same nine ballots counted under five rules, electing A, B, B, C and C](ranked-en.png)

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

![The runoff moves both votes for C to B. Rank points and one-on-one contests favor C.](overview.gif)

The first screen counts the same ballots under five rules at once. The opening example is synthetic: four voters rank A › C › B, three B › C › A and two C › B › A.

| Rule | How it counts | A | B | C | Winner |
|---|---|---:|---:|---:|---|
| Most votes (plurality) | First choices only | 4 | 3 | 2 | A |
| Runoff | The top two go to a second count | 4 | 5 | Out | B |
| Instant runoff | The last candidate drops out each round | 4 | 5 | Out | B |
| Rank points (Borda) | 2 for a first place, 1 for a second | 8 | 8 | 11 | C |
| One on one (Condorcet) | Contests won against every rival | 0 | 1 | 2 | C |

1. Press a rule. Each dot is one ballot in the color of its first choice, and the dots of an eliminated candidate move to their next choice.
2. Add or remove votes with − and +, or press a ranking to change its order. Letters left out stay blank. A rule whose winner changes shows the old and the new winner.
3. **Copy link** keeps the exact ballots, for example `#votes=4ACB.3BCA.2C&rule=irv`: a number of votes followed by a ranking, for up to five candidates (A–E) and 99 votes. **Save as JSON** and **Print comparison** keep the result.

The other examples show 55 ballots with five different winners, a majority that loses on points, three candidates who beat each other in a circle, a three-way tie, and blanks that change the result. The pages work in English, Korean and Japanese, offline and without a build step. `#en`, `#ko` or `#ja` at the end of the address selects a language.

## Assumptions

- **Ties** are settled in the order A, B, C, D, E, including who drops out. The page marks every rule in which another order could elect somebody else and names who that would be.
- **Blanks.** A ranked candidate counts as preferred to one left blank. Two blanks express no preference between them. A blank earns no points. Once every ranked candidate is out, the ballot leaves the count.
- **One on one** elects nobody if no candidate beats every other one. The page says whether a circle or a draw is the reason.
- Turnout is fixed and everyone has one vote. Token weights, delegation, strategic voting and changes of mind are not modeled. The page collects no votes and does not say which rule is fairer.

## Reproduce the results

The standalone [counting module](voting.js) runs without the page.

```js
const { countElection, parseBallots } = require("./voting.js");
const election = {
  candidates: "ABC",
  ballots: parseBallots("4ACB.3BCA.2CBA", "ABC"),
};
countElection(election, "borda").winner; // "C"
// Also "plurality", "runoff", "irv" and "pairwise"
```

A saved result names the rule, the winner, the count of each round and the ballots.

```json
{"rule":"runoff","winner":"B","rounds":[{"A":4,"B":3,"C":2},{"A":4,"B":5}],"ballots":"4ACB.3BCA.2CBA"}
```

The earlier `count` function is unchanged. It takes six nonnegative integer frequencies in ABC, BCA, CBA, ACB, BAC, CAB order with a total of 1–99, and `smallest()` returns the smallest profile whose plurality and runoff winners differ: `[4, 3, 2, 0, 0, 0]`, or `[1, 1, 1, 0, 0, 0]` with `{ allowTies: true }`.

Run **npm test** with Node.js 22. The suite compares all five rules with results worked out by hand, including blanks, a circle, draws and ties, and with a second implementation on 4,000 generated elections. It also enumerates 5,004 anonymous profiles for 1–9 voters. Nine is the smallest number of voters for which plurality, a runoff and one-on-one contests elect three different candidates when **all counts within each round are distinct**.

See [development instructions](CONTRIBUTING.md) for browser tests, rendering and tool licenses.

## Further reading

- [Voting Methods, Stanford Encyclopedia of Philosophy](https://plato.stanford.edu/entries/voting-methods/) discusses how voting rules translate rankings into collective choices.
- [International IDEA, Electoral System Design Database](https://www.idea.int/data-tools/data/electoral-system-design-database) provides context for real electoral systems.
- [GovXS](https://github.com/GovXS/Evaluating-Voting-Design-Tradeoffs-for-Retro-Funding) explores voting design trade-offs in retroactive funding. This demo uses its own synthetic data and implementation.

[UK Parliament · Commons Votes API](https://commonsvotes-api.parliament.uk/data/divisions.json/search?take=16)

Contains Parliamentary information licensed under the [Open Parliament Licence v3.0](https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/).

---

Authoring: **AI-assisted · human-reviewed** · [AI-Generated Content Labelling Policy v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
