# 일당백 토스트 (임시 이름)

알바생 1인칭 시점으로 철판 앞에 서서 60초 동안 토스트 주문을 처리하는 모바일 웹게임.
플레이 점수가 내 지점 매출이 되고, 지점 매출이 모여 동네 랭킹이 된다.

> 상태: 프로젝트 생성 완료, 게임 구현 전. 출시 목표 2026-12-13.

## 목표

- 화제가 식기 전에 출시해 실사용자를 받는다.
- 지표와 개선 과정을 프론트엔드 포트폴리오로 남긴다.
- 1주일 시즌 × 4회, 총 한 달 운영.

## 원칙

- 가상 브랜드와 가상 메뉴만 쓴다. 실제 상표와 실존 인물의 이름, 얼굴은 쓰지 않는다.
- `src/core`는 React와 three.js를 가져오지 않는다.
- 첫 출시 범위 밖의 기능은 만들지 않는다.

## 첫 출시 범위

- [ ] 1인칭 조리 게임 (60초)
- [ ] 닉네임과 동네 선택 (로그인, GPS 없음)
- [ ] 랭킹 3종: 동네, 동네 안 개인, 전국 개인
- [ ] 결과 카드와 공유
- [ ] 지표 수집

빼는 것: 물리 엔진, 로그인, GPS, 결제, 손님 캐릭터, 여러 지점 경영.

## 게임 규칙

1. 식빵을 철판 칸에 깐다 (쓸어서 여러 칸).
2. 한 면이 익으면 뒤집는다. 늦으면 탄다.
3. 주문서대로 토핑을 올린다.
4. 소스로 마무리한다.
5. 눌러서 포장한다. 주문과 맞으면 점수.

| 항목 | 값 |
| --- | --- |
| 철판 칸 | 4 × 2 |
| 식빵 한 면 | 2.0초에 익고 6.0초에 탐 |
| 뒤집은 뒤 | 1.5초에 익고 9.0초에 탐 |
| 동시 주문 | 최대 3건 |
| 주문 대기 | 20초 → 13초 |
| 주문 간격 | 3.2초 → 2.0초 |
| 점수 | 100 + 시간 보너스 최대 50, 콤보당 10% (최대 2배) |

| 메뉴 | 토핑 | 등장 |
| --- | --- | --- |
| 계란 토스트 | 계란 | 0초 |
| 야채 토스트 | 계란, 양배추 | 0초 |
| 햄치즈 | 계란, 햄, 치즈 | 0초 |
| 베이컨 야채 | 계란, 베이컨, 양배추 | 12초 |
| 일당백 스페셜 | 계란, 햄, 베이컨, 치즈 | 25초 |

값은 프로토타입 기준이며 영상 관찰과 플레이 테스트 뒤 조정한다.

## 화면과 조작

- 시점: 가슴 높이에서 철판을 내려다보는 고정 카메라.
- 구성: 점수판 → 주문서 3장 → 3D 철판과 양손 → 재료 버튼 8개.
- 왼손(장갑)은 재료, 오른손(뒤집개)은 뒤집기, 포장, 버리기.
- 재료 버튼으로 선택하고 철판 칸을 누르거나 쓴다.

## 메타 게임

- 지점: 시즌당 1개, 동네(시/군/구) 선택.
- 매출: 한 판 점수 = 매출.
- 시즌: 월요일 0시(KST) 초기화, 총 4시즌.

| 시기 | 추가 |
| --- | --- |
| 1주 차 | 조리 게임, 랭킹, 공유 |
| 2주 차 | 방치형 매출, 시즌 배지, 숙련 모드 |
| 3주 차 | 지점 업그레이드, 포스기 배달 주문 |
| 4주 차 | 지표를 보고 결정 |

## 기술 스택

| 영역 | 선택 |
| --- | --- |
| 프레임워크 | Next.js (App Router), TypeScript |
| 3D | three.js, React Three Fiber, drei |
| 상태 | zustand |
| DB와 서버 | Supabase (Postgres), Route Handler |
| 배포 | Vercel |
| 테스트 | Vitest |
| 지표 | GA4 |

## 폴더 구조

```
src/
  core/            게임 규칙 (순수 함수)
    types.ts
    rules.ts
    rng.ts
    reduce.ts
    replay.ts
  game/            3D 화면
    Scene.tsx
    Griddle.tsx
    Toast.tsx
    Hands.tsx
    useGameLoop.ts
    sound.ts
  ui/              주문서, 점수판, 재료 버튼, 결과 카드
  app/
    page.tsx
    play/
    rank/
    r/[runId]/
    api/runs/
docs/
  design.md
  prototype.html
  video-notes.md
```

## 데이터 모델

| 테이블 | 주요 컬럼 |
| --- | --- |
| players | id, nickname, district_code, device_token_hash, created_at |
| runs | id, player_id, season, seed, started_at, submitted_at, score, served, max_combo, status |
| branch_sales | player_id, season, sales, best_score, last_collected_at |
| district_sales | district_code, season, sales |

## API

| 경로 | 하는 일 |
| --- | --- |
| `POST /api/players` | 플레이어 생성 |
| `POST /api/runs` | 판 시작, runId와 시드 발급 |
| `POST /api/runs/:id` | 입력 기록 제출, 서버에서 다시 돌려 점수 저장 |
| `GET /api/rank` | 랭킹 조회 (`scope=district\|local\|national`) |
| `POST /api/collect` | 방치형 매출 정산 (2주 차) |

## 점수 검증

1. 서버가 시드를 발급한다.
2. 클라이언트가 입력을 `[틱, 칸, 재료]`로 기록한다.
3. 서버가 `core/replay`로 다시 돌려 점수를 계산하고 그 값만 저장한다.
4. 소요 시간이 맞지 않거나 이미 제출된 runId는 거절한다.

## 지표

퍼널: `landing` → `scene_ready` → `run_start` → `run_end` → `retry` → `share_click` → `share_visit`

볼 숫자: 첫 판 시작 비율, 재도전 비율, 공유 비율, 공유당 유입, 다음 날 재방문, 기기별 프레임 수.

## 일정

| 날짜 | 할 일 |
| --- | --- |
| 12/9 수 | 영상 관찰, 스킬 설치, 프로젝트 생성과 빈 화면 배포 |
| 12/10 목 | `src/core` 규칙과 테스트, 시드 난수, 다시 돌리기 |
| 12/11 금 | 3D 장면, 손, 터치 판정, 주문서와 점수판 |
| 12/12 토 | 닉네임과 동네, 점수 제출과 검증, 랭킹, 공유, 지표 |
| 12/13 일 | 소리, 기기 점검, 친구 테스트, 출시 |

## 할 일

- [ ] 영상 관찰 기록 (`docs/video-notes.md`)
- [ ] 서비스 이름과 도메인
- [ ] 동네 단위 결정
- [ ] 소리 출처
- [ ] 한 달 뒤 종료 방식

## 개발

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm test       # Vitest
pnpm lint
pnpm typecheck
pnpm build
```

## 라이선스

TODO
