# Milestone payment simulation

Try [the milestone model](https://mosslandopendevs.github.io/voting-lab/milestone.html?lang=en) or open `milestone.html` locally beside milestone.css, milestone.js and milestone-view.js. No server, account, network or build is required. Browser languages are English, Japanese and Korean. The URL fragment preserves the case, day and language on reload.

At day 0, a hypothetical adopted open-source task receives a 1,000 MOC budget. Upfront releases all 1,000 immediately without clawback. Staged release requires implementation (400), independent reproduction (350), then maintenance (250). Each stage needs a report with a new evidence reference and a matching approval from a separate reviewer. Duplicate reports and approvals, skipped stages and incorrect amounts release nothing. A corrected report uses a new ID. There is no partial payment, automatic refund or timeout.

Select a scenario and press Play, step between events or drag the time control. The dashed line is upfront payment and the solid line is cumulative staged payment. The event list includes future records for direct navigation. The chart and balances show only the selected day and earlier events.

| Case | Staged at day 12 | Reserved |
| --- | ---: | ---: |
| Complete | 1,000 | 0 |
| Missing reproduction evidence | 400 | 600 |
| Duplicate report and approval | 1,000 | 0 |
| Corrected evidence approved on day 8 | 1,000 | 0 |
| Self-review | 400 | 600 |
| Maintenance requests 251 | 750 | 250 |

Run `node milestone.test.cjs` and `node milestone.ui.cjs`. The browser suite uses the existing Playwright Core installation and Chrome, or an installed Chromium with BROWSER_CHANNEL=chromium.

The dates, evidence, roles, outcomes and MOC are synthetic. The model checks role labels and report references, without authenticating people or verifying deliverables. No DAO vote, contract or transaction occurs.

Conceptual references: [Decidim accountability](https://docs.decidim.org/en/develop/admin/components/accountability.html) and [Open Contracting milestones](https://standard.open-contracting.org/latest/en/guidance/map/milestones/). The amounts and rules above are local assumptions.

AI-assisted · human-reviewed · [AI content labelling policy](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
