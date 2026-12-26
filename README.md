# 도촌 게임 포털 (Dochon Games Portal)

도촌초등학교 학생들을 위한 아케이드 게임 종합 포털과 실시간 명예의 전당입니다. React 18 + Vite 5로 제작되었습니다.

## 실행

```bash
npm install
npm run dev      # http://localhost:5173
```

## 배포

```bash
npm run deploy   # 빌드 후 GitHub Pages로 배포
```

- 배포 주소: `https://wbmaker2.github.io/dochon-games-portal/` (GitHub Pages, `base: '/dochon-games-portal/'`)
- 빌드 산출물: `dist/`

## 구성

- `src/components/games/<게임이름>/` — 게임별 독립 폴더 (컴포넌트·상수·로직·에셋)
- `src/data/gamesData.js` — 게임 메타데이터·카테고리
- `src/utils/leaderboardApi.js` — Firebase RTDB REST 기반 명예의 전당 서비스 (오프라인 대기열 자동 동기화 포함)
- `src/components/SchoolAccessGate.jsx`, `src/utils/schoolAuth.js` — 학교 Google 계정 로그인
- `src/utils/firebaseAuth.js` — Firebase Auth REST 기반 교사 관리자 인증
- `?view=leaderboard` (`&tab=<gameId>`) — 35종 통합 명예의 전당 딥링크 뷰
- `docs/plans/` — 개선 계획 문서, `docs/UPDATELOG.md` — 업데이트 내역

## 규칙

- 프로젝트 실행 규칙은 [`GEMINI.md`](./GEMINI.md)를 참고하세요.

## 보안

- 교사 관리자 인증은 Firebase Auth REST(`VITE_FIREBASE_API_KEY`, `.env.example` 참고, `.env`는 커밋 금지)와 RTDB `/admins/<UID>: true` 권한으로 제어됩니다.
- DB 접근 규칙: [`database.rules.json`](./database.rules.json)
  - 배포 명령: `firebase deploy --only database --project dochon-games-portal-bbdbc`
  - 모든 데이터는 학교 Google 계정(`@dc.es.kr`)으로 로그인해야 읽을 수 있고, 점수 쓰기는 점수 향상/형식 검증을 통과한 경우(또는 인증된 관리자)만 허용
  - 함께하는 게임의 연결 정보는 방장과 해당 참가자만 읽을 수 있음 ([설정 방법](./docs/SCHOOL_LOGIN_SETUP.md), 시험: `npm run test:rules`)
  - `score`/`timestamp`/`status`/`heartbeat` 인덱스 포함
