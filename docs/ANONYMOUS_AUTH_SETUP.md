# 익명 로그인 설정과 규칙 배포

친구와 함께하는 게임과 점수 등록은 Firebase **익명 로그인**을 사용합니다. 학생이 이름이나 비밀번호를 입력하는 일은 없고, 기기마다 임의의 식별값만 만들어집니다. 데이터베이스 규칙은 이 값으로 방장과 참가자를 구분합니다.

## 처음 한 번 할 일

1. Firebase 콘솔 → 프로젝트 `dochon-games-portal-bbdbc` → **Authentication → Sign-in method**에서 **익명**을 켭니다.
2. **프로젝트 설정 → 일반**에서 **웹 API 키**를 복사합니다.
3. GitHub 저장소 → **Settings → Secrets and variables → Actions → Variables**에 `VITE_FIREBASE_API_KEY`로 등록합니다.
4. **Actions → Deploy to GitHub Pages**를 실행해 앱을 먼저 배포합니다.
5. **Actions → Deploy Firebase RTDB Rules**를 실행합니다. 익명 로그인이 되지 않으면 규칙 배포는 스스로 멈춥니다.

앱을 규칙보다 먼저 배포해야 합니다. 새 앱은 이전 규칙에서도 동작하지만, 이전 앱은 새 규칙에서 방 만들기와 점수 등록이 되지 않습니다.

## 누가 무엇을 볼 수 있나

| 데이터 | 읽기 | 쓰기 |
|---|---|---|
| 방 전체 (`p2p_signaling/<게임>/<방>`) | 방장 | 방장. 방장이 2분 이상 응답하지 않은 방은 다른 사용자가 지우거나 새로 열 수 있음 |
| 참가자의 연결 정보 (`guests/<id>`, `relays/<id>`) | 방장과 그 참가자 | 방장과 그 참가자 |
| 방 전체 알림 (`relays/broadcast`) | 방장과 참가자 | 방장 |
| 열린 방 목록 (`p2p_room_index`) | 로그인한 사용자 | 방장 |
| 명예의 전당 (`leaderboards`) | 모두 | 로그인한 사용자. 낮추기와 삭제는 관리자만 |

## 규칙 시험

```bash
npm run test:rules   # Java 21 필요, 데이터베이스 에뮬레이터 사용
```
