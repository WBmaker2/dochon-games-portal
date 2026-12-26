# 업데이트 내역

## 2026-12-26 (v1.64.1)
- 명예의 전당 관리를 이메일/비밀번호 대신 `/admins`에 등록된 학교 계정으로 하도록 바꿨어요.

## 2026-12-26 (v1.64.0)
- 학교 Google 계정(`@dc.es.kr`)으로 로그인해야 포털에 들어갈 수 있게 했어요. 같은 기기에서 다시 접속하면 기억된 계정을 확인하고 바로 시작해요.
- 명예의 전당과 함께하는 게임 데이터를 규칙에서도 학교 계정에만 열고, 익명 로그인은 제거했어요.
- Google 로그인 설정이 빠져 있으면 사이트와 규칙 배포가 멈춰요. 설정 방법은 `docs/SCHOOL_LOGIN_SETUP.md`에 있어요.

## 2026-12-25
- 5종 멀티플레이 게임의 연결 정보를 방장과 해당 참가자만 읽도록 바꾸고, 방 목록·입장 확인은 연결 정보가 없는 `p2p_room_index`만 사용하도록 정리했어요.
- 익명 로그인(`getAnonymousAuth`)으로 방장·참가자를 구분하고, 점수 등록에도 적용했어요. 설정 방법은 `docs/ANONYMOUS_AUTH_SETUP.md`에 있어요.
- 데이터베이스 규칙 시험(`npm run test:rules`)을 CI에 추가하고, 익명 로그인이 준비되지 않으면 규칙 배포가 멈추도록 했어요.

## 2026-12-20 (v1.62.0)
- 잠재 런타임 오류 4종을 수정했어요: `magicLogic.js` 중복 메서드 제거, 5종 멀티플레이 `*Network.js` 비동기 Promise executor 정비, `MicroKartGame.jsx`·`SchoolTagGame.jsx` `useScoreSubmit` 상태 동기화, `brickBreakerPhysics.js`·`fruitMergePhysics.js` `case` 블록 스코프 보강.
- 공룡 달리기(`public/assets/dino/`) 스프라이트 7종을 WebP로 전환하고 `DinoGame.jsx` 경로를 갱신해 용량을 절감했으며, `vite.config.js`에 `changelog/*.json` Workbox 캐싱(`StaleWhileRevalidate`)을 추가했어요.
- `src/` 전반의 ESLint 경고를 928건에서 100건 미만으로 줄이고 CI 상한(`.github/workflows/ci.yml`)을 `--max-warnings=100`으로 상향했어요.
- `src/index.css`를 `tokens.css`·`portal.css`·`modals.css`로, `firebaseSignaling.js`의 방 목록 인덱스 로직을 `signalingRoomIndex.js`로 모듈화했어요.
- 멀티플레이 안정성 고도화를 위해 전용 TURN 서버 구성 가이드(`.env.example`, `docs/TURN_SERVER_GUIDE.md`)와 진단 유틸(`getTurnDiagnostics`), 지수 백오프 재연결 스케줄러(`createReconnectScheduler`), 결정적 호스트 선출·승계(`electNextHost`, `claimHostRole`)를 도입하고 단위·스모크 테스트를 확충했어요.
- 구현 계획 문서: `docs/plans/2026-12-20-bugfix-lint-modularize-multiplayer-resilience.md`

## 2026-12-19 (v1.61.0)
- `p2p_room_index` 방 목록에 실시간 게스트/관전자 인원 수 동기화(`updateRoomCounts`)를 추가해 5종 멀티플레이 방 브라우저가 정확한 인원 수를 표시해요.
- 명예의 전당에 30초 메모리 TTL 캐시, 변경 시 자동 무효화, 수동 새로고침 버튼을 도입하고, 기존 8초 주기 폴링을 30초 스마트 갱신으로 완화해 트래픽을 줄였어요.
- 교사 관리자 로그인 모달(`LeaderboardAdminAuthModal.jsx`)과 히어로 챔피언 배너(`PortalHeroBanner.jsx`)를 별도 컴포넌트로 분리했어요.
- `changelogData.js`를 최신 10건 번들 + `public/changelog/archive.json`(132건 지연 로딩)으로 분리해 초기 청크 크기를 크게 줄였어요.
- `database.rules.json`에서 루트 `.read: true`를 제거하고 노드별 읽기 권한 및 게임별 점수 상한 검증을 세분화했어요.
- 5종 멀티플레이 게임(눈싸움, 영혼 대결, 마이크로 카트, 해적선 코인 쟁탈전, 야간 학교 숨바꼭질)에 공용 AI 혼합 채우기 바(`MultiplayerQuickFillBar.jsx`)와 중복 클릭 방지 재경기 버튼(`MultiplayerRematchButton.jsx`)을 도입했어요.
- 구현 계획 문서: `docs/plans/2026-12-19-architecture-perf-multiplayer-upgrade.md`

## 2026-12-03 (P3)
- 오프라인 상태에서 기록한 점수를 대기열에 저장해 온라인 복귀 시 자동 업로드하는 재동기화 큐를 추가했어요.
- 35종 게임 무결성 스모크 테스트(`gameSmoke.test.js`)와 Playwright E2E 스모크 스크립트(`scripts/e2e-smoke.mjs`), CI ESLint 경고 상한(`--max-warnings=930`)을 추가했어요.
- Firebase Auth REST 기반 인증 모듈(`firebaseAuth.js`)과 `database.rules.json` 인덱스(`score`, `timestamp`, `status`, `heartbeat`) 및 경량 방 목록 인덱스(`p2p_room_index`)를 구축했어요.
- TURN 서버 설정을 환경변수로 분리하고, 구형 `public/leaderboard.html`을 `?view=leaderboard` 딥링크로 통합 정리했어요.

## 2026-12-03
- P0·P1·P2 순차 개선 계획 문서를 작성하고 구현을 완료했어요. (`docs/plans/2026-12-03-p0-p1-p2-implementation-plan.md`)
- 눈싸움 서바이벌·마이크로 카트 진입 오류를 수정하고, 눈싸움 관전 모드를 실제로 동작하게 개선했어요.
- 5종 멀티플레이 게임(고스트 대결, 눈싸움, 학교 탈출 술래잡기, 마이크로 카트, 해적선 코인 쟁탈전)의 네트워크 기반을 공용화하고 열린 방 목록·초대 링크를 적용했어요.
- 실시간 연결 경로(`/p2p_signaling`) 정합성을 맞추고, SSE 연결 시 중복 폴링을 자동 중지하는 적응형 구독과 유령 방 자동 정리를 도입했어요.
- 명예의 전당에 역대/이번 달/이번 주 시즌 필터와 내 기록 하이라이트를 추가했고, 이름 입력 시 개인정보(전화번호·이메일)·부적절한 표현 보호 검증을 추가했어요.
- '내 기록' 이름 변경 오류를 고치고, 게임별 단위(`m`/`점`)·업적 배지·점수 등록 시 이름 자동 연동을 지원했어요.
- PWA 앱 셸 프리캐시 경량화(176개→14개), `192×192`·`512×512` 아이콘 추가, 공룡 달리기 스프라이트 용량 절감(3.5MB→약 605KB), 음소거 설정 저장을 적용했어요.
- 핵심 유틸 5종에 대한 Vitest 단위 테스트와 공용 모듈 ESLint 정리를 완료했어요.

## 2026-11-08
- 구현 계획 문서를 새로 만들었어요. (`docs/plans/2026-11-08-cleanup-pwa-profile-multi.md`)
- 쌓였던 파일들을 정리했어요. 쓰지 않는 랭킹 창 파일과 이전 방식 파일을 지우고, 중복 이미지를 하나로 합쳐서 전체 용량을 65MB에서 약 7MB로 줄였습니다.
- 방만들기 기록 지키기를 조금 단단히 했어요. 방 정보가 이상하면 저장되지 않고, 방 번호도 한 번 더 확인합니다.
- 게임이 멈추면 다시 시도할 때 깔끔하게 다시 시작하도록 했어요.
- 앱으로 설치할 수 있게 했어요. 인터넷이 느려도 앱처럼 빠르게 열리고, 업데이트도 자동으로 받아옵니다. 공유 버튼으로 설치하는 방법도 안내해요.
- '내 기록' 버튼을 만들었어요. 내 이름으로 등록한 점수 최고 기록, 최근 기록, 1등 횟수를 한눈에 볼 수 있어요. 회원가입이 필요 없어요.
- 눈싸움 서바이벌 대결이 더 편해졌어요. 열린 방 목록을 보고 바로 들어가고, 초대 링크를 복사해 친구에게 보낼 수 있으며, 관전 모드로 보기만 할 수도 있어요. 혼자 하고 싶으면 AI와 바로 대결할 수 있어요.

## 2026-11-07
- 단기~중기 개선 계획 문서를 만들었어요. (`docs/plans/2026-11-07-short-midterm-improvement-plan.md`)
- 명예의 전당 별도 랭킹 창(`leaderboard.html`)을 하나로 합치고, 점수가 안전하게 표시되도록 바꿨어요.
- 점수 기록의 보호 규칙을 추가했어요 — 점수가 줄어들거나 기록이 삭제되지 않고, 정상적인 점수 등록만 받아들여요.
- 프로젝트 안내문(README)과 업데이트 내역 파일을 만들었어요.
- 단기~중기 개선을 구현했어요: 점수 등록 공용화(테트리스·벽돌 깨기), 전역 음소거 동기화, 게임 딥링크(?game=), 레지스트리 자동 검증, 린트·테스트·CI, 키보드/Esc 접근성, 이미지 경량화로 용량을 약 60MB에서 7MB로 줄였어요.
- 점수 기록 보호 규칙을 실제로 배포했어요. 점수가 줄어들거나 기록이 삭제되지 않음을 확인했어요.
- 전체 35개 게임에 공용 점수 등록 폼을 적용하고, 상단 음소거 버튼이 모든 게임 효과음에 동시에 적용되도록 했어요.
- 5개 친구 대결 게임의 연결 안정성을 개선했어요. 방장이 나가면 자동으로 알려줘서 무한히 기다리는 일이 없어졌고, 방 번호 복사·대기 명단·다시 시작 흐름이 매끄러워졌어요.
