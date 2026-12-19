# 도촌 게임 포털 개선·발전 통합 구현 계획

- **작성일**: 2026-12-19
- **대상**: `dochon-games-portal` (35종 게임 · 5종 실시간 멀티플레이 · PWA · Firebase RTDB)
- **원칙**: `GEMINI.md` 규칙 준수 (`placeholder="예: 홍길동"`, `score <= 100` 등록 폼 비노출, 등록 후 해당 게임 탭 자동 선택, 업데이트 내역 자동 누적 및 보안/민감 정보 배제·교육 친화적 표현 사용)

---

## 1. 구조 개선 및 버그 수정 (Track A)

### A-1. 방 목록 인원 수 실시간 동기화 (`p2p_room_index`)
- **대상**: `src/utils/firebaseSignaling.js`, 5종 `*Network.js` (`snowball`, `ghoulduel`, `microkart`, `piratecoin`, `schooltag`)
- **조치**:
  - `FirebaseSignaling`에 `updateRoomCounts(roomCode, { guestCount, spectatorCount })` 메서드를 추가.
  - 5종 멀티플레이 `*Network.js`의 `broadcastLobbyUpdate()`에서 방장일 때 현재 게스트 수(방장 제외, 봇 제외)와 관전자 수를 `p2p_room_index`에 실시간 반영.

### A-2. Firebase 트래픽·폴링 최적화 및 모달 분리
- **대상**: `src/utils/leaderboardApi.js`, `src/components/LeaderboardModal.jsx`, `src/components/LeaderboardAdminAuthModal.jsx`(신규), `src/App.jsx`
- **조치**:
  - `leaderboardApi.js`에 메모리 TTL 캐시(기본 30초)와 `invalidateLeaderboardCache(gameKey)` 및 `getAllLeaderboardsFromDB({ forceRefresh })` 옵션을 추가해 불필요한 전체 DB 재조회 차단.
  - `getLeaderboardFromDB`가 캐시를 우선 활용하고, 수동 새로고침 시 즉시 갱신되도록 개선.
  - `LeaderboardModal.jsx`의 8초 무조건 폴링을 30초 스마트 갱신 + 수동 새로고침 버튼으로 완화하고, `showAuthPrompt` 인증 모달을 `LeaderboardAdminAuthModal.jsx`로 분리해 가독성·유지보수성 개선.

### A-3. 보안 규칙 세분화 및 TURN 설정 정리
- **대상**: `database.rules.json`, `src/utils/hybridNetworkBase.js`
- **조치**:
  - `database.rules.json`에서 루트 `.read: true`를 제거하고 `leaderboards`, `p2p_signaling`, `p2p_room_index` 노드별로 `.read: true`를 명시적으로 분리(`admins`는 `auth != null` 유지).
  - 게임별 점수 상한 검증 헬퍼를 규칙에 반영해 비정상적 초대형 점수 등록 차단(`dino`/`gnome` 500,000 이하, `cricket` 50,000 이하 등 기본 안전 상한).
  - `hybridNetworkBase.js`에서 `VITE_TURN_*` 환경변수 우선 정책을 유지하고, 공용 폴백 구성 분리 및 `hasCustomTurnConfig()` 헬퍼를 추가.

### A-4. `changelogData.js` 아카이브 분할 및 경량화
- **대상**: `src/data/changelogData.js`, `public/changelog/archive.json`(신규), `src/components/ChangelogModal.jsx`
- **조치**:
  - 최신 업데이트 내역(최근 10개 릴리즈)만 `src/data/changelogData.js`에 유지하고, 이전 내역은 `public/changelog/archive.json`으로 분리.
  - `ChangelogModal.jsx`에 **"이전 업데이트 더 보기"** 버튼을 추가해 클릭 시 `archive.json`을 lazy fetch하여 초기 번들 청크 용량 대폭 절감(`167KB` → 약 `15~25KB`).

### A-5. `App.jsx` 컴포넌트 분리 및 CI 경고 상한 하향
- **대상**: `src/components/PortalHeroBanner.jsx`(신규), `src/App.jsx`, `.github/workflows/ci.yml`
- **조치**:
  - `App.jsx`의 히어로 챔피언 배너 섹션을 `PortalHeroBanner.jsx`로 분리.
  - 현재 ESLint 경고 수를 측정해 CI `--max-warnings` 기준을 보수적으로 하향 조정(ratchet).

---

## 2. 단기~중기 기술 개선 (Track B)

- **단위 테스트 보강**:
  - `src/utils/firebaseSignaling.test.js`: `updateRoomCounts` 호출 및 인원 수 동기화 검증.
  - `src/utils/leaderboardApi.test.js`: TTL 캐시 재사용/무효화, `filterLeaderboardByPeriod` 경계값, 오프라인 대기열 중복 병합/재시도 시나리오 검증.
  - `src/data/gameSmoke.test.js`: `public/changelog/archive.json` 정합성 및 `database.rules.json` 루트 `.read` 제거 여부 검증.
- **접근성 보강**:
  - `src/components/ChangelogModal.jsx`, `LeaderboardModal.jsx`의 `role="dialog"` 및 `aria-modal="true"` 속성 통일.
  - `src/index.css`에 `prefers-reduced-motion: reduce` 대응 확인/보강.

---

## 3. 멀티플레이 매칭·리플레이 공용 컴포넌트 (Track C)

### C-1. 공용 컴포넌트 2종 신설
- `src/components/MultiplayerQuickFillBar.jsx`
  - 현재 인원 / 최대 인원, 부족 인원 표시, **"⚡ AI 혼합 채우기"** 토글/액션, 방장 전용 **"바로 시작"** 버튼 제공.
- `src/components/MultiplayerRematchButton.jsx`
  - 결과 화면용 공용 **"🔄 재경기 (Rematch)"** 버튼(중복 클릭 방지 짧은 쿨다운 + 상태 안내 문구 포함).

### C-2. 5종 멀티플레이 게임 전면 적용
- `snowball` (`SnowballGame.jsx`)
- `ghoulduel` (`GhoulDuelGame.jsx`)
- `microkart` (`MicroKartGame.jsx`)
- `piratecoin` (`PirateCoinGame.jsx`)
- `schooltag` (`SchoolTagGame.jsx`)

각 게임의 대기실 로비에 `MultiplayerQuickFillBar`를, 결과 화면에 `MultiplayerRematchButton`을 기존 게임 로직과 호환되도록 연결.

---

## 4. 검증 및 기록

1. `npm run lint` (ESLint 경고 수 확인)
2. `npm test` (Vitest 전체 통과)
3. `npm run build` (청크 용량 확인, 특히 `ChangelogModal` 경량화 확인)
4. `src/data/changelogData.js` 및 `docs/UPDATELOG.md`에 `2026-12-19` 업데이트 내역 기록 (보안 민감 정보 및 금지 표현 배제)
