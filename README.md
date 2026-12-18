# Mossland Voting Lab

## 한국어

index.html을 로컬 브라우저로 열고 **표 이동 보기**를 누르세요. 합성 데이터에서 A>B>C 4명, B>C>A 3명, C>B>A 2명입니다. 최다 득표는 A입니다. 결선에서 C를 지지했던 주황색 두 표가 B로 옮겨 B가 5대 4로 이깁니다. 색은 최초 선택을 나타냅니다. 순위별 인원을 수정한 뒤 현재 방식의 JSON을 저장하거나 검산표가 포함된 비교 카드를 인쇄할 수 있습니다.

voting.js의 count(weights, rule)은 ABC, BCA, CBA, ACB, BAC, CAB 순으로 음이 아닌 정수 인원 6개를 받습니다. 합계는 1~99명입니다. 모든 동률은 A, B, C 순으로 정합니다. 첫 선택의 상위 둘이 항상 결선에 올라갑니다. 이 우선순위는 결과에 영향을 줄 수 있습니다.

node test.cjs로 1~9명의 순위별 인원 분포 5,004개를 전수 검사했습니다. 유권자 순서만 다른 경우는 한 번 셉니다. 탈락자별 덧셈식으로 독립 계산한 두 방식의 라운드와 당선자가 모두 일치했습니다. 같은 당선자와 동률도 포함합니다. smallest()가 찾은 양 라운드 모든 득표수가 서로 다른 최소 역전 사례는 9명입니다.

실측 자료가 아닙니다. 세 안건, 완전 순위, 고정된 선호와 참여를 가정합니다. 전략 투표, 위임, 토큰 가중치와 공정성 평가는 다루지 않습니다. 아래 명령으로 검증하고 미디어를 재생성합니다. 프로젝트 자체의 배포 라이선스는 미정입니다.

## English

Open index.html directly and press ▶ to transfer votes. Edit the six ranking counts, export the selected rule as JSON or print a comparison card. Orange dots retain their original choice C and move to B. The synthetic profile [4,3,2,0,0,0] gives A a plurality and B a 5–4 runoff victory.

Call count(weights, rule) in voting.js with nonnegative integer frequencies in ABC, BCA, CBA, ACB, BAC, CAB order, totaling 1–99. The top two always advance. Alphabetical priority breaks ties at every stage and may affect outcomes.

The test checks all 5,004 anonymous profiles with 1–9 voters against separate elimination formulas, including ties and unchanged winners. All rounds and winners matched. Nine voters are necessary for a reversal with no tied counts in either round. These are simulations with three options, complete rankings, fixed preferences and unchanged turnout. They do not measure fairness or model strategy, delegation or token weights.

### JSON

```json
{"rule":"plurality","winner":"A","rounds":[{"A":4,"B":3,"C":2}]}
{"rule":"runoff","winner":"B","rounds":[{"A":4,"B":3,"C":2},{"A":4,"B":5}]}
```

### 재현 / Reproduction

Use Node.js 20+, npm and FFmpeg with libx264. Rendering defaults to installed Chrome. For open-source Chromium use the following commands.

```sh
node test.cjs
npm ci
npx playwright-core install chromium
BROWSER_CHANNEL=chromium node render.cjs
```

Browser checks and local outputs include demo.png, preview.gif and short.mp4 (540×960, 18 s, silent) under ignored output/. Fonts depend on the system. Install Korean fonts for rendering.

### 출처와 라이선스 / Sources and licenses

Original synthetic ballots and implementation. Related work from the project brief is [GovXS](https://github.com/GovXS/Evaluating-Voting-Design-Tradeoffs-for-Retro-Funding). No third-party dataset or runtime library is bundled. No project license granted yet.

- [Node.js](https://github.com/nodejs/node/blob/main/LICENSE) — MIT and bundled notices
- [Playwright Core](https://github.com/microsoft/playwright/blob/main/LICENSE) — Apache-2.0
- [Chromium](https://chromium.googlesource.com/chromium/src/+/main/LICENSE) — BSD-style and third-party notices
- [FFmpeg](https://ffmpeg.org/legal.html) — LGPL or GPL depending on build, GPL with libx264
- [x264](https://www.videolan.org/developers/x264.html) — GPL
