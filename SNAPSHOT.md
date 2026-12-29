# Snapshot Hub JSON · 투표 가져오기

Use the [Snapshot Hub GraphQL API](https://docs.snapshot.box/tools/api) for one binary single-choice proposal. Replace PROPOSAL_ID and save the JSON response locally. In dao.html choose the file under **Compare a Snapshot vote**. The synthetic example exercises the same parser.

[Snapshot Hub](https://docs.snapshot.box/tools/api)에서 양자택일 단일 선택 제안의 ID로 PROPOSAL_ID를 교체해 조회하세요. JSON 응답을 로컬에 저장하고 dao.html의 **Snapshot 투표로 비교하기**에서 선택하세요. 합성 예시는 같은 파서를 사용합니다.

```graphql
query Votes {
  votes(first: 1000, skip: 0, where: { proposal: "PROPOSAL_ID" }) {
    voter
    vp
    choice
    proposal { id type choices }
  }
}
```

- Choice 1 maps to A and 2 to B. The proposal type must be single-choice. Each voter can appear once. VP is the supplied voting power (0–10¹⁵), which may incorporate strategy weights and delegations.
- For additional pages, increase skip and combine the rows in a single data.votes array. Limits are 10,000 rows and 5 MB. Missing pages cannot be detected. The importer does not verify signatures, eligibility or the official result.
- All processing stays in the browser. Only the labels, choices and weights are used after parsing. Never commit voter files. Use the synthetic example for screenshots.

선택지 1은 A, 2는 B입니다. VP는 이미 위임이나 전략이 반영된 의결권일 수 있습니다. 여러 페이지는 skip을 늘려 조회한 뒤 data.votes 배열 하나로 합치세요. 최대 10,000표, 5 MB이며 중복 계정은 거부합니다. 누락된 페이지, 자격, 서명과 공식 결과는 검증하지 않습니다. 브라우저 안에서만 처리하며 실제 투표 파일을 커밋하지 마세요.

---

작성 방식: **AI 보조 · 사람 검토 예정** · [AI 생성 콘텐츠 표시 정책 v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

Authoring: **AI-assisted · human review pending** · [AI-Generated Content Labelling Policy v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
