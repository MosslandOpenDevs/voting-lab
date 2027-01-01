# Public goods allocation sandbox

Try [the allocation model](https://mosslandopendevs.github.io/voting-lab/funds.html?lang=en) or open `funds.html` locally. Keep funds.js, funds-view.js and funds.css beside it. The page needs no server, build step, network access, wallet or account. The home link returns to Voting Lab. The language defaults to the browser, with ko, en and ja overrides. The fragment records the current language, integer budget, two filters and four weights for reload. It contains no identifiers.

## Lockfile evidence

The snapshot projects three npm lockfileVersion 3 graphs onto package names, resolved versions, root dependency classes and dependency edges.

| Project | Runtime roots | Development roots | Indirect dependency |
| --- | --- | --- | --- |
| Parallel Cities | three 0.187.0 | playwright 1.66.1 | playwright → playwright-core 1.66.1 |
| Physical Sim Lab (web) | @mujoco/mujoco 4.1.0, three 0.187.0 | — | — |
| Voting Lab | — | playwright-core 1.66.1 | — |

Trace runtime roots first, then development roots when enabled. Breadth-first traversal retains one path per package per project. Filtering out indirect paths retains only roots. These flat snapshots contain five root declarations and one transitive relationship. Package counts measure dependency reach within these three projects. They cannot establish active use, maintenance burden, human beneficiaries or entitlement to funds.

## Allocation and checks

Each column independently spends the same hypothetical integer budget of 1–1,000,000 MOC. Weights are one per eligible package, the number of distinct projects reaching it, or manually assigned integers from zero to ten. A zero manual total falls back to equal shares. Excluded packages receive zero and keep their slider settings for later inclusion. Bar length is a fraction of the current budget.

Floor each exact quota, then distribute the remainder one unit at a time in descending order of integer remainder. Equal remainders follow ascending package name in JavaScript code-unit order. This deterministic convention favors earlier names in repeated ties. With 1,001 MOC and four equal weights, @mujoco/mujoco gets 251 and each other package gets 250. No real votes, grants or transfers occur.

With all paths included, 1,000 MOC allocated by reach yields 167, 167, 333 and 333 in package order. Disabling indirect dependencies reduces playwright-core from two projects to one and its allocation to 200. Excluding developer tools leaves 333 for @mujoco/mujoco and 667 for three.

Run from Voting Lab with Node.js 22 or later.

```sh
node funds.test.cjs
node funds.ui.cjs
```

The UI suite uses the existing Playwright Core installation and Chrome. Set BROWSER_CHANNEL=chromium to select an installed Chromium build. To independently check the embedded data, give the unit test the three original package-lock.json files in the table order, including the web package for Physical Sim Lab.

```sh
node funds.test.cjs "$CITIES_LOCK" "$PHYSICS_WEB_LOCK" "$VOTING_LOCK"
```

The verifier reads JSON only. It compares normalized graphs and rejects unsupported shapes such as nested installations, links, optional and peer graphs. It is specific to these snapshots. A changed dependency requires a new review.

AI-assisted · human-reviewed · [AI content labelling policy](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
