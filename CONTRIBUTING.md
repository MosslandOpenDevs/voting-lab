# Contributing to Mossland Voting Lab

Reports and pull requests are welcome in English or Korean. Include a synthetic profile, expected rounds and actual results. For visual changes, include the browser and viewport. Keep real ballots, personal details and credentials out of examples.

## Local checks

Use Node.js 22 and npm. The demo runs from index.html without a build step. The counting module and exhaustive tests have no package dependencies.

```sh
npm test
npm ci --ignore-scripts
npx playwright-core install chromium
BROWSER_CHANNEL=chromium npm run test:ui
```

The browser check defaults to installed Chrome when BROWSER_CHANNEL is unset. It covers rules, editing, shared links, JSON files, A4 layout, 320px screens, three languages and reduced motion on all three pages. The official API is replaced by fixed answers. **node commons.test.cjs --online** asks it once. GitHub Actions runs both test suites on pushes and pull requests.

## Media

Install FFmpeg. Run **BROWSER_CHANNEL=chromium npm run render**. The renderer writes the README pictures under output/. Font metrics can vary by platform. Review the files before copying them to the repository root, and keep everything else in output/ local.

## Making changes

- site.css and site.js hold the header, type, colors, controls and language shared by the three pages. layout.cjs checks what every page must keep at each width.
- Keep the ranking order and JSON examples consistent across the two guides.
- For a rule change, document tie handling and add an independent calculation to test.cjs.
- For interface changes, check Korean, English and Japanese labels, keyboard controls and the print layout.
- Describe the behavior change and tests in the pull request.

## 한국어

한국어로도 이슈와 변경 제안을 받습니다. 오류 보고에는 합성 선호 분포와 예상 결과, 실제 집계표를 적어 주세요. 실제 투표 자료나 개인 정보는 올리지 마세요. 집계 규칙을 변경하면 동률 처리 기준과 독립 검산식을 추가하고 두 언어의 안내를 함께 갱신해 주세요. 위 명령으로 검증한 결과를 변경 설명에 포함해 주세요.

## Tool licenses

The project uses the [MIT License](LICENSE). Development tools retain their own licenses.

- [Node.js](https://github.com/nodejs/node/blob/main/LICENSE) — MIT and bundled notices
- [Playwright Core](https://github.com/microsoft/playwright/blob/main/LICENSE) — Apache-2.0
- [Chromium](https://chromium.googlesource.com/chromium/src/+/main/LICENSE) — BSD-style and third-party notices
- [FFmpeg](https://ffmpeg.org/legal.html) — LGPL or GPL depending on build
- [x264](https://www.videolan.org/developers/x264.html) — GPL

---

작성 방식: **AI 보조 · 사람 검토 예정** · [AI 생성 콘텐츠 표시 정책 v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

Authoring: **AI-assisted · human review pending** · [AI-Generated Content Labelling Policy v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
