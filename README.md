# Mossland Voting Lab

[한국어 안내](README.ko.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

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
