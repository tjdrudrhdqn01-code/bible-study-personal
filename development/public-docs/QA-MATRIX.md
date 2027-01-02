# Bible Study 2.0 — QA trace and release gates (development)
This is a living verification matrix, not a claim of stable-release readiness. Automated results must be read for the actual commit and candidate hash. Synthetic fixtures never contain user data. Original 1.x baseline is preserved on main.
| ID | Automated or development evidence | Remaining verification |
|---|---|---|
| T01 | Scripture parser and reference/catalog validation, 66 books/1,189 chapters, range and abbreviation tests | Actual edition edge cases |
| T02 | Read-only parser and synthetic source integrity, no scripture text in bundle | User edition recheck in authorized local workspace |
| T03 | Conservative header detection, inline candidates, explicit review, invalid refs, original text | Device typing |
| T04 | Mock DOM independent/same-block composition behavior and caret | Actual Korean IME per platform |
| T05 | Same-date sermon suffix, title and filename tests | Real vault workflows |
| T06 | End-to-end synthetic edit and search; stable block IDs | Actual app, cache and UI |
| T07 | Hierarchy, move/copy, merge/split, undo, journal restoration | Touch interactions and relocation recovery |
| T08 | Four reading modes and editor split, mock controls | Actual viewport / split-view |
| T09 | Chapter/compound summary and ref index tests | Actual edition/large-range navigation |
| T10 | Research tools, source separation, prompt copy and reflection | Real clipboard and usability |
| T11 | Question hierarchy and state/linked research tests | Real app |
| T12 | Wiki multi-type, parent DAG, alias and custom wiki ID | Editorial coverage and real usability |
| T13 | Hide/override/merge, journal and undo tests | Upgrade simulation and full catalog editorial review |
| T14 | Explicit classification and indirect-only search | Real UI |
| T15 | Relations direction/provenance, path and timeline mock tests | Actual graphical responsiveness |
| T16 | Exact/partial/alias/compound queries, saved conditions, search return | Device timing and rendering |
| T17 | Markdown codec, CRLF, Unicode, unknown YAML, malformed region, rename | Actual external edits and recovery |
| T18 | Save failure, drafts, CAS/history and mock composition lifecycle | Real termination, disk pressure |
| T19 | Synthetic disjoint/block conflict, external edit protections | Actual multi-device collisions |
| T20 | Design preserves sync setup; no network runtime calls | Actual Remotely Save / Dropbox round-trip (unverified) |
| T21 | Archive/restore, duplicate protection, retention, export recovery | Actual Obsidian vault/trash behavior |
| T22 | Scoped reset plan, backup hashes, failed/rollback test | Real disposable test vault |
| T23 | CSS responsive rules, mock UI, safe-area design | Android/iPadOS/Windows physical device behavior |
| T24 | Host synthetic benchmark (31k verses, 10k blocks, 5k wiki, 30k relations), search timings | Real device cold/warm, chapter move, offline, memory |
| T25 | Exact tree/candidate allowlist, basic secret pattern scanner, source metadata and reference table | Final manual data provenance and privacy review |
| T26 | Deterministic development build, ID, package asset hashes | Minimum supported version and actual BRAT installation/update/rollback; release not published |
| T27 | Portable Markdown/attachment export and restoration, stable refs | Native app disable/reinstall and separate-vault transfer |
| T28 | Synthetic sermon-to-research/wiki/question end-to-end | Physical-device end-to-end and user workflow feedback |
## Gate rule
A synthetic pass is not proof of actual-device compatibility, licensing completeness, synchronization or usability. No 2.0 stable tag or automatic BRAT update until every required gate is verified. The optional Windows runner test downloads only the official installer and uses a generated isolated vault; even a pass is a limited virtual-runner smoke check, not physical PC or Korean IME proof.

## 실제 앱 검증 증거 (2027-01-03 한국시간)
- **Windows 가상 러너, 공식 Obsidian 1.16.2:** [실제 앱 시험](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53340441157), commit 7f5897db255513338e16292c5ccacc573b398d98. 공식 서명 설치본, 새 테스트 보관함에서 플러그인 활성화·성경 본문·편집기·Markdown 저장·보호 파일 해시 검증 통과. 실제 Electron 화면 작업 폭 1,056px 분할 및 416px 단일 열, 가로 넘침 없음, 마지막 버튼 스크롤 접근 통과. 강제 종료 후 같은 문서 ID와 블록 내용을 다시 열어 확인. 가상 프로필에서 플러그인 재활성화가 필요했으므로 활성화 설정 유지 자체는 합격으로 판정하지 않음.
- **동일 후보판 공개 검사·회귀·패키지:** [검증 및 자산](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53340441387). 이 링크는 해당 커밋의 증거이며 이후 버전은 별도 재검증 필요.
- **Android 에뮬레이터:** SDK/시스템 이미지 설치, 공식 APK 다운로드 및 서명 검사 확인. [이후 시험](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53341233274)은 앱 설치 전 에뮬레이터/ADB 접속 단계에서 시간 초과. 진단 보완 후 재시험 중이며 Android 앱 합격으로 기록하지 않음.
- **iPadOS/갤럭시/실제 Windows PC/한글 IME/Remotely Save/BRAT:** 아직 실기기 검증 필요. Windows 가상 화면 폭 시험은 iPadOS 또는 Android 운영체제·키보드 검증을 대체하지 않음.
- **최소 앱 버전:** manifest의 1.5.0 선언은 아직 검증되지 않았음. 안정판은 필수 검증과 버전 범위 확정 전 게시 금지.

- [독립 테스트 보관함 ZIP 및 자동 검증](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53341985256): 가상 데이터와 후보 자산만 포함한 별도 보관함 생성 성공, 회귀 및 해시 검사 통과. 실제 설치·동작 판정은 미검증. GitHub Actions 다운로드에는 로그인이 필요하며 보존 기간이 있다.
- 구형 공식 Windows 설치본 1.5.12 및 1.16.2를 별도 가상 러너에서 다시 시험하도록 추가. 실제 버전 관측에 실패하거나 자동 업데이트에 의해 달라진 경우 구형 버전 합격으로 기록하지 않음. 정확한 1.5.0 지원은 별도 검증 필요.

- **Windows 앱 버전별 오프라인 재검증:** [실제 CI 증거](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53342930824), commit b69aeea560b07840cf1532736c5b8b252abccfa8. 공식 서명 1.5.12/1.16.2 각각 실제 API 버전을 시작 및 재시작 때 확인. 가상 러너에서 해당 프로그램에만 아웃바운드 차단 적용 후 본문·편집·저장·넓은/좁은 화면·프로세스 재시작 후 동일 ID/내용·보호 파일 해시 통과. 강제 종료 후 제한 모드 재활성화 필요, 실제 물리 PC·한글 IME·1.5.0 정확한 최소 버전 미검증.
- **Android 환경:** 공식 APK 서명/설치와 API 35 AVD 부팅 성공 ([증거](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53342723616)); 접근성 UI dump가 첫 실행 중 실패해 플러그인 실제 렌더는 미검증, 재시험 중.
- **출시 전 승격 리허설:** CI의 `development/rehearse-promotion.js`는 임시 폴더에서 정확한 1.0.4 기준 19개 파일을 복원·이전 테스트를 재실행하고, 2.0 후보 자산을 루트로 빌드하여 해시·동일 ID·기존 versions.json 값 보존을 검사한다. 실제 main/태그/Releases 미변경, 최종 안정 메타데이터 및 안전 게이트 검증과 별개.

- **Windows 실제 데이터 안전 시험:** [1.5.12/1.16.2 결과](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53343941872), commit 4362c419 계열. 백업과 승인된 합성 1.x 초기화, 미승인 초기화 거절, 보관/복구, Markdown 내보내기, 재보관 충돌 수정 및 중복 복구 차단, 보호 파일 해시와 재시작 후 ID 검증 통과. [최근 열람 추가 후 가상 Windows 회귀](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53345076260) 양쪽 버전 통과.
- **실제 BRAT 2.2.0 기존 채널 읽기 전용 시험:** [실제 결과](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53345191163), commit 6cd35047760d934b67658363f5ba6ffda077fa41. 공식 Windows Obsidian 1.16.2에서 공개 1.0.3 설치 → 1.0.4 갱신 → 1.0.3 복귀, main.js/styles.css 해시, manifest ID/버전 및 합성 data.json/보호 원본 유지 통과. 실제 2.0 Release 설치/갱신/복귀 및 모바일 BRAT 검증과 별개이며 업로드하지 않음.

- **Actual same-ID local overlay 1.0.4 → 2.0.0:** [real runner evidence](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53345786180), commit c1df68d7205f4c6e5d92580ae26fc3140707e320. Actual BRAT 1.0.4 assets verified; manual replacement of the three candidate assets only preserved synthetic legacy plugin data and BRAT settings exactly. Restarted official Windows Obsidian 1.16.2 offline, candidate opened, existing legacy setting key survived explicit new preference save, original scripture/protected and approved/unapproved legacy research fixture hashes unchanged. Does not verify 2.0 GitHub Release or real mobile/Dropbox.
- **Portable wiki snapshot and latest automated validation:** [development checks](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53345509006) verified current wiki ID/base source, personal metadata and summary, repeat export collision safety and exclusion of unrelated protected source. [Windows regression](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53345509107) passed both pinned versions. Actual external Markdown reader and physical-device test remain separate.

- **대규모 실제 Windows 가상 앱 검증:** [결과](https://github.com/tjdrudrhdqn01-code/bible-study-personal/actions/runs/53346621757), job 165211285286, commit 4100733da5ab6fb5107fd142cabb27a04521a1d0. 공식 서명 1.16.2 설치본, 오프라인 가상 보관함 1,189장·31,100 가상 절·10,000 연구 블록·5,000 개인 위키(기본 포함 총 5,292)·30,000 명시 관계(전체 77,653 간선). 데이터 인덱스 오류 0건, 보호 파일 해시 불변. 검색 p95: 별칭 27.6ms, 본문 22.9ms, 복합 59.3ms, 관계 이웃 0.3ms; 미리 읽은 장 이동 p95 36.6ms(20회). 앱 연결 후 커뮤니티 플러그인 활성화/홈 열기 13,162ms, 본문 인덱싱 1,403.4ms, 측정 시 JS heap 약 287.7MiB. 이 결과는 실제 앱 가상 러너이며 물리 기기·모바일 메모리/IME 및 OS 초기 실행 시간 측정이 아니다. 후속 시험은 별도 런타임 버전 프로브와 프로세스 재시작 시 재측정도 포함.
- **최소 버전 검토:** [공식 1.5.0 변경 기록](https://obsidian.md/changelog/2023-11-20-desktop-v1.5.0/)은 Catalyst 초기 접근 버전으로 분류한다. 정확한 1.5.0 공개 설치 자산은 확보하지 못했다. 현재 실제 Windows 검증 최저 버전은 1.5.12, 후보 manifest는 아직 1.5.0 선언을 유지하지만 안정판은 검증된 최소 버전을 확정해야 한다. 모바일 버전 지원 범위는 별도 실기기 검증 필요.
