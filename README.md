# Mossland Voting Lab

<!-- opendevs-badges:start -->
[![Voting Lab checks](https://github.com/MosslandOpenDevs/voting-lab/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/MosslandOpenDevs/voting-lab/actions/workflows/test.yml?query=branch%3Amain)
[![Website: voting-lab](https://img.shields.io/badge/Website-voting--lab-2563eb?style=flat)](https://mosslandopendevs.github.io/voting-lab/)
[![License (code): MIT](https://img.shields.io/badge/License%20%28code%29-MIT-64748b?style=flat)](https://github.com/MosslandOpenDevs/voting-lab/blob/main/LICENSE)
<!-- opendevs-badges:end -->

[Replay the comparison](https://mosslandopendevs.github.io/voting-lab/milestone.html?lang=en) · Same delivery, different payment status. On day 6 the model shows 750 MOC approved after a normal review, or 400 MOC if evidence is late or disputed. Compare the balances. No funds move.

[比較してみる](https://mosslandopendevs.github.io/voting-lab/milestone.html?lang=ja) · 納品日が同じでも承認額は変わる？ 6日目の承認額は通常の審査で750 MOC、証拠の遅れや異議申し立てがある場合は400 MOCです。模擬台帳を使い、実際の送金は行いません。

[Method and limits](MILESTONE.md)

**Why open source?** &nbsp; [Nine ballots, three different winners](https://mosslandopendevs.github.io/voting-lab/why.html?lang=en) · [한국어](https://mosslandopendevs.github.io/voting-lab/why-ko.html) · [日本語](https://mosslandopendevs.github.io/voting-lab/why-ja.html)

[한국어 안내](README.ko.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

[**Count one set of ballots five ways**](https://mosslandopendevs.github.io/voting-lab/#en) · [DAO simulator](https://mosslandopendevs.github.io/voting-lab/dao.html#en) · [UK Commons votes](https://mosslandopendevs.github.io/voting-lab/commons.html#en) · [Replay](https://mosslandopendevs.github.io/voting-lab/replay.html#en)

Nine voters keep the same rankings. A has the most first choices, B wins a runoff, and C wins on rank points and in one-on-one contests. Change the ballots, trace each count and share the exact case by link.

Choose **Instant runoff** and focus a round button. Use the left and right arrow keys to follow the transfers, or Home and End to compare the first and final counts. The ballots stay fixed while you step through the rounds.

Open **Compare two rules** to put final counts side by side. The check marks show the winners. With the original nine ballots, A leads on first choices (4 votes), but B wins the runoff (5 votes). The bar compares the two winners directly on the original rankings. A listed candidate ranks above an unlisted one. Ballots listing neither appear in gray. Votes, points and head-to-head wins use different units.

In the comparison, choose **First** and advance one ranking group at a time. Each step recounts the groups so far under both rules. After seven ballots A leads both counts. Adding the two C › B › A ballots changes the runoff winner to B. **All** restores the full count. Intermediate results depend on input order and do not represent a live count. The colored strip shows group sizes by first choice.

In the comparison, expand **C → B** below the table. C has two first choices, behind A (4) and B (3). Both C › B › A ballots rank B above A, so B finishes with 3 + 2 = 5 votes. Each row follows one transfer within the current count. Group numbers refer to the input order. A ballot with no remaining choice is exhausted and can move no further.

Open **Transfers** during a runoff or elimination count to pause playback. Select a row to revisit that count. Each line starts with the eliminated candidate and lists where their votes went. In the 55-vote elimination example, E sends four votes to B and two to C. Exhausted ballots have no remaining choice.

In **Transfers**, select a candidate to compare adjacent rounds on one scale. The earlier bar splits into retained, transferred and exhausted ballots. The later bar shows retained ballots plus incoming votes. In the 55-ballot instant runoff, B keeps 12 and receives 4 from E. **Go to exit** shows all 16 moving to C. Exhaustion counts only ballots that ran out in that step.

Select a ranking under **Trace a transferred ballot group** to highlight only those ballots and follow their path. Select it again to clear the highlight. When B exits in the 55-ballot example, 12 ballots started with B and 4 with E. Both groups move to C. The list omits retained ballots and shows newly exhausted groups separately.

In **Runoff**, open **Transfers**, select a ranking and use **Second choice on one ballot**. Keep just the first choice or put either finalist second on one ballot in that group. The other ballots stay fixed. In the nine-ballot example, shortening one C › B › A ballot to C turns a 4–5 result into a 4–4 tie with one exhausted ballot. Alphabetical priority gives A the tie. Choose **Original group** to return. The trial does not edit the ballots or the shared link.

In **Runoff**, select a transferred ranking to compare the first count, the runoff without that transfer, and the full runoff. The finalists and every other transfer stay fixed. With nine ballots, withholding the two C › B › A transfers leaves A ahead 4–3. Including them puts B ahead 5–4. Each square represents one ballot. Stripes track the selected transfer, while × marks an exhausted ballot that ranked neither finalist. The finalist total plus held and exhausted ballots always equals the original count. For example, seven credited, one held and one exhausted become eight credited and one exhausted. This is a synthetic comparison, not a live count. Reduced motion shows the same quantities without animation. A tied score is shown before any tie-break.

Choose **Runoff**, then **Trace a ballot**. The two C › B › A ballots move to B in the second round. Tap any dot or use the ranking menu to follow a different group. Rank points show the contribution of one ballot. An exhausted ballot has no remaining choice.

![The two ballots that move from C to B in the runoff](ballot-path.png)

![The same nine ballots counted under five rules, electing A, B, B, C and C](ranked-en.png)

To run it yourself, download or clone this repository and open **index.html** for ranked ballots, **dao.html** for the DAO simulator or **commons.html** for votes in the UK House of Commons. The pages work offline without a wallet or build step.

## Which shared dependencies would you fund?

Open [the funding comparison](https://mosslandopendevs.github.io/voting-lab/funds.html?lang=en) and distribute a simulated budget of 1,000 MOC across the dependency snapshot. Compare equal shares with weighted shares, then include development tools to see how the allocation changes. The total is conserved. A dependency edge does not establish a maintainer’s financial needs. [Method and limits](FUNDS.md).

Run `node funds.test.cjs` for model checks and `node funds.ui.cjs` for browser interactions.

[After the vote](https://mosslandopendevs.github.io/voting-lab/milestone.html?case=missing&lang=en), compare paying the full grant upfront with releasing funds at independent checkpoints. Try missing evidence and switch to a corrected submission. The amounts and reviewers are synthetic. See [the replay rules](MILESTONE.md).

## Participation sandbox

[Network](https://mosslandopendevs.github.io/voting-lab/evidence.html?case=network#en) · [DAO participation](https://mosslandopendevs.github.io/voting-lab/evidence.html?case=participation#en) · [Pass](https://mosslandopendevs.github.io/voting-lab/evidence.html?case=pass#en)

Select a Monday using a point or the arrow controls. The two y-axes zoom independently. Standard deviations describe the population of 26 daily shares in percentage points. Per-device means divide each rounded group allocation by its device count. The assumed number of top-group owners changes only the mean per owner. The equal component accrues per device. Ownership and quality are unknown.

The same two wallets participated in both 2026 disclosures. The eligible wallet count is unknown. Pick a reference and quorum before revealing the comparison. The pass demos show redemption, reuse and expiry with an operator view of event and status only, or three additional fictional fields (seat, team and gift).

- **Network** — For each of 26 Mondays from July 6 through December 28, 2026 (UTC), rank devices with positive traffic by summed rewarded_bytes_transferred_total in hotspots.usage_stats. Round the top 1%, 10% or 25% device count up. Blend device share and byte share using the equal allocation fraction as the first weight. Round the group's share of 10,000 points once and allocate the remainder to everyone else. On December 28, top 10% and 30% equal yields 5,042 and 4,958 points. Export the 26 input and scenario rows as CSV. These samples cannot establish actual rewards or ownership.
- **DAO** — Both disclosures show two wallets voting in favor with combined weight 108,988.96676301 MOC. Remove wallets in a scenario and compare remaining weight against an inclusive quorum using integer arithmetic at eight decimal places. Approval is undefined with no votes. Neither the Passport holder balance nor total supply measures eligible voting weight.
- **Pass** — Issue, present at A and redeem, then retry. Reset to test expiry or event B. A local JSON array holds up to 50 actions and reopens with minimum disclosure. Logs are editable. This simulation provides no authentication, zero-knowledge proof or replay protection.

Open evidence.html offline with evidence.css, evidence.js, evidence-data.js, site.js, site.css and icon.svg alongside it. Run `node evidence.test.cjs` and `node evidence.ui.cjs`.

### 参加実験

[助成金の配分](https://mosslandopendevs.github.io/voting-lab/funds.html?lang=ja) · [段階ごとの支払い](https://mosslandopendevs.github.io/voting-lab/milestone.html?case=missing&lang=ja) · [集計の比較](https://mosslandopendevs.github.io/voting-lab/replay.html#ja)

[通信網の配分](https://mosslandopendevs.github.io/voting-lab/evidence.html?case=network#ja) · [DAO参加](https://mosslandopendevs.github.io/voting-lab/evidence.html?case=participation#ja) · [体験券](https://mosslandopendevs.github.io/voting-lab/evidence.html?case=pass#ja)

点や矢印で月曜を選択します。縦軸は個別に拡大し、標準偏差は26日分の割合から計算します。均等分は端末ごとに付くため、所有者数の仮定を変えても変わるのは1人当たりの平均だけです。実際の所有者や品質は不明です。

2026年の両議案には同じ2つのウォレットが参加しました。有資格ウォレット総数は不明です。基準額と仮の定足数を先に選んで結果を表示します。体験券は通常利用、再利用、期限切れを試し、会場と状態だけを示す場合と架空の座席・チーム・記念品も示す場合を比較できます。

- 通信網では月曜26日分の実測値を使います。上位端末の台数比と通信量比を均等配分率で加重平均し、1万点の取り分を四捨五入して残りを他の端末に配ります。CSVは仮の配分で、実際の報酬ではありません。
- DAOでは2件の公表値を固定し、欠席と定足数の仮定だけを変更します。参加がゼロなら賛成率は計算できません。比較基準は有権者の総残高ではありません。
- 体験券は発行、提示、使用の順に試せます。別会場、期限切れ、再使用も確認できます。最大50件の操作をJSONで保存し、端末上で再生できます。本人認証や再使用防止の機能はありません。

**Data check** — Expand “Check the aggregate data” to compare a summary JSON from [Parallel Cities](https://github.com/MosslandOpenDevs/parallel-cities-oss) with all 26 daily totals and group shares. Try the sample first. The local comparison requires the exact field order for snapshot 2987826782184557252. No device records are needed.

![Device share, point distribution and the 26-Monday comparison](docs/network.png)

Remove a week in the data check and save the restored summary. Recovery requires matching remaining rows in order and a reference copy that passes its SHA-256 check. Altered totals, reordered entries, duplicate keys and a different snapshot disable recovery. This checks the supplied aggregate only.

The pass case also accepts a projected booking from Parallel Cities. Load pass.json and try redeeming twice. An absent ticket produces only a presentation attempt. A confirmed ticket also includes the issue step. The projection carries no price, slot or identity. Reloading the example restarts the exercise.

[Helium Mobile](https://docs.helium.com/network-data/mobile-network-data/) · [Activation S1](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-08-14_moc-activation-season1-vote-evidence/votes.json) · [MIP-1](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-02_mip-1-lifecycle-policy-vote-evidence/votes.json)

## Replay · one file, two ways to count

Open **replay.html** directly. In the synthetic example A has 15 votes to B’s 12, yet B wins two districts to A’s one. Select G1 and omit it to see the lead in votes change and the district count tie. A tied district awards neither side a win. Edit the two counts or reset to the loaded file. Saving the current case drops the omitted district and renumbers the remaining rows from G1. The original download preserves the input data, not the file formatting.

```json
{"schema":"mossland.decisions.v1","kind":"ballots","rows":[["G1",12,5],["G2",1,3],["G3",2,4]]}
```

Use **Open JSON** for UTF-8 files up to 64 KiB. Ballots accept 1–100 consecutive G labels and two integer counts (0–5,000,000 each). No custom fields, names or wallet identifiers. An invalid file leaves the current case intact. The page processes data locally without a network request, wallet or signature. Opening a source link is optional.

The same schema accepts `kind: "stations"` with exactly these extra fields: `source: "OA-12921"`, `year` (2023, 2024 or 2025), `stations: [217,218]`, `hour: 13`, `percent: 5` and `limit` (100, 250 or 275). Provide all 52 Saturdays in order as [YYYY-MM-DD string, Line 2 Jamsilsaenae exits, Sports Complex exits] for 13:00–14:00 Seoul time, with the same integer bounds. The page compares total recorded exits, days with more exits (ties separate) and a **hypothetical** allocation summed after applying `min(limit, floor(count * 5 / 100))` per station per day. Only the cap is adjustable. [Seoul Open Data OA-12921](https://data.seoul.go.kr/dataList/OA-12921/A/1/datasetView.do) is the reference. A valid file does not prove provenance. Exit counts are not votes or unique visitors and cannot establish routes or intent.

Select a marked Saturday to temporarily exclude that day from all three comparisons. The markers compare simulated allocation totals against all 52 days at the current cap (↕ reversal, = new tie, ≠ tie broken). A is 217 and B is 218. Restore all 52 days to clear the exclusion. Both JSON downloads retain every date.

Run `node replay.test.cjs` for schema, dates, rounding and DAO cross-checks, and `node replay.ui.cjs` for local import/export and layout checks using synthetic fixtures.

## DAO experiment

**How much influence should a large holder have?** One account holds 10,000 simulated tokens and backs A. Four hold 100 each and back B. All five vote.

![The same five accounts under four rules. A leads by token weight and square root, B with one vote each and with a cap.](dao-preview.png)

| Rule for balance x | A | B | Leader |
|---|---:|---:|---|
| One vote each | 1 | 4 | B |
| Token weight x | 10,000 | 400 | A |
| Square root of x | 100 | 40 | A |
| Minimum of x and 100 | 100 | 400 | B |

- **Balance.** Drag or type the balance of account 1. Token votes tie at 400 and square-root votes at 1,600. The colors of the slider show who leads at each balance.
- **Wallets.** Spread the same balance over five wallets. A then leads with one vote each (5–4) and under the cap (500–400). Accounts do not establish unique identities.
- **Delegation.** Press **Delegation example** to route accounts 1 and 2 to account 3. Each weight is calculated before delegation, so a recipient can control more than the cap. Chains and cycles are rejected. An inactive recipient leaves all delegated weight uncast.
- **Quorum.** Return to the first example and set account 1 to **Away**. At 50%, one vote each meets quorum (4/5), while token votes fall short (400/10,400). Each rule divides cast weight by all eligible weight. Equality meets quorum. A tie or zero votes produces no winner.
- **Links.** The address holds the setup, for example `#accounts=10000A.100B.100B.100B.100B&cap=100&quorum=50&wallets=5&rule=equal`: each balance with its choice (A, B or N for away), followed by the number of the account it delegates to.
- **Snapshot.** Try synthetic JSON or import a [Hub response](SNAPSHOT.md). Imported voting power may already reflect delegation. The app compares only the supplied votes and leaves out quorum and delegation in this mode. Imported votes never enter the address.

The lab models hypothetical rules. It does not execute transactions, authenticate voters or reproduce an official Mossland vote. Square-root weighting is a balance transformation, not a credit-spending mechanism. Calculations use JavaScript numbers and treat relative differences up to 1e-12 as ties.

## UK Commons votes

**What pass mark would have flipped a vote?** The page opens with a recorded vote of the UK House of Commons, 324 ayes to 112 noes, and counts it at six pass marks. It passes up to 74.3%. At 75% it is three votes short.

![A recorded vote at six pass marks. It passes at a majority, 60% and 67% and fails at 75%, 80% and 90%.](commons-preview.png)

| Pass mark | Ayes needed of 436 | Result | Votes that must change sides to flip it |
|---|---:|---|---:|
| Over 50% | 219 | Pass | 106 |
| 60% | 262 | Pass | 63 |
| 67% | 293 | Pass | 32 |
| 75% | 327 | Fail | 3 |
| 80% | 349 | Fail | 25 |
| 90% | 393 | Fail | 69 |

- Press a pass mark, drag the circle on the bar to move votes from one side to the other, or choose another of the 16 votes saved from the official record.
- **Compare the votes** lists votes whose result differs between two rules, votes that a few switches would flip and the working behind each result. **Get latest tallies** asks the official API for its 16 latest votes, only when pressed, and compares them with the saved copy.
- **Copy link** keeps the vote and the pass mark, for example `commons.html#division=2523&limit=75`, together with moved votes and filters.

Marks other than a majority are simulated and do not replace the official result. The share is ayes ÷ (ayes + noes). Abstentions and absences are not in the data, and a tie is not a majority.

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

Authoring: **AI-assisted · human review pending** · [AI-Generated Content Labelling Policy v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

AI-assisted · human-reviewed / AI-translated · human-reviewed (allocation, milestones, participation and replay) · [AI content labelling policy](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

AI-assisted · human-reviewed / AI-translated · human-reviewed (Milestone payment comparison) · [AI content labelling policy](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
