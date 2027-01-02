# Bible Study 2.0 — 데이터 스키마와 복구 규약 (개발 후보)
이 문서는 공개 소스의 현재 구현 기준이며 실사용 자료나 실제 성경 번역문을 포함하지 않습니다.
## 저장 위치
- Bible Study/: 관리 영역. 01. 본문 정리(권별 고정 장 파일, 권 개요, 복합 범위), 02. 개인 연구, 03. 말씀 필기(연/월), 04. 성경 위키(대표 유형), 05. 질문, 06. 개인 관주, 07. 첨부 자료.
- Bible Study 복구/: 날짜별 수정 이력/충돌, 휴지통, 미저장 초안, 자료 작업 기록, 내보내기 및 1.x 초기화 관련 백업. 관리 인덱스에서는 제외.
- KoreanRevisedVersion (설정으로 선택 가능): 읽기 전용 원본. 1.x Bible Study 연구 및 기타 폴더는 기본 인덱스에서 제외.
- 설정은 기존 Obsidian plugin data.json의 bs2 영역에 병합 저장. 다른 플러그인 및 기존 동기화 설정에는 접근하지 않음.
## 논리 모델
| 필드 | 규약 |
|---|---|
| schemaVersion | 2 |
| id | 문서 전체에 대한 안정적 영구 ID. 경로/제목과 별개. |
| kind | chapterSummary, bookSummary, rangeSummary, research, sermon, wiki, question, relation |
| title | 빈 문자열 허용. 파일명과 별개. |
| metadata | JSON 호환 확장 객체. 필기 날짜/eventType은 필기 맥락에만 사용. 다른 문서에 연구 상태 또는 작성일 강제 없음. |
| blocks | 깊이 우선 순서의 블록 배열. ID·부모·순서·원문 보존. |
| block.id / parentId | ID 고유. parentId null은 루트. 같은 문서 부모만 허용. 고아·순환 거부. |
| block.title / text / type | 문자열, 내용과 제목은 분리. 선택적 블록 유형. |
| refs | {bookId,startChapter,startVerse,endChapter,endVerse}. 권 1–66, 장 양의 정수, 절 0은 장 범위. 실제 판본에서 구절 유효성 확인. |
| wikiIds / wikiRefs | 위키 영구 ID와 선택적 표시명/유형 스냅샷. 기본 자료와 개인 오버라이드 구분. |
| tags / sources | 별도 태그 배열, 출처 객체 배열. 문서/블록/위키 ID, 제목 및 첨부 경로 등 선택적 정보. |
| relations | 관계 객체 배열. to/target, type, origin, directed, reason, source, id 등. 구조적 포함과 의미 관계는 별개. |
| pendingRefs / dismissedReferenceKeys | 검토 대기 및 사용자가 검토 제외한 언급. 실제 연결을 의미하지 않음. 원문 유지. |
| metadata.redirects | 병합된 블록 ID의 리디렉션. 자기 자신 및 순환 금지. |
| _codec | 읽을 때 보존한 YAML 줄/줄바꿈/후행 줄 등. 독립 캐시가 아니라 인메모리 왕복 표현. |
JSON 호환 값만 허용하며 위험 속성 이름, 비유한 숫자, 순환 참조, 중복 ID를 거부합니다. 레퍼런스 대상이 누락된 경우 임의로 다른 ID에 연결하지 않습니다.
## Markdown 구조
파일은 YAML frontmatter (bs_schema, bs_id, bs_kind, bs_title, 선택적 bs_projection), BS2:doc 주석, 읽을 수 있는 문서 제목, 순서대로 반복되는 BS2:block 주석과 선택적 제목/표시 메타/사용자가 쓴 Markdown, BS2:end, 마지막 BS2:done 순서입니다. doc/block 주석은 JSON을 encodeURIComponent로 인코딩한 값을 담습니다. Projection 2는 위키 표시명, 출처·관계의 읽을 수 있는 표현을 생성합니다. 이전 projection은 수정하지 않은 경우 그대로 왕복합니다.
- BS2 주석으로 시작하는 사용자의 일반 텍스트 줄은 literal marker를 통해 충돌을 예방합니다.
- 일반 Markdown 내용 영역 편집을 지원합니다. 생성된 구조 주석, 표시용 제목/메타를 직접 변경하거나 제거하면 구조 오류로 격리될 수 있습니다. 제목/분류 등 구조 변경은 플러그인 편집기를 권장합니다.
- YAML 미지 필드, CRLF/LF, 사용자 원문 및 후행 줄은 지원 범위에서 유지합니다. 깨진 YAML/주석/ID를 자동으로 재생성하여 덮어쓰지 않습니다.
- 실제 구조의 검증 권위는 modules/model.js의 validateDocument/encodeDocument/decodeDocument입니다. 이 문서 예시와 외부 Markdown 파서만으로 원본 수정을 강행하지 마세요.
## 쓰기·동기화 및 복원
Vault의 process API 사용 전 읽은 원본과 기준값을 비교합니다. 독립 수정은 병합을 시도하되 같은 블록 충돌은 양측 사본을 복구 폴더에 보존합니다. 다중 파일 이동/병합은 검증된 전후 원본과 작업 기록을 남기고 후속 수정 시 자동 롤백을 거부합니다. 클라우드 동기화 전체의 원자적 트랜잭션을 보장하지 않습니다.
전체 내보내기는 관리 Markdown과 허용 첨부만 복사하고 manifest에 SHA-256을 기록합니다. 복원은 해시·경로·ID·기존 파일을 사전 검사하여 누락 파일만 생성합니다. 일부 실패 시 원본 백업을 보존하며 재시도할 수 있습니다. 같은 내용의 대상은 건너뜁니다.
휴지통 및 보존 정책은 확인을 거치며 기존 연구·원문 자동 삭제 없음. 독립적인 보관함 외부 백업은 사용자가 수행해야 합니다.
## 시험 및 한계
합성 Vault, model/codec, 편집기/검색 통합 자동 테스트의 범위와 실제 기기 검증 조건은 TESTING.md 참조. 실제 Remotely Save, BRAT, 모바일 IME 및 최소 Obsidian 버전은 출시 전 확인 필요.
