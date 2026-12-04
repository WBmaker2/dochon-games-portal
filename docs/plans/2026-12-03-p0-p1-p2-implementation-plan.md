# 도촌 게임 포털 P0 · P1 · P2 순차 구현 계획

- **작성일**: 2026-12-03
- **대상**: `dochon-games-portal` (`main`, 35종 플레이 가능 게임 · 5종 실시간 멀티플레이 · 6종 준비 중)
- **원칙**: `GEMINI.md` 규칙 준수 (`placeholder="예: 홍길동"`, `score <= 100` 등록 폼 비노출, 점수 등록 후 해당 게임 탭 자동 선택, 업데이트 내역 자동 누적·민감 정보 배제·교육 친화적 용어 사용)

---

## P0. 즉시 수정이 필요한 버그 및 정합성 해결

### P0-1. 멀티플레이 게임 마운트 크래시 수정
- **대상**: `src/components/games/snowball/SnowballGame.jsx`, `src/components/games/microkart/MicroKartGame.jsx`
- **원인**: `gameResult` 초기값이 `null`인 상태에서 `useScoreSubmit({ ..., score: gameResult.totalScore })`를 직접 참조해 게임 진입 즉시 `TypeError` 발생.
- **조치**: `gameResult?.totalScore || 0`으로 안전한 옵셔널 체이닝 적용.

### P0-2. 시그널링 DB 경로와 보안 규칙 정합성 확보
- **대상**: `src/utils/firebaseSignaling.js`, `database.rules.json`
- **원인**: `database.rules.json`은 루트 `/p2p_signaling` 경로를 검증하도록 구성되어 있으나, `firebaseSignaling.js`는 `/leaderboards/p2p_signaling`으로 요청하고 있음. 또한 `/leaderboards/$game/$entry` 규칙은 `name`, `score > 100`만 허용하므로 시그널링/릴레이 요청이 차단될 위험이 있음.
- **조치**:
  - `firebaseSignaling.js`의 `DB_BASE_URL`을 `https://dochon-games-portal-bbdbc-default-rtdb.asia-southeast1.firebasedatabase.app/p2p_signaling`으로 수정.
  - `database.rules.json`의 `p2p_signaling/$gameId/$roomCode`에 `guests`, `relays` 경로 호환성과 `host`, `status`, `heartbeat` 검증을 점검·보완.

### P0-3. `snowball` 관전 모드 실제 동작 완성
- **대상**: `src/components/games/snowball/SnowballGame.jsx`, `snowballNetwork.js`, `snowballLogic.js`
- **조치**:
  - `joinRoom(code, name, skinId, { isSpectator })`로 관전자 여부 전달 (`spectator: true`).
  - 방장 로비 인원 카운트 및 `SnowballLogic.initPlayers()`에서 관전자 제외(실제 플레이어만 빙판에 스폰), `getLocalPlayer()`가 관전자일 때 `null` 반환하도록 수정.
  - 게스트/관전자 `applyNetworkSnapshot()`에서도 상단 HUD(`aliveCount`, `totalPlayers`, `matchTime`)가 갱신되도록 보완.
  - 관전 중 상단 `👁️ 관전 모드` 배지 표시, 관전자는 경기 종료 후 점수 등록 대상에서 제외.

### P0-4. '내 기록' (`ProfileModal`) 및 `useScoreSubmit` / `App.jsx` 결함 수정
- **대상**: `src/components/ProfileModal.jsx`, `src/utils/profile.js`, `src/hooks/useScoreSubmit.js`, `src/App.jsx`
- **조치**:
  - `ProfileModal.jsx`: 이름 저장 후 `변경` 버튼이 `type="submit"`이어서 편집 모드로 전환되지 않던 버그 수정 (`type="button"`으로 편집 진입), `placeholder="예: 홍길동"` 규칙 준수, 모달 오픈 시 저장된 이름이 있으면 클라우드 자동 갱신.
  - `App.jsx`: `Escape` 키 핸들러에 `isProfileOpen` 추가, 미사용 `getLatestVersion` import 제거, `?game=<id>&room=<code>` 링크 진입 시 해당 멀티 게임에서도 방 코드 자동 채움 가능하도록 보존.
  - `profile.js`: `best` 상위 5개 절단으로 총 참여 게임 수가 5종으로 제한되던 문제 해결(`totalGames` 별도 집계), `gamesData.js`의 `scoreUnit`(`m`/`점`) 반영, `rank` 우선 정렬.
  - `useScoreSubmit.js`: `initialName`이 비어 있을 때 저장된 프로필 이름(`getProfileName()`) 자동 프리필 및 첫 점수 등록 시 프로필 이름 미설정 상태면 자동 저장.

### P0-5. PWA Precache 경량화, 아이콘 규격 보정, 폰트·체인지로그 정비
- **대상**: `vite.config.js`, `public/manifest.json`, `public/icon-192.png`, `public/icon-512.png`, `index.html`, `src/data/changelogData.js`
- **조치**:
  - `vite.config.js`: `globPatterns`를 앱 셸(`index.html`, `manifest.json`, `logo.png`, `icon-*.png`, `assets/index-*.{js,css}`, `assets/vendor-*.js`, `assets/icons-*.js`) 중심으로 경량화하고, 게임 청크(`StaleWhileRevalidate`)와 썸네일/에셋(`CacheFirst`)을 `runtimeCaching`으로 전환해 첫 방문 대량 다운로드 방지.
  - `public/icon-192.png`(192×192), `public/icon-512.png`(512×512) 생성 및 `manifest.json` 아이콘 규격 일치.
  - `index.html`: Google Fonts URL에서 미지원 `Pretendard`를 분리해 `Outfit`만 Google Fonts에서 로드하고, `Pretendard`는 공식 CDN으로 별도 로드.
  - `src/data/changelogData.js`: `GEMINI.md` 문구 규칙에 맞게 기존 표현 순화.

---

## P1. 보안 · 성능 · 트래픽 · 에셋 최적화

### P1-1. 리더보드 입력 정제 및 기본 보호 (`leaderboardApi.js`, `LeaderboardModal.jsx`)
- **조치**:
  - `sanitizePlayerName` 및 초등학생 환경용 기본 부적절 표현/개인정보(전화번호·이메일 패턴) 검증 헬퍼 도입(테스트 가능 구조).
  - `LeaderboardModal.jsx`: `role="dialog" aria-modal="true"` 및 오버레이 클릭 닫기 추가, 내 프로필 이름(`getProfileName()`)과 일치하는 랭킹 행에 `내 기록` 하이라이트 배지 표시.

### P1-2. 시그널링·릴레이 트래픽 절감 및 유령 방 방지 (`firebaseSignaling.js`)
- **조치**:
  - **Adaptive SSE + Fallback Polling**: `EventSource` 연결 성공(`onopen`) 시 중복 `setInterval` 폴링을 중단하고, `onerror` 발생 시에만 폴백 폴링을 자동 재가동해 RTDB 다운로드 트래픽을 대폭 절감.
  - **유령 방 방지**: `pagehide` 시 방장이면 `keepalive: true`로 방 노드 정리 요청, `createRoom` 시 2분 이상 비활성 만료 방을 기회적으로 정리.

### P1-3. 잔여 에셋 경량화 및 음소거 상태 영속화
- **대상**: `public/assets/dino/*.png`, `public/thumbnails/*.svg`, `src/utils/audio.js`
- **조치**:
  - `public/assets/dino/*.png` 7종(총 3.5MB)을 투명 알파 채널을 유지한 채 `256px` 상한으로 리사이즈(`sips -Z 256`)해 약 85% 용량 절감.
  - `gamesData.js`에서 더 이상 참조하지 않는 미사용 `public/thumbnails/*.svg` 7종 제거.
  - `audio.js`: `soundFx.muted` 상태를 `localStorage('dochon_sound_muted')`에 저장/복원해 재접속 시에도 음소거 설정 유지.

---

## P2. 아키텍처 공용화 · 시즌/업적 기능 · 코드 품질 · 단위 테스트

### P2-1. 멀티플레이 공통 유틸 추출 & 4종 멀티 게임 확장 (`hybridNetworkBase.js`, `MultiplayerRoomBrowser.jsx`)
- **대상**: `src/utils/hybridNetworkBase.js`, `src/components/MultiplayerRoomBrowser.jsx`, 및 5개 `*Network.js` / `*Game.jsx` (`snowball`, `ghoulduel`, `microkart`, `piratecoin`, `schooltag`)
- **조치**:
  - 5개 `*Network.js`에 중복된 `ICE_SERVERS`, `RTC_CONFIG`, 방 코드 정제/생성, 호스트 감시 워치독, 열린 방 조회(`listRooms`)를 `src/utils/hybridNetworkBase.js`로 통합(기존 각 매니저의 public API 100% 유지).
  - 공용 `MultiplayerRoomBrowser` 컴포넌트(열린 방 목록 조회·선택 입장 + `?game=<id>&room=<code>` 초대 링크 복사)를 구축하고, `snowball` 외 나머지 4종 멀티 게임(`ghoulduel`, `microkart`, `piratecoin`, `schooltag`)에 초대 링크 자동 입장(`?room=`) 및 열린 방 목록 브라우징을 적용.

### P2-2. 시즌제 랭킹 필터 & 무로그인 업적 배지
- **대상**: `src/components/LeaderboardModal.jsx`, `src/utils/leaderboardApi.js`, `src/utils/profile.js`, `src/components/ProfileModal.jsx`
- **조치**:
  - `LeaderboardModal.jsx`: 기존 `date`/`timestamp` 데이터를 활용한 **전체(명예의 전당) / 이번 달 / 이번 주** 기간 필터 탭 추가.
  - `profile.js` & `ProfileModal.jsx`: 무로그인 기반 **도촌 아케이드 업적 배지**(첫 랭킹 등재, 3종 정복, 5종 정복, 명예의 1위 등) 자동 계산 및 표시.

### P2-3. 린트 경고 정리 · 핵심 모듈 Vitest 단위 테스트 · 업데이트 내역 기록
- **조치**:
  - 공용 모듈(`App.jsx`, `LeaderboardModal.jsx`, `ProfileModal.jsx`, `firebaseSignaling.js`, `leaderboardApi.js`, `profile.js`, `haptics.js`, `audio.js`, `useScoreSubmit.js`)의 ESLint 경고 정리.
  - Vitest 단위 테스트 추가:
    - `src/utils/leaderboardApi.test.js`
    - `src/utils/profile.test.js`
    - `src/utils/firebaseSignaling.test.js`
    - `src/utils/rankingAlgorithm.test.js`
  - `src/data/changelogData.js` 및 `docs/UPDATELOG.md`에 금일(`2026-12-03`) 개선 내역 기록.
  - 최종 검증: `npm run lint`, `npm test`, `npm run build` 모두 통과 확인.
