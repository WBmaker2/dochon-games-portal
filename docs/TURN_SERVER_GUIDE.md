# 멀티플레이 전용 TURN 서버 연동 및 안정성 운영 가이드

도촌초 게임 포털의 5종 실시간 멀티플레이 게임(`snowball`, `ghoulduel`, `microkart`, `piratecoin`, `schooltag`)은 `src/utils/hybridNetworkBase.js`의 공통 WebRTC ICE 설정을 사용합니다.

## 1. 기본 동작과 전용 TURN 서버가 필요한 이유
- 기본 구성은 공개 STUN/TURN 서버와 Firebase Realtime Database 릴레이 폴백을 함께 사용합니다.
- 공개 TURN 서버는 동시 접속이 몰릴 때 대역폭 제한이나 지연이 발생할 수 있으므로, 학급 전체(20~30대 태블릿) 동시 수업 환경에서는 전용 TURN 서버를 환경변수로 연결하는 것을 권장합니다.

## 2. 환경변수 설정 방법
프로젝트 루트에 `.env.local` 파일을 생성하거나 GitHub Actions 배포 시크릿에 아래 3개 변수를 등록합니다.

```bash
VITE_TURN_URL=turns:global.relay.metered.ca:443?transport=tcp
VITE_TURN_USERNAME=<발급받은_사용자명>
VITE_TURN_CREDENTIAL=<발급받은_자격증명>
```

- **권장 프로토콜**: `turns:<호스트>:443?transport=tcp` (TLS 443 포트는 대부분의 기관 방화벽에서 안정적으로 통과합니다.)
- **설정 확인**: `hybridNetworkBase.js`의 `getTurnDiagnostics()`가 `configured: true`, `mode: 'custom-turn'`을 반환하면 전용 TURN 서버가 최우선 ICE 후보로 등록됩니다.

## 3. 자동 재연결 & 호스트 위임(Host Migration) 동작
- **자동 재연결 (`createReconnectScheduler`)**: 일시적 와이파이 끊김 시 지수 백오프(기본 1초 → 2초 → 4초 → 8초, 최대 15초)로 재연결을 시도하며, 최대 재시도 초과 시 안전하게 종료 콜백을 호출합니다.
- **호스트 위임 (`electNextHost` + `FirebaseSignaling.claimHostRole`)**:
  - `startHostWatchdog`가 방장의 하트비트 만료(35초 이상 미응답)를 감지하면, 남은 비관전자 게스트 중 가장 먼저 입장한 참가자를 차기 방장으로 선출합니다.
  - 선출된 클라이언트가 `claimHostRole(roomCode, { id, name })`을 호출하면 `/p2p_signaling/<game>/<room>/host`와 `/p2p_room_index/<game>/<room>`의 `hostName`이 갱신되고 하트비트가 자동으로 이어집니다.
  - 새 방장은 같은 방의 참가자여야 하며, 방에 남아 있던 이전 연결 정보는 함께 지워집니다.
