# Mossland Voting Lab

<!-- opendevs-badges:start -->
[![Voting Lab checks](https://github.com/MosslandOpenDevs/voting-lab/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/MosslandOpenDevs/voting-lab/actions/workflows/test.yml?query=branch%3Amain)
[![Website: voting-lab](https://img.shields.io/badge/Website-voting--lab-2563eb?style=flat)](https://mosslandopendevs.github.io/voting-lab/)
[![License (code): MIT](https://img.shields.io/badge/License%20%28code%29-MIT-64748b?style=flat)](https://github.com/MosslandOpenDevs/voting-lab/blob/main/LICENSE)
<!-- opendevs-badges:end -->

[English](README.md) · [기여 안내](CONTRIBUTING.md) · [MIT 라이선스](LICENSE)

[**투표 방식 비교하기**](https://mosslandopendevs.github.io/voting-lab/) · [DAO 의결권 실험](https://mosslandopendevs.github.io/voting-lab/dao.html)

9명의 선호 순위가 같아도 최다 득표에서는 A가 4표로 이기고 결선에서는 B가 5표로 이깁니다. C를 선택한 두 표가 어디로 이동하는지 확인하세요.

![9명의 선호 순위와 후보별 첫 선택 집계](ranked-ko.png)

**토큰을 많이 가진 계정은 의결권을 얼마나 행사할 수 있을까요?** 저장소를 내려받아 **dao.html**을 열면 DAO 실험을, **index.html**을 열면 순위 투표 실험을 시작합니다. 두 화면 모두 지갑 연결이나 서버 없이 작동합니다.

![합성 DAO에서 최대 의결권이 토큰 비례 96.2%에서 상한 적용 시 20%로 바뀌는 예시](dao-preview.png)

## DAO 의결권 실험

가상 토큰 10,000개를 가진 한 계정은 A를, 100개씩 가진 네 계정은 B를 지지합니다. 모두 참여한 합성 사례입니다.

| 방식 | A | B | 우세 |
|---|---:|---:|---|
| 계정당 한 표 | 1 | 4 | B |
| 토큰 비례 | 10,000 | 400 | A |
| 잔액의 제곱근 | 100 | 40 | A |
| 계정별 상한 100 | 100 | 400 | B |

- **대규모 보유자 실험**에서 계정 1의 잔액을 400으로 바꾸면 토큰 비례 방식에서, 1,600으로 바꾸면 제곱근 방식에서 동률입니다. 계정 수와 사람 수는 다를 수 있고 잔액을 여러 계정으로 나누면 결과도 달라집니다.
- **위임 예시**에서는 계정 1과 2가 계정 3의 선택을 따릅니다. 계정별 가중치와 상한을 먼저 계산하므로 위임받은 계정은 상한보다 큰 의결권을 행사할 수 있습니다. 연쇄·순환 위임은 허용하지 않습니다. 수임자가 미참여하면 위임된 표도 집계에서 빠집니다.
- **정족수**는 각 방식의 전체 의결권 중 행사한 비율로 판단합니다. 초기화 후 계정 1을 미참여로 바꾸면 50% 기준에서 계정당 한 표는 4/5로 충족하고 토큰 비례는 400/10,400으로 미달합니다. 기준과 같으면 충족하며 동률이거나 투표가 없으면 승자를 정하지 않습니다.
- **Snapshot 가져오기**에서 합성 예시를 실행하거나 [Hub 응답 파일](SNAPSHOT.md)을 불러오세요. 가져온 표에 한해 비교하며 이 모드에서는 정족수와 위임을 비활성화합니다.

모스랜드의 실제 의결 규정이나 실측 결과를 나타내지 않습니다. 거래 실행과 본인 인증 기능은 없습니다. 제곱근 방식은 잔액을 변환합니다. 자바스크립트 수치 연산에서 상대 차이가 10⁻¹² 이하면 동률로 처리합니다.

## 순위 투표 실험

**아홉 명의 선호는 그대로인데 최다 득표로는 A가, 결선에서는 B가 당선됩니다.**

모스랜드의 투표 방식 비교기는 DAO와 오픈소스 커뮤니티가 의결 규정을 정하기 전에 같은 선호로 두 방식을 비교할 수 있는 실험 도구입니다.

![합성 사례에서 C를 지지한 주황색 두 표가 B로 이동하는 과정](overview.gif)

## 직접 실험하기

저장소를 내려받아 index.html을 브라우저에서 여세요. 서버나 지갑 연결은 필요 없습니다.

1. **표 이동 보기**를 누르세요. 점의 색은 첫 번째 선택을 나타냅니다.
2. **같은 당선자**를 누른 뒤 A › B › C 인원을 5명에서 4명으로, C › B › A 인원을 1명에서 2명으로 바꿔 보세요.
3. **현재 방식 JSON**으로 결과를 저장하거나 **비교 카드 인쇄**로 두 결과를 의결 제안서에 첨부하세요.

## DAO 지원 사업을 하나 고른다면

개발 도구(A), 문서화(B), 행사(C) 중 한 사업을 고른다고 가정합니다. 4명은 A › B › C, 3명은 B › C › A, 2명은 C › B › A 순으로 선호합니다. 모두 합성 데이터입니다.

| 방식 | A | B | C | 당선 |
|---|---:|---:|---:|---|
| 최다 득표 | 4 | 3 | 2 | A |
| 상위 2개 안건 결선 | 4 | 5 | 제외 | B |

첫 선택만 세면 A가 앞섭니다. 결선에서는 각자 상위 두 안건 중 더 선호하는 쪽에 투표합니다. 행사를 지지했던 두 명 모두 개발 도구보다 문서화를 선호해 B가 이깁니다.

**가정과 한계**
결선 진출과 당선 모두 동률이면 A, B, C 순으로 우선합니다. 이 규칙 자체가 결과를 바꿀 수 있습니다. 모든 참여자가 세 안건의 순위를 정하며 참여자와 선호는 고정됩니다. 1인 1표로 계산하고 토큰 가중치, 위임, 전략 투표는 다루지 않습니다. 실제 표를 수집하거나 제도의 공정성을 판정하지 않습니다.

## 검산과 재현

[voting.js](voting.js)의 count 함수는 ABC, BCA, CBA, ACB, BAC, CAB 순으로 인원 6개와 방식(plurality 또는 runoff)을 받습니다. 각 인원은 음이 아닌 정수이며 총 1~99명입니다. [JSON 예시](README.md#reproduce-the-result)에서 두 결과를 확인하세요.

Node.js 22에서 **npm test**를 실행하세요. 유권자 순서만 다른 경우를 한 번으로 세어 1~9명의 선호 분포 5,004개를 검사합니다. 탈락 안건별로 따로 계산한 검산식과 두 방식의 모든 라운드 및 당선자가 일치했습니다. 각 라운드 안에서 득표수가 모두 다를 때 당선자가 바뀌는 최소 인원은 9명입니다.

각 인원수에서 선호 분포에 중복이 없는지, 분포 개수가 여섯 가지 순위에 인원을 배분하는 조합의 수와 일치하는지도 확인합니다.

## 동률을 허용하면 어떻게 달라질까요?

**3자 동률 · 3명**을 누르거나 `smallest({ allowTies: true })`를 호출하세요. A › B › C, B › C › A, C › B › A를 한 명씩 선택하면 세 안건이 각각 한 표를 받습니다. 동률 우선순위에 따라 최다 득표 방식에서는 A가 당선되고, 결선에는 A와 B가 진출합니다. C를 지지한 한 표가 B로 이동해 B가 2대 1로 이깁니다.

이 동률 규칙에서는 3명이면 당선자가 바뀔 수 있습니다. **동률 없는 최소 반례 · 9명**을 누르면 동률 처리 없이 결과가 바뀌는 사례로 돌아갑니다.

[브라우저 검증과 미디어 재생성](CONTRIBUTING.md) · [투표 이론과 관련 연구](README.md#further-reading)

[UK Parliament · Commons Votes API](https://commonsvotes-api.parliament.uk/data/divisions.json/search?take=16)

Contains Parliamentary information licensed under the [Open Parliament Licence v3.0](https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/).

---

작성 방식: **AI 보조 · 사람 검토** · [AI 생성 콘텐츠 표시 정책 v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

> 초안 PR 변경분 (2026년 12월 배지 블록): **AI 보조 · 발행 전 사람 검토 예정** (사람 검토 완료 후 병합 전에 이 임시 초안 안내를 제거합니다).
