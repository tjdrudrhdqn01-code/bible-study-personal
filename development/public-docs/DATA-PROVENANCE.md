# Bible Study 2.0 기본 데이터 출처 및 배포 범위

이 문서는 **개발 후보판**의 데이터 명세입니다. 2.0의 정식 출시 여부 및 실제 사용자 판본 호환성은 별도 검증 사항입니다. 성경 번역문, 사용자의 연구 자료, 인증 정보는 공개 데이터에 포함하지 않습니다.

## 1. 현재 데이터와 한계

| 유형 | 수록 |
|---|---:|
| 인물 | 114 |
| 장소 | 45 |
| 사건 | 40 |
| 민족·집단 | 14 |
| 주제·교리 | 25 |
| 원어·용어 | 15 |
| 역사·문화 | 12 |
| 사물·상징 | 15 |
| 시대·연대 | 12 |
| 합계 | 292 |
| 별도 위키 관계 | 102 |
| 서사 연대표 사건 | 39 |
| 직접 작성 관주 | 20 |
| OpenBible 표본 관주 | 1,928 |
| 총 관주 | 1,948 |

직접 작성 시드는 짧은 독립 연구 안내, 성경 참조 주소, 식별자와 별칭, 분류·관계의 근거만 포함합니다. 명칭이 같은 대상을 별도 ID로 분리하며 관계를 혼동하지 않습니다. 현대 지리 비정, 고고학적 확정 연도, 학술적 해석 및 교리적 결론을 확정하지 않습니다. 주제 상하 관계는 탐색용 분류이며 특정 신학적 분류를 유일한 정답으로 주장하지 않습니다. 연대표는 성경 기사 중심의 대략적인 서술 배치이며 정확한 역사 연대는 제공하지 않습니다.

기본 원어 항목에는 대표 표제어와 색인 ID 및 대표 구절이 있고, 개별 검토 링크가 기록됩니다. 현대 사전 정의 및 성경 번역문은 포함하지 않습니다. 대표 본문은 연구 후보이며 모든 언어 형태 또는 의미, 전체 인물·지리·사건·관주를 포괄하는 전문 사전이나 확정 주석으로 표현하지 않습니다.

기존 137개 시드의 ID는 확대 시 유지하였습니다. 292개 시드는 `base-data-draft.json`, 버전 `2027-01-03-curated-v2`, source ID `bs20-curated`로 독립 작성한 프로젝트 메타데이터입니다. 구절 주소는 사용자 성경 판본에 따라 일치하지 않을 수 있으므로 실제 판본 기준으로 별도 확인해야 합니다.

## 2. OpenBible.info 관주 데이터 (CC BY 4.0)

**Required attribution / 필수 크레딧**

> Cross-reference data courtesy of OpenBible.info, licensed under Creative Commons Attribution 4.0 International. Adapted by Bible Study 2.0: sampled positive vote rows, selected top per verse with caps, mapped textual verse addresses to numeric IDs, and normalized relation type; no Bible translation text included.

- 원 제공자: [OpenBible.info Bible Cross References](https://www.openbible.info/labs/cross-references/).
- 라이선스: [CC BY 4.0 International](https://creativecommons.org/licenses/by/4.0/). 제공자의 ESV 인용문에는 별도 저작권이 있으므로 포함하지 않습니다.
- 공개 출처 미러: [scrollmapper/bible_databases, 고정 소스](https://github.com/scrollmapper/bible_databases/blob/e1b254cef86d0e65b1a5d1a94b8b112d0f296a2c/sources/extras/cross_references.txt), commit `e1b254cef86d0e65b1a5d1a94b8b112d0f296a2c`, blob `63a67185fd17ca27ce2f6335c992c312c2422f38`, 원천 파일 헤더 날짜 2024-11-04.
- 전수 데이터가 아닌 1,928개 표본: 36 구간(9,750줄, 헤더 포함)에서 양수 투표만 선별하고, 구간당 제한과 출발 절 중심 우선순위 적용. 다른 보강 구간에서 양수 후보 25개를 더해 최종 1,928개. 출발 기준 32권, 대상 기준 66권. 표본에 포함되지 않은 연결이 없다는 뜻이 아닙니다.
- 저장 데이터: 원 행 번호, 투표, 양쪽 숫자 범위 참조, 제공자·라이선스·출처. 원본 타입은 일반 관련 구절로만 해석하고 투표를 학문적·신학적 사실 확신도로 승격하지 않습니다.
- 개발 시 전체 메타데이터 파일 `base-crossrefs-openbible-sample.json`을 검증한 후 행 중심 표현 `base-crossrefs-openbible-rows.json`으로 압축했습니다. 런타임 번들에 들어가는 행의 필드는 row ID, vote, 출발·대상 각각 (bookId,startChapter,startVerse,endChapter,endVerse)입니다. 출처 표기를 유지합니다.

## 3. 시험용 참조 번호 표 (MIT, 런타임 미포함)

`tests/catalog-validation.test.js`는 OpenBible.info의 [Bible-Passage-Reference-Parser](https://github.com/openbibleinfo/Bible-Passage-Reference-Parser/blob/9f16bdf809bef2edb2f7d819911a0302a4301e71/esm/lang/en.js) 기본 versification 숫자 표의 개신교 66권 부분만 정규화하여 검증용으로 사용합니다. 소스 commit `9f16bdf809bef2edb2f7d819911a0302a4301e71`, blob `b9b38b6cf57a3b4f72cf9fb5a6b115cdcba7d5af`. 66권·1,189장·31,103절이 이 테스트 판본에 포함되며 사용자 보유 판본의 동일성은 보장하지 않습니다. 성경 번역문이나 다른 파서 코드를 번들에 사용하지 않습니다.

원 [MIT License](https://github.com/openbibleinfo/Bible-Passage-Reference-Parser/blob/9f16bdf809bef2edb2f7d819911a0302a4301e71/LICENSE.md)의 고지를 시험 소스와 함께 보존합니다.

```
Copyright (c) 2011-2026 Stephen Smith

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## 4. 추가 데이터 후보 (번들 미포함)
- [STEPBible Data](https://github.com/STEPBible/STEPBible-Data): 제공자 CC BY 4.0. 개별 제3자 데이터·본문·AI 생성 설명 검토 필요. 포괄적 고유명 목록 및 원어·절 체계 후보.
- [OpenBible.info Bible Geocoding Data](https://github.com/openbibleinfo/Bible-Geocoding-Data): CC BY 4.0 데이터와 OSM·이미지 등 별개 권리를 구분. 공간 좌표·사진·위치 비정 데이터는 이번 번들 미포함. 동명 장소 구분은 참고할 수 있음.
- [Theographic Bible Metadata](https://github.com/robertrouse/theographic-bible-metadata): CC BY-SA 4.0. 별도 데이터 팩에 적용 가능성 검토, 현재 번들 미포함.
- [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing): 정형 데이터 CC0, 설명/위키 콘텐츠 및 사진 라이선스는 별도.
- 위 후보의 자료를 실제 배포에 포함하기 전 정확한 판본·파일·라이선스·권리 예외·원천 주소·변경·출처·불확실성을 개별 검증해야 합니다.

## 5. 공개 업로드 허용 범위 (allowlist 원칙)
허용: 명시적으로 검토한 앱 소스, manifest와 styles.css, builds의 세 릴리스 자산, 개발/빌드 명령 및 CI 설정, 테스트 코드와 합성 fixture, 위에서 검토한 기본 데이터 및 라이선스, 공개 설치·검증 문서. 배포 전에 파일 단위 허용 목록과 비밀 정보 검사, 크기 검사, 실제 번들/소스 일치를 확인합니다. 신규 데이터 소스는 별도 라이선스 검토를 통과해야 합니다.

금지: 개인 보관함 및 원문 성경 파일, 개인 메모와 첨부·백업·휴지통, 실제 보관함의 `.obsidian` 전체, 개인 data.json, Remotely Save/Dropbox 설정, 토큰·비밀 키·사용자 식별 정보, 개인 로그·캐시, 원본 ZIP, 개인 환경 경로 및 파일 목록. 공개 문서 중에는 검증용 합성 입력 또는 공개 메타데이터만 둡니다.
