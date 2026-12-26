// Chronological Update History & Changelog Data Store for Dochon Games Portal
// Recent releases stay bundled; older entries live in public/changelog/archive.json (lazy-loaded).

export const CHANGELOG_DATA = [
  {
    "version": "v1.64.1",
    "date": "2026-12-26",
    "title": "🛠️ 명예의 전당 관리 방법 변경",
    "badge": "LATEST",
    "badgeColor": "emerald",
    "items": [
      {
        "tag": "LEADERBOARD",
        "tagColor": "blue",
        "text": "[기록 관리] 등록된 선생님은 학교 계정으로 로그인하면 별도 비밀번호 없이 명예의 전당 기록을 관리할 수 있어요"
      }
    ]
  },
  {
    "version": "v1.64.0",
    "date": "2026-12-26",
    "title": "🏫 학교 계정 로그인 시작",
    "badge": "UPDATE",
    "badgeColor": "emerald",
    "items": [
      {
        "tag": "LOGIN",
        "tagColor": "emerald",
        "text": "[학교 계정 로그인] 학교 Google 계정(@dc.es.kr)으로 로그인해야 들어올 수 있어요. 같은 기기에서 다시 오면 버튼 한 번으로 시작합니다"
      },
      {
        "tag": "PRIVACY",
        "tagColor": "blue",
        "text": "[명예의 전당 보호] 명예의 전당은 그대로 유지되고, 우리 학교 계정으로 로그인한 사람만 볼 수 있어요"
      }
    ]
  },
  {
    "version": "v1.63.1",
    "date": "2026-12-26",
    "title": "🏆 명예의 전당 점수 기록 안정성 개선",
    "badge": "UPDATE",
    "badgeColor": "emerald",
    "items": [
      {
        "tag": "LEADERBOARD",
        "tagColor": "blue",
        "text": "[점수 기록 형식 정리] 명예의 전당에 이름·점수·날짜가 정해진 형식으로만 저장되고 표시되도록 개선했습니다. 점수 등록 방법은 그대로입니다"
      }
    ]
  },
  {
    "version": "v1.63.0",
    "date": "2026-12-25",
    "title": "🔒 친구와 함께하는 게임의 개인정보 보호 강화",
    "badge": "UPDATE",
    "badgeColor": "emerald",
    "items": [
      {
        "tag": "PRIVACY",
        "tagColor": "emerald",
        "text": "[함께하는 게임 보호] 5종 멀티플레이 게임의 연결 정보를 방장과 해당 참가자만 볼 수 있도록 바꾸고, 연결이 끝난 정보와 오래된 방은 자동으로 정리합니다"
      },
      {
        "tag": "LEADERBOARD",
        "tagColor": "blue",
        "text": "[점수 등록 보호] 명예의 전당 점수 등록 과정을 더 안전하게 개선했습니다. 이름 입력 등 사용 방법은 그대로입니다"
      }
    ]
  },
  {
    "version": "v1.62.0",
    "date": "2026-12-20",
    "title": "🛡️ 게임 안정성·코드 품질 대폭 개선 · 공룡 달리기 WebP 경량화 · 멀티플레이 연결 복원력 고도화",
    "badge": "UPDATE",
    "badgeColor": "emerald",
    "items": [
      {
        "tag": "BUG FIX",
        "tagColor": "emerald",
        "text": "[잠재 런타임 오류 전면 수정] 마법사 게임 텍스트 연출 중복 정의, 마이크로 카트·학교 탈출 술래잡기 점수 등록 상태 동기화, 멀티플레이 5종 비동기 연결 안전성 및 벽돌 깨기·과일 합치기 분기 스코프를 정비했습니다"
      },
      {
        "tag": "PERFORMANCE",
        "tagColor": "blue",
        "text": "[에셋 WebP 경량화 & 오프라인 아카이브 캐싱] 공룡 달리기 스프라이트 7종을 WebP로 전환해 용량을 크게 줄이고, 업데이트 내역 아카이브에도 오프라인 캐시를 적용했습니다"
      },
      {
        "tag": "MULTIPLAYER",
        "tagColor": "amber",
        "text": "[멀티플레이 연결 복원력 고도화] 일시적 Wi-Fi 끊김에 대비한 지수 백오프 재연결 스케줄러, 방장 이탈 시 자동 호스트 선출·위임 모듈, 전용 중계(TURN) 서버 구성 가이드를 구축했습니다"
      },
      {
        "tag": "ARCHITECTURE",
        "tagColor": "purple",
        "text": "[스타일·시그널링 모듈화 & 품질 게이트 강화] 포털 스타일시트와 방 목록 인덱스 유틸을 도메인별로 분리하고, 정적 분석 경고를 928건에서 100건 미만으로 대폭 감축했습니다"
      }
    ]
  },
  {
    "version": "v1.61.0",
    "date": "2026-12-19",
    "title": "⚡ 포털 성능·보안 강화 · 업데이트 내역 경량화 · 멀티플레이 AI 혼합 채우기 및 재경기 공용화",
    "badge": "UPDATE",
    "badgeColor": "emerald",
    "items": [
      {
        "tag": "PERFORMANCE",
        "tagColor": "blue",
        "text": "[업데이트 내역 아카이브 분리 & 리더보드 캐시] 오래된 업데이트 내역을 별도 아카이브로 분리해 초기 로딩 용량을 대폭 줄이고, 명예의 전당 30초 메모리 캐시와 수동 새로고침 버튼을 도입해 데이터 통신을 최적화했습니다"
      },
      {
        "tag": "MULTIPLAYER",
        "tagColor": "emerald",
        "text": "[공용 AI 혼합 채우기 & 재경기 버튼] 5종 멀티플레이 게임의 대기실과 결과 화면에 인원 수 실시간 동기화, 빈자리 AI 자동 합류 컨트롤, 중복 클릭을 방지하는 공용 재경기(Rematch) 경험을 확대했습니다"
      },
      {
        "tag": "SECURITY",
        "tagColor": "amber",
        "text": "[데이터 보호 규칙 세분화] 실시간 데이터베이스 접근 권한을 필요한 경로별로 분리하고, 게임별 현실적인 점수 상한 검증 규칙을 추가했습니다"
      },
      {
        "tag": "ARCHITECTURE",
        "tagColor": "purple",
        "text": "[공용 컴포넌트 분리 & 품질 기준 상향] 히어로 배너와 인증 화면을 독립 컴포넌트로 분리해 유지보수성을 높이고, 자동 테스트 및 정적 점검 기준을 강화했습니다"
      }
    ]
  },
  {
    "version": "v1.60.0",
    "date": "2026-12-03",
    "title": "⚡ 오프라인 점수 자동 동기화 · 랭킹 딥링크 통합 · 멀티 방 목록 경량화",
    "badge": "UPDATE",
    "badgeColor": "emerald",
    "items": [
      {
        "tag": "OFFLINE SYNC",
        "tagColor": "emerald",
        "text": "[오프라인 점수 자동 동기화] 인터넷이 잠시 끊긴 상태에서 기록한 점수도 안전하게 보관했다가 온라인 복귀 시 명예의 전당에 자동으로 등록합니다"
      },
      {
        "tag": "PERFORMANCE",
        "tagColor": "blue",
        "text": "[열린 방 목록 경량화 & DB 인덱싱] 멀티플레이 열린 방 조회 전용 경량 인덱스를 도입해 불필요한 데이터 전송을 크게 줄이고 탐색 속도를 높였습니다"
      },
      {
        "tag": "DEEP LINK",
        "tagColor": "amber",
        "text": "[명예의 전당 딥링크 통합] ?view=leaderboard 주소로 35종 전체 랭킹을 바로 열 수 있도록 통합하고 오래된 별도 페이지를 정리했습니다"
      },
      {
        "tag": "QUALITY",
        "tagColor": "purple",
        "text": "[35종 게임 자동 품질 검증] 전 게임 메타데이터·에셋·실행 안정성을 점검하는 자동 스모크 테스트와 CI 품질 게이트를 강화했습니다"
      }
    ]
  },
  {
    "version": "v1.59.0",
    "date": "2026-12-03",
    "title": "🚀 멀티플레이 안정화 · 시즌 랭킹 · 내 기록 업적 · PWA 경량화",
    "badge": "UPDATE",
    "badgeColor": "emerald",
    "items": [
      {
        "tag": "STABILITY",
        "tagColor": "emerald",
        "text": "[멀티플레이 안정성 강화] 도촌 눈싸움 서바이벌·마이크로 카트의 진입 오류를 수정하고, 방 찾기·실시간 중계 연결 경로와 유령 방 자동 정리를 최적화했습니다"
      },
      {
        "tag": "SPECTATOR",
        "tagColor": "blue",
        "text": "[눈싸움 관전 & 5종 멀티 초대] 눈싸움 관전 모드가 실제로 동작하며, 5종 멀티플레이 게임 모두에서 열린 방 목록 조회와 초대 링크(?game=&room=) 공유를 지원합니다"
      },
      {
        "tag": "RANKING & PROFILE",
        "tagColor": "amber",
        "text": "[시즌제 랭킹 & 업적 배지] 명예의 전당에 역대/이번 달/이번 주 기간 필터를 추가했고, 내 기록에서 이름 변경·게임별 단위 표시·도전 업적 배지를 바로 확인할 수 있습니다"
      },
      {
        "tag": "PERFORMANCE",
        "tagColor": "purple",
        "text": "[앱 설치 경량화 & 사운드 기억] 첫 접속 시 필수 앱 셸만 빠르게 미리 저장하도록 PWA 캐시를 최적화하고, 공룡 달리기 스프라이트를 경량화했으며, 사운드 음소거 설정이 재접속 후에도 유지됩니다"
      }
    ]
  },
  {
    "version": "v1.58.0",
    "date": "2026-11-08",
    "title": "📱 앱 설치·내 기록·대결 초대 — 포털이 더 똑똑해졌어요",
    "badge": "UPDATE",
    "badgeColor": "blue",
    "items": [
      {
        "tag": "정리",
        "tagColor": "emerald",
        "text": "[쌓였던 파일 정리] 쓰지 않는 파일을 지우고 중복 이미지를 하나로 합쳐 전체 용량을 약 65MB에서 약 7MB로 줄였습니다"
      },
      {
        "tag": "설치",
        "tagColor": "amber",
        "text": "[앱 설치] 홈 화면에 앱처럼 설치할 수 있어요. 인터넷이 느려도 빠르게 열리고 업데이트도 자동으로 받아옵니다"
      },
      {
        "tag": "내 기록",
        "tagColor": "blue",
        "text": "[내 기록 완성] 상단 내 기록 버튼으로 내 최고 점수, 최근 기록, 1등 횟수를 한눈에 볼 수 있어요. 회원가입 없이 이름만으로 모입니다"
      },
      {
        "tag": "대결",
        "tagColor": "emerald",
        "text": "[눈싸움 대결 개선] 열린 방 목록을 보고 바로 들어가고, 친구에게 보낼 초대 링크를 복사할 수 있어요. 보기만 하고 싶은 친구는 관전 모드로 들어갈 수 있습니다"
      }
    ]
  },
  {
    "version": "v1.57.0",
    "date": "2026-11-07",
    "title": "👥 멀티플레이어 안정성 개선 (연결 감시·방 안내·이동 편성)",
    "badge": "UPDATE",
    "badgeColor": "blue",
    "items": [
      {
        "tag": "CONNECTION WATCH",
        "tagColor": "emerald",
        "text": "[방장 연결 끊김 자동 감지] 친구와 대결 중 방장 연결이 끊기면 자동으로 알려주고 대기실로 안내합니다"
      },
      {
        "tag": "CONNECTIVITY",
        "tagColor": "amber",
        "text": "[다양한 접속 환경 지원] 고스트 아레나의 중계 서버 풀을 강화해 다양한 접속 환경에서도 연결이 원활해집니다"
      },
      {
        "tag": "LOBBY UX",
        "tagColor": "blue",
        "text": "[대기실 안내 개선] 방 번호 복사 버튼, 대기 명단 표시, 오류 안내를 화면 안에서 바로 확인할 수 있도록 개선했습니다"
      },
      {
        "tag": "REMATCH",
        "tagColor": "emerald",
        "text": "[리매치 편성 개선] 경기 결과 화면에서 같은 방으로 바로 다시 시작할 수 있도록 시작 흐름을 통일했습니다"
      }
    ]
  },
  {
    "version": "v1.56.0",
    "date": "2026-11-07",
    "title": "🔗 전체 게임 점수 등록 공용화 및 전역 음소거 동기화 완료",
    "badge": "UPDATE",
    "badgeColor": "blue",
    "items": [
      {
        "tag": "SHARED SCORE FORM",
        "tagColor": "emerald",
        "text": "[전체 35개 게임 점수 등록 공용화 완료] 모든 게임에서 동일한 점수 등록 흐름을 사용해, 어느 게임에서든 명예의 전당 등록이 일관되게 동작합니다"
      },
      {
        "tag": "SCORE SAFETY",
        "tagColor": "amber",
        "text": "[점수 등록 안내 개선] 등록에 실패한 경우 화면에 안내 메시지가 표시되어 다시 시도할 수 있습니다"
      },
      {
        "tag": "GLOBAL SOUND",
        "tagColor": "blue",
        "text": "[전체 효과음 동기화] 상단의 음소거 버튼이 이제 모든 게임의 효과음에 동시에 적용됩니다"
      }
    ]
  },
  {
    "version": "v1.55.0",
    "date": "2026-11-07",
    "title": "🔧 포털 안정성·속도 개선 및 신규 기반 시스템 도입 (점수 등록 공유화, 딥링크 지원)",
    "badge": "UPDATE",
    "badgeColor": "blue",
    "items": [
      {
        "tag": "STABILITY",
        "tagColor": "emerald",
        "text": "[별도 랭킹 창 통합 및 안전 표시] 명예의 전당 별도 랭킹 창을 하나로 통합하고, 점수와 이름이 안전하게 표시되도록 개선했습니다"
      },
      {
        "tag": "SCORE SAFETY",
        "tagColor": "amber",
        "text": "[점수 기록 보호] 정상적인 점수 등록만 받아들이도록 보호 규칙을 강화해 명예의 전당 기록이 더 안정적으로 유지됩니다"
      },
      {
        "tag": "SHARED SCORE FORM",
        "tagColor": "blue",
        "text": "[공용 점수 등록 폼 도입] 도촌 테트리스와 벽돌 깨기에 공용 점수 등록 폼을 먼저 적용해, 앞으로 모든 게임에서 일관된 등록 경험을 제공합니다"
      },
      {
        "tag": "DEEP LINK",
        "tagColor": "purple",
        "text": "[게임 딥링크 지원] 주소에 게임 이름(?game=tetris)을 붙여 친구를 초대하거나 새로고침해도 바로 그 게임으로 이어집니다"
      },
      {
        "tag": "ACCESSIBILITY",
        "tagColor": "emerald",
        "text": "[접근성 개선] 키보드 포커스 표시, 화면 움직임 줄이기 설정 지원, 화면 확대 허용, Esc 키로 창 닫기 등 학생 누구나 편하게 이용할 수 있도록 개선했습니다"
      },
      {
        "tag": "PERFORMANCE",
        "tagColor": "amber",
        "text": "[실행 속도 개선] 게임 썸네일과 배경 이미지를 가볍게 바꿔 전체 용량을 약 60MB에서 7MB로 줄여 더 빨리 열립니다"
      }
    ]
  },
  {
    "version": "v1.54.0",
    "date": "2026-10-11",
    "title": "🧱 [도촌 테트리스] 35번째 신작 클래식 아케이드 정식 개장 및 실시간 클라우드 명예의 전당 연동",
    "badge": "LATEST",
    "badgeColor": "emerald",
    "items": [
      {
        "tag": "NEW RELEASE",
        "tagColor": "emerald",
        "text": "[신규 게임 35호 정식 오픈] 7종의 다채로운 테트로미노 블록을 회전하고 맞춰 가로줄을 삭제하는 전 세계 인기 클래식 퍼즐 '도촌 테트리스(DOCHON TETRIS)' 전격 개장"
      },
      {
        "tag": "CLOUD LEADERBOARD",
        "tagColor": "amber",
        "text": "[실시간 클라우드 명예의 전당 연동] 100점 초과 달성 시 실시간 학교 명예의 전당에 점수를 등록하고, 등록 즉시 도촌 테트리스 랭킹 탭으로 자동 연결되어 자신의 순위를 실시간 확인 가능"
      },
      {
        "tag": "ACCESSIBILITY & AUDIO",
        "tagColor": "blue",
        "text": "[학생 맞춤 편의성 및 레트로 신디사이저 사운드] 블록 착지 예상 위치를 보여주는 고스트 피스(Ghost Piece) 가이드, 연속 콤보 네온 연출, Web Audio API 기반 오리지널 코로베이니키(Korobeiniki) BGM 및 효과음 내장"
      },
      {
        "tag": "MOBILE RESPONSIVE",
        "tagColor": "purple",
        "text": "[모바일·태블릿 터치 컨트롤 최적화] 스마트폰과 태블릿 환경에서도 직관적으로 플레이할 수 있도록 좌우 이동, 회전, 소프트 드롭, 하드 드롭 전용 온스크린 터치 패드 완벽 지원"
      }
    ]
  },
  {
    "version": "v1.53.4",
    "date": "2026-09-14",
    "title": "🏴‍☠️ [도촌 해적선 코인 쟁탈전] WebRTC P2P + Firebase RTDB 하이브리드 실시간 릴레이 자동 폴백 엔진 탑재 (포털 5대 멀티 100% 구축 완성)",
    "badge": "UPDATE",
    "badgeColor": "blue",
    "items": [
      {
        "tag": "HYBRID RELAY FALLBACK",
        "tagColor": "emerald",
        "text": "[다양한 접속 환경 100% 접속 보장] 교사용 PC와 학생용 크롬북 간 상이한 접속 환경에서도 한 명도 빠짐없이 대기실에 입장할 수 있도록 1차 WebRTC P2P 직결(4초 타임아웃) 및 2차 Firebase RTDB 실시간 릴레이 자동 폴백 파이프라인 전면 구축"
      },
      {
        "tag": "ZERO-TOUCH AUTO TRANSITION",
        "tagColor": "blue",
        "text": "[4초 무중단 자동 전환 시스템] 4초 내 P2P 직결이 가능한 환경은 0ms 초저지연 직결 모드로 작동하고, 직결이 지연될 경우 별도의 오류 없이 안전 릴레이 모드로 즉시 자동 전환되어 대기실 즉시 탑승 완료"
      },
      {
        "tag": "LEAN BANDWIDTH THROTTLING",
        "tagColor": "purple",
        "text": "[초경량 100ms 델타 압축 파이프라인] 릴레이 모드 작동 시 입력 및 전장 스냅샷 데이터를 10Hz(100ms) 델타 압축으로 전송하여 경기당 약 150~200KB 수준으로 최소화, 무료 데이터베이스 한도 소모 없이 안정적인 수업 플레이 환경 보장"
      },
      {
        "tag": "PORTAL 100% COVERAGE",
        "tagColor": "amber",
        "text": "[포털 5대 멀티플레이 전면 완성] 영혼 대결, 눈싸움 서바이벌, 야간 학교 숨바꼭질, 마이크로 카트, 해적선 코인 쟁탈전까지 포털 내 모든 멀티플레이 게임의 하이브리드 릴레이 폴백 100% 구축 완료"
      }
    ]
  },
  {
    "version": "v1.53.3",
    "date": "2026-09-14",
    "title": "🔦🏎️ [야간 학교 숨바꼭질 & 마이크로 카트] 교사 업무망 ↔ 학생망 100% 접속 보장 WebRTC P2P + Firebase RTDB 하이브리드 릴레이 폴백 엔진 전면 탑재",
    "badge": "UPDATE",
    "badgeColor": "emerald",
    "items": [
      {
        "tag": "HYBRID RELAY FALLBACK",
        "tagColor": "emerald",
        "text": "[다양한 접속 환경 100% 접속 보장] 교사용 PC와 학생용 크롬북 간 서로 다른 망 환경에서도 한 명도 빠짐없이 대기실에 입장할 수 있도록 WebRTC P2P 직결과 Firebase RTDB 실시간 릴레이를 결합한 듀얼 하이브리드 엔진 구축"
      },
      {
        "tag": "ZERO-TOUCH AUTO TRANSITION",
        "tagColor": "blue",
        "text": "[4초 무중단 자동 전환 시스템] 4초 내 P2P 직결이 가능한 환경은 0ms 초저지연 직결 모드로 작동하고, 망 분리 환경에서는 별도의 오류 없이 안전 릴레이 모드로 즉시 자동 전환되어 대기실 즉시 합류"
      },
      {
        "tag": "LEAN BANDWIDTH THROTTLING",
        "tagColor": "purple",
        "text": "[초경량 100ms 델타 압축 파이프라인] 릴레이 모드 작동 시 입력 및 게임 상태 데이터를 10Hz(100ms) 델타 압축으로 전송하여 경기당 약 150~200KB 수준으로 최소화, 무료 데이터베이스 한도 걱정 없이 안정적인 수업 플레이 환경 제공"
      }
    ]
  }
];

export const CHANGELOG_ARCHIVE_COUNT = 132;

export const getLatestVersion = () => CHANGELOG_DATA[0]?.version || 'v1.0.0';
export const getLatestDate = () => CHANGELOG_DATA[0]?.date || '2026-12-25';
