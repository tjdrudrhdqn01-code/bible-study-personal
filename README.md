# Bible Study
한국어 성경 연구용 Obsidian 플러그인. 무료 기본 기능, 오프라인, iPadOS / Android / Windows 대상.

## 설치 및 업데이트
1. Obsidian 설정 → 커뮤니티 플러그인에서 BRAT (Beta Reviewers Auto-update Tool)를 설치하고 활성화합니다.
2. BRAT 설정 → Add Beta plugin → 이 GitHub 저장소의 주소 또는 owner/repo를 입력합니다.
3. 버전 선택이 나오면 Latest를 선택하고 설치합니다. Bible Study를 활성화합니다.
4. 명령 팔레트에서 **Bible Study: 성경 연구 열기** 또는 **말씀 필기**를 실행합니다.
5. BRAT 설정에서 플러그인 자동 업데이트 옵션을 활성화합니다. 업데이트 확인은 앱 실행 및 BRAT의 업데이트 정책에 따르며 즉시 푸시되지는 않습니다. 필요하면 수동으로 업데이트 확인 후 Obsidian을 다시 엽니다.
6. 기존 수동 설치본은 ID가 동일합니다. 기존 보관함과 설정을 먼저 백업하고, 한 기기에서 적용한 뒤 다른 기기에서 확인합니다.

GitHub Releases의 각 버전에는 `main.js`, `manifest.json`, `styles.css`가 있습니다. 수동 설치 시 기존 `.obsidian/plugins/bible-study-personal/`에 이 세 파일만 교체하고 개인 설정 파일은 보존합니다.

## 자료 구조
기존 성경 파일은 `KoreanRevisedVersion/구약 또는 신약/권번호+권명/약어+장.md` 형태를 읽습니다. 기존 `노트/`에서 연구 자료를 찾습니다. 성경 본문이나 개인 노트를 포함하지 않습니다.
새 연구는 `Bible Study 연구/` 아래 Markdown으로 저장합니다. 기존 연구 메타데이터 `bs_version: 1` 및 플러그인 ID `bible-study-personal`을 유지합니다. 기존 본문 파일은 수정하지 않습니다. 형식이 불명확한 추가 문단은 기존 메모 영역으로 표시할 수 있으므로 원본을 확인하세요.
Remotely Save 등 동기화 설정은 변경하지 않습니다. 여러 기기가 동시에 동일 플러그인 파일을 갱신하거나 초안을 편집할 때 충돌하지 않도록 기기별로 업데이트한 후 동기화 상태를 확인하세요.

## 개발
Node.js 22 이상. 외부 npm 패키지 없이 빌드합니다.

```sh
node build.js
npm test
node scripts/verify-release.js
```

테스트는 가상 성경 제목과 문장, 가상 노트로만 실행합니다. DOM/Obsidian 모의 API 검사는 실제 iPadOS/Android/Windows 설치 동작을 보장하지 않습니다.

## 릴리스
`manifest.json`과 `package.json`의 버전을 함께 올리고, `versions.json`에 최소 앱 버전을 추가하고, CHANGELOG를 수정한 뒤 `node build.js`를 실행합니다. 검토한 파일만 커밋하세요. main 브랜치 push로 자동 검사 및 동일 버전 태그의 GitHub Release가 생성됩니다. 이미 있는 버전은 기존 파일과 동일한지 확인하며 덮어쓰지 않습니다. Actions에서 수동 실행도 가능합니다.

개인 보관함, 성경 본문, 원본 ZIP, 로그, 플러그인 데이터 파일, 동기화 설정, 인증 정보는 저장소에 넣지 않습니다. 신규 파일은 공개 여부 검토 후 검사 스크립트의 허용 목록을 갱신하세요.
