# Mossland Voting Lab

<!-- opendevs-badges:start -->
[![Voting Lab checks](https://github.com/MosslandOpenDevs/voting-lab/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/MosslandOpenDevs/voting-lab/actions/workflows/test.yml?query=branch%3Amain)
[![Website: voting-lab](https://img.shields.io/badge/Website-voting--lab-2563eb?style=flat)](https://mosslandopendevs.github.io/voting-lab/)
[![License (code): MIT](https://img.shields.io/badge/License%20%28code%29-MIT-64748b?style=flat)](https://github.com/MosslandOpenDevs/voting-lab/blob/main/LICENSE)
<!-- opendevs-badges:end -->

[English](README.md) · [기여 안내](CONTRIBUTING.md) · [MIT 라이선스](LICENSE)

[**같은 표를 다섯 가지로 세어 보기**](https://mosslandopendevs.github.io/voting-lab/#ko) · [DAO 의결권 실험](https://mosslandopendevs.github.io/voting-lab/dao.html)

아홉 명의 순위는 그대로인데 최다 득표에서는 A가, 결선 투표에서는 B가, 순위 점수와 맞대결에서는 C가 이깁니다. 표를 직접 바꾸고, 세는 과정을 따라가고, 만든 사례를 링크로 나눌 수 있습니다.

![같은 9표를 다섯 규칙으로 세어 A, B, B, C, C가 당선되는 화면](ranked-ko.png)

저장소를 내려받아 **index.html**을 열면 순위 투표를, **dao.html**을 열면 DAO 의결권을, **commons.html**을 열면 영국 하원 표결을 살펴볼 수 있습니다. 모두 지갑 연결이나 서버 없이 작동합니다.

## DAO 의결권 실험

**토큰을 많이 가진 계정은 의결권을 얼마나 행사할 수 있을까요?** 가상 토큰 10,000개를 가진 한 계정은 A를, 100개씩 가진 네 계정은 B를 지지합니다. 모두 참여한 합성 사례입니다.

![같은 다섯 계정을 네 규칙으로 센 화면. 토큰 비례와 제곱근에서는 A가, 계정당 한 표와 상한 적용에서는 B가 앞섭니다.](dao-preview-ko.png)

| 방식 | A | B | 우세 |
|---|---:|---:|---|
| 계정당 한 표 | 1 | 4 | B |
| 토큰 비례 | 10,000 | 400 | A |
| 잔액의 제곱근 | 100 | 40 | A |
| 계정별 상한 100 | 100 | 400 | B |

- **잔액.** 계정 1의 잔액을 끌거나 직접 입력하세요. 토큰 비례는 400에서, 제곱근은 1,600에서 동률입니다. 막대의 색은 잔액마다 누가 앞서는지 나타냅니다.
- **지갑 수.** 같은 잔액을 지갑 다섯 개로 나누면 계정당 한 표(5–4)와 상한 적용(500–400)에서도 A가 앞섭니다. 계정 수와 사람 수는 다를 수 있습니다.
- **위임 예시**에서는 계정 1과 2가 계정 3의 선택을 따릅니다. 계정별 가중치와 상한을 먼저 계산하므로 위임받은 계정은 상한보다 큰 의결권을 행사할 수 있습니다. 연쇄·순환 위임은 허용하지 않습니다. 맡은 계정이 참여하지 않으면 위임된 표도 집계에서 빠집니다.
- **정족수**는 각 방식의 전체 의결권 중 행사한 비율로 판단합니다. 처음 예시에서 계정 1을 **불참**으로 바꾸면 50% 기준에서 계정당 한 표는 4/5로 충족하고 토큰 비례는 400/10,400으로 미달합니다. 기준과 같으면 충족하며 동률이거나 투표가 없으면 승자를 정하지 않습니다.
- **링크**에는 설정이 그대로 담깁니다. `#accounts=10000A.100B.100B.100B.100B&cap=100&quorum=50&wallets=5&rule=equal`처럼 잔액 뒤에 선택(A, B, 불참은 N)과 위임한 계정의 번호를 붙입니다.
- **Snapshot 투표로 비교하기**에서 합성 예시를 실행하거나 [Hub 응답 파일](SNAPSHOT.md)을 불러오세요. 가져온 표만 비교하며 이때 정족수와 위임은 다루지 않습니다. 가져온 표는 주소에 담기지 않습니다.

모스랜드의 실제 의결 규정이나 실측 결과를 나타내지 않습니다. 거래 실행과 본인 인증 기능은 없습니다. 제곱근 방식은 잔액을 변환합니다. 자바스크립트 수치 연산에서 상대 차이가 10⁻¹² 이하면 동률로 처리합니다.

## 순위 투표 실험

![결선에서 C의 두 표가 B로 옮겨 가고 순위 점수와 맞대결에서는 C가 이기는 과정](overview.gif)

첫 화면은 같은 표를 다섯 규칙으로 동시에 셉니다. 처음 예시는 합성 데이터이며 4명은 A › C › B, 3명은 B › C › A, 2명은 C › B › A 순으로 적었습니다.

| 규칙 | 세는 방법 | A | B | C | 당선 |
|---|---|---:|---:|---:|---|
| 최다 득표 | 첫 번째 선택만 셉니다 | 4 | 3 | 2 | A |
| 결선 투표 | 상위 두 명만 남기고 다시 셉니다 | 4 | 5 | 탈락 | B |
| 꼴찌 탈락(즉석 결선, IRV) | 꼴찌를 한 명씩 빼며 다시 셉니다 | 4 | 5 | 탈락 | B |
| 순위 점수(보르다) | 1순위 2점, 2순위 1점 | 8 | 8 | 11 | C |
| 맞대결(콩도르세) | 상대별 일대일에서 이긴 수 | 0 | 1 | 2 | C |

1. 규칙을 누르세요. 점 하나가 한 표이고 색은 첫 번째 선택입니다. 탈락한 후보의 점은 다음 순위로 옮겨 갑니다.
2. −와 +로 표를 더하고 빼거나, 순위를 눌러 순서를 바꾸세요. 누르지 않은 후보는 빈칸으로 남습니다. 당선자가 바뀐 규칙에는 이전 당선자와 새 당선자가 함께 표시됩니다.
3. **링크 복사**는 `#votes=4ACB.3BCA.2C&rule=irv`처럼 표를 그대로 담습니다. 표 수 뒤에 순위를 붙이며 후보는 A~E 다섯 명, 표는 모두 합쳐 99장까지입니다. **결과 JSON 저장**과 **비교표 인쇄**로도 남길 수 있습니다.

다른 예시에서는 다섯 규칙의 당선자가 모두 다른 55표, 과반을 얻고도 점수에서 지는 경우, 세 후보가 서로 물고 물리는 경우, 세 후보 동률, 빈칸이 결과를 바꾸는 경우를 볼 수 있습니다. 한국어·영어·일본어를 지원하고 서버나 빌드 없이 작동합니다. 주소 끝의 `#ko`, `#en`, `#ja`로 언어를 고를 수 있습니다.

## 계산 기준

- **동률**은 탈락자를 정할 때를 포함해 A, B, C, D, E 순으로 정합니다. 이 순서 때문에 당선자가 갈린 규칙에는 표시를 하고 다른 순서라면 누가 이길 수 있는지 알려 줍니다.
- **빈칸.** 순위를 매긴 후보는 빈칸으로 둔 후보보다 앞섭니다. 둘 다 빈칸이면 비교하지 않습니다. 빈칸에는 점수가 없습니다. 적은 후보가 모두 탈락하면 그 표는 더 세지 않습니다.
- **맞대결**에서 모든 상대를 이긴 후보가 없으면 당선자를 정하지 않고, 물고 물리는 관계 때문인지 비긴 대결 때문인지 알려 줍니다.
- 참여자는 고정이며 한 사람이 한 표를 냅니다. 토큰 가중치, 위임, 전략 투표는 다루지 않습니다. 실제 표를 모으거나 어느 규칙이 더 공정한지 판정하지 않습니다.

## 검산과 재현

[voting.js](voting.js)는 화면 없이도 쓸 수 있습니다. 사용법과 저장 파일 형식은 [영어 안내](README.md#reproduce-the-results)에 있습니다. 순위별 인원 여섯 개를 받는 기존 `count` 함수도 그대로입니다.

Node.js 22에서 **npm test**를 실행하세요. 빈칸, 순환, 무승부, 동률을 포함해 손으로 계산한 결과와 다섯 규칙을 비교하고, 따로 만든 두 번째 구현으로 생성한 선거 4,000개를 다시 셉니다. 1~9명의 선호 분포 5,004개도 모두 확인합니다. 각 라운드의 득표수가 모두 다를 때 최다 득표, 결선, 맞대결의 당선자가 모두 달라지는 최소 인원은 9명입니다.

[브라우저 검증과 미디어 재생성](CONTRIBUTING.md) · [투표 이론과 관련 연구](README.md#further-reading)

[UK Parliament · Commons Votes API](https://commonsvotes-api.parliament.uk/data/divisions.json/search?take=16)

Contains Parliamentary information licensed under the [Open Parliament Licence v3.0](https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/).

---

작성 방식: **AI 보조 · 사람 검토** · [AI 생성 콘텐츠 표시 정책 v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
