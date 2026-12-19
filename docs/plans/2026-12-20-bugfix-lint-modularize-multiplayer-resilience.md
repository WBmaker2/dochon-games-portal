# 도촌초 게임 포털 종합 개선 구현 계획 (v1.62.0)

- **작성일**: 2026-12-20
- **대상 프로젝트**: `dochon-games-portal`
- **기준 버전**: `v1.61.0` (`a92585c`)

## 1. 구현 범위 요약

1. **현재 구조에서 발견된 구체적 개선 포인트 (전 항목)**
   - 잠재 런타임 버그 수정: `magicLogic.js` 중복 메서드(`updateFloatingTexts`) 통합, 5종 멀티플레이 `*Network.js`의 `new Promise(async ...)` 제거, `MicroKartGame.jsx`·`SchoolTagGame.jsx`의 `useScoreSubmit` 상태 불일치 수정, `no-case-declarations` 2건 수정
   - 코드 품질·에셋·PWA 정비: ESLint 경고 대규모 감축(`928` → `100` 이하 목표), `public/assets/dino/` PNG 7종 WebP 변환 및 참조 갱신, `vite.config.js` Workbox `runtimeCaching`에 `changelog/*.json` 캐시 추가
2. **단기~중기 기술 개선 로드맵 (전 항목)**
   - 1단계(즉시): 잠재 버그 4종 해소
   - 2단계(단기): ESLint 경고 일괄 정리 및 CI `--max-warnings` 상한 대폭 하향, Dino WebP 변환, PWA 아카이브 캐싱
   - 3단계(중기): `src/index.css` 도메인별 분리(`src/styles/tokens.css`, `portal.css`, `modals.css`), `firebaseSignaling.js` 역할 분리(`src/utils/signalingRoomIndex.js` 추출), CI·테스트 보강(신규 유틸·호스트 위임·재연결·에셋/PWA 스모크 테스트)
3. **서비스·교육 플랫폼 발전 방향 (멀티플레이 안정성 고도화)**
   - 전용 TURN 서버 환경변수 가이드(`docs/TURN_SERVER_GUIDE.md`, `.env.example`) 및 `hybridNetworkBase.js` TURN 진단/구성 유틸 강화
   - 지수 백오프 자동 재연결 복구(`createReconnectScheduler`) 및 방장 이탈 시 호스트 위임(`electNextHost`, `claimHostRole`) 구현 및 단위 테스트 검증

---

## 2. 세부 작업 계획

### Track A. 잠재 런타임 버그 수정 (1단계)
- `src/components/games/magic/magicLogic.js`: 564행의 구 `updateFloatingTexts()` 제거, `timeScale`을 반영하는 `updateFloatingTexts(timeScale = 1)` 단일 메서드로 통합
- `src/components/games/{ghoulduel,microkart,piratecoin,schooltag,snowball}/*Network.js`: `return new Promise(async (resolve, reject) => { ... })`를 안전하게 `(async () => { ... })().catch(reject)` 패턴으로 전환하여 비동기 예외가 Promise 무한 대기로 이어지지 않도록 수정
- `src/components/games/microkart/MicroKartGame.jsx` & `src/components/games/schooltag/SchoolTagGame.jsx`: 중복 선언된 로컬 `isScoreSubmitted`/`isSubmittingScore`를 제거하고 `useScoreSubmit`의 `isSubmitted`/`isSubmitting`/`setIsSubmitted`로 일원화
- `src/components/games/brickbreaker/brickBreakerPhysics.js:629`, `src/components/games/fruitmerge/fruitMergePhysics.js:662`: `switch` `case` 블록에 중괄호 `{ ... }` 추가

### Track B. 코드 품질·에셋·PWA 최적화 (2단계)
- **ESLint 경고 대폭 감축**:
  - `no-unused-vars`(650건): 미사용 임포트·변수 제거 또는 미사용 콜백 인자 `_` 접두사 처리
  - `no-empty`(219건): 빈 `catch {}` 블록에 의도된 무시 주석(`/* ignore */`) 또는 안전 처리 반영
  - `react/no-unescaped-entities`(14건): JSX 내 따옴표 이스케이프
  - `react-hooks/exhaustive-deps` 점검 후 `.github/workflows/ci.yml` `--max-warnings` 상한을 실측 수치 이하로 대폭 하향
- **Dino 에셋 WebP 전환**:
  - `public/assets/dino/*.png` 7종을 WebP로 변환(투명도 유지)하고 원본 PNG 제거
  - `src/components/games/dino/DinoGame.jsx`의 이미지 경로를 `.webp`로 갱신
- **PWA 오프라인 캐시 보강**:
  - `vite.config.js` `workbox.runtimeCaching`에 `/dochon-games-portal/changelog/.*\.json$/` (`StaleWhileRevalidate`) 규칙 추가

### Track C. 구조 모듈화 & 테스트 확대 (3단계)
- **`src/index.css` 도메인별 분리**:
  - `src/styles/tokens.css`: `:root` 디자인 토큰, 다크모드 변수, 리셋 및 베이스 스타일
  - `src/styles/portal.css`: 포털 헤더, 히어로 배너, 필터, 게임 카드 그리드, 푸터
  - `src/styles/modals.css`: 모달 오버레이, 게임 모달, 리더보드, 업데이트 내역, 반응형·`prefers-reduced-motion` 규칙
  - `src/index.css`는 `@import` 엔트리포인트로 유지해 시각적 회귀 0 보장
- **`src/utils/firebaseSignaling.js` 역할 분리**:
  - 방 인덱스 직렬화·파싱·정렬 로직을 `src/utils/signalingRoomIndex.js`로 분리
  - `FirebaseSignaling`의 기존 공개 API는 100% 하위 호환 유지
- **테스트 & CI 보강**:
  - `src/utils/hybridNetworkBase.test.js`: TURN 진단, 지수 백오프 재연결 스케줄러, 차기 호스트 선출(`electNextHost`) 단위 테스트 추가
  - `src/utils/firebaseSignaling.test.js`: `claimHostRole` 호스트 위임 테스트 추가
  - `src/data/gameSmoke.test.js`: Dino WebP 에셋 무결성, `vite.config.js` `changelog` 캐시 규칙 스모크 테스트 추가

### Track D. 멀티플레이 안정성 고도화 (서비스 발전 방향)
- **전용 TURN 서버 운영 가이드 & 진단**:
  - `.env.example` 및 `docs/TURN_SERVER_GUIDE.md` 작성 (Cloudflare Calls / Metered TURN 설정 방법 및 보안 주의사항)
  - `src/utils/hybridNetworkBase.js`에 `getTurnDiagnostics(env)` 추가
- **자동 재연결 복구 & 호스트 위임(Host Migration)**:
  - `src/utils/hybridNetworkBase.js`: `createReconnectScheduler({ maxAttempts, baseDelayMs, maxDelayMs })` 및 `electNextHost(players, departedHostId)` 추가
  - `src/utils/firebaseSignaling.js`: `claimHostRole(roomCode, newHostInfo)` 구현 (방장 하트비트 만료 감지 시 최선순위 게스트가 `host` 노드와 `p2p_room_index`의 `hostName`을 승계하고 하트비트를 재개)

---

## 3. 검증 기준
- `npx eslint src --max-warnings=<신규 상한>`: 오류 0건, 경고 대폭 감소 (928 → 100 이하 목표)
- `npm test`: 전체 Vitest 단위·스모크 테스트 100% 통과
- `npm run build`: 프로덕션 번들 및 PWA 서비스 워커 정상 생성
- `docs/UPDATELOG.md` 및 `src/data/changelogData.js`: `v1.62.0` 변경 내역 반영
