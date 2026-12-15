# 일당백 토스트 (임시 이름)

알바생 1인칭 시점으로 철판 앞에 서서 60초 동안 토스트 주문을 처리하는 모바일 웹게임.
플레이 점수가 내 지점 매출이 되고, 지점 매출이 모여 동네 랭킹이 된다.

> 상태: 한 판을 플레이할 수 있음 (규칙, 3D 철판, 터치와 키보드 입력, 주문서와 점수판, 효과음). 닉네임과 동네, 점수 제출과 검증, 랭킹 3종은 내 컴퓨터에서 Supabase에 연결해 동작함. 배포된 사이트에는 환경 변수를 아직 넣지 않음. 로비와 결과 화면, 결과 공유(카드 그림)가 있음. 지표는 아직 없음. 출시 목표였던 2026-12-13은 지났고 새 날짜는 정하지 않음.

## 목표

- 화제가 식기 전에 출시해 실사용자를 받는다.
- 지표와 개선 과정을 프론트엔드 포트폴리오로 남긴다.
- 1주일 시즌 × 4회, 총 한 달 운영.

## 원칙

- 가상 브랜드와 가상 메뉴만 쓴다. 실제 상표와 실존 인물의 이름, 얼굴은 쓰지 않는다.
- `src/core`는 React와 three.js를 가져오지 않는다.
- 첫 출시 범위 밖의 기능은 만들지 않는다.

## 첫 출시 범위

- [x] 1인칭 조리 게임 (60초)
- [ ] 닉네임과 동네 선택 (로그인, GPS 없음) — 내 컴퓨터에서 동작, 배포 전
- [ ] 랭킹 3종: 동네, 동네 안 개인, 전국 개인 — 내 컴퓨터에서 동작 (한 사람의 기록으로만 확인), 배포 전
- [ ] 결과 카드와 공유
- [x] 지표 수집 (GA4 이벤트. 측정 ID를 넣어야 켜진다)

빼는 것: 물리 엔진, 로그인, GPS, 결제, 걸어 다니는 3D 손님, 여러 지점 경영. (손님은 철판 너머에 서는 평면 그림 상반신만 있다.)

## 게임 규칙

1. 식빵을 철판 칸에 깐다 (쓸어서 여러 칸).
2. 한 면이 익으면 뒤집는다. 늦으면 탄다.
3. 주문서대로 토핑을 올린다.
4. 소스로 마무리한다. 소스를 바르면 그 토스트는 완성이고, 더 올릴 수 없다.
5. 다 익으면 저절로 포장되어 나간다. 주문과 맞으면 점수.

| 항목 | 값 |
| --- | --- |
| 철판 칸 | 4 × 2 |
| 식빵 한 면 | 2.0초에 익고 10.0초에 탐 |
| 뒤집은 뒤 | 1.5초에 익고 15.0초에 탐 |
| 난이도 | 쉬움, 보통(기본), 어려움. 랭킹은 난이도별로 따로 매긴다 |
| 동시 주문 | 쉬움 2건, 보통과 어려움 3건 |
| 주문 대기 | 쉬움 30초 → 24초, 보통 20초 → 14초, 어려움 13초 → 9초 |
| 주문 간격 | 쉬움 6.0초 → 4.5초, 보통 3.8초 → 2.6초, 어려움 2.6초 → 1.6초. 열린 주문을 모두 내보내면 기다리지 않고 바로 다음 주문이 온다 |
| 점수 | 100 + 빨리 내보낼수록 커지는 시간 보너스 최대 100 + 뒤집기 판정 보너스(완벽 40, 좋음 15), 콤보당 10% (최대 3배). 5연속마다 연속 보너스 150, 300, 450… |
| 뒤집기 판정 | 익은 뒤 0.3초 안은 완벽, 1초 안은 좋음, 그 뒤는 늦음. 익기 전에 미리 누르면 늦음으로 처리 |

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
- 구성: 점수판 → 주문서 3장 → 3D 철판과 손 → 재료 버튼 6개.
- 왼손(장갑)은 재료, 오른손(뒤집개)은 뒤집기, 포장, 버리기.
- 철판 칸을 누르면 그 칸이 골라지고, 재료 버튼을 누르면 골라 둔 칸의 토스트에 바로 올라간다.
- 컴퓨터에서는 키보드로도 된다. 철판 칸은 Q W E R / A S D F, 재료는 1~6, 시작은 Enter.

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
  meta/            동네 목록, 닉네임 규칙, 시즌
  server/          점수 검증, API가 하는 일, 저장소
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
| runs | id, player_id(닉네임을 정하기 전의 판은 비어 있음), season, seed, difficulty, started_at, submitted_at, score, served, max_combo, status |
| branch_sales | player_id, season, sales, best_score, last_collected_at |
| district_sales | district_code, season, sales |

## API

| 경로 | 하는 일 |
| --- | --- |
| `POST /api/players` | 플레이어 생성. `claimRunId`를 주면 방금 끝낸 판을 이 플레이어의 것으로 한다 |
| `POST /api/runs` | 판 시작, runId와 시드 발급 |
| `POST /api/runs/:id` | 입력 기록 제출, 서버에서 다시 돌려 점수 저장 |
| `GET /api/rank` | 이번 시즌 랭킹 조회 (`scope=district\|local\|national`, `difficulty`, `district`, `playerId`). 개인은 최고 점수 순, 동네는 매출 합 순, 상위 20줄과 내 줄 |
| `POST /api/collect` | 방치형 매출 정산 (2주 차) |

## 점수 검증

1. 서버가 시드를 발급한다.
2. 클라이언트가 입력을 `[틱, 칸, 재료]`로 기록한다.
3. 서버가 `core/replay`로 다시 돌려 점수를 계산하고 그 값만 저장한다.
4. 소요 시간이 맞지 않거나 이미 제출된 runId는 거절한다. 시작 후 59초 전의 제출은 받지 않고, 끝난 뒤 5분이 지나면 거절한다.
5. 서버에 닿지 못하면 화면이 고른 시드로 기록 없이 플레이한다.

## 지표

퍼널: `landing` → `scene_ready` → `run_start` → `run_end` → `retry` → `share_click` → `share_visit`

볼 숫자: 첫 판 시작 비율, 재도전 비율, 공유 비율, 공유당 유입, 다음 날 재방문, 기기별 프레임 수.

GA4로 모은다 (`src/game/analytics.ts`). 측정 ID는 `NEXT_PUBLIC_GA_ID`에 넣고, 비어 있으면 아무것도 보내지 않는다.

| 이벤트 | 언제 | 같이 보내는 값 |
| --- | --- | --- |
| `page_view` (landing) | 화면을 열 때. GA4가 자동으로 보낸다 | |
| `scene_ready` | 3D 철판이 그려질 준비가 됐을 때 | |
| `practice_start`, `practice_end` | 연습 판의 시작과 끝 | 끝까지 했는지 |
| `run_start` | 실제 판 시작 | 난이도, 서버 기록 여부 |
| `run_end` | 60초가 끝났을 때 | 난이도, 점수, 내보낸 수, 놓친 수, 최대 연속, 완벽 뒤집기 |
| `retry` | 결과 화면에서 바로 다시 시작 | 난이도 |
| `run_quit` | 판 도중에 메뉴에서 다시 시작하거나 나감 | 난이도, 그만둔 시점(`tick`), 다시 시작인지(`restart`) |
| `share_click` | 공유 버튼 | 보냈는지, 복사했는지, 취소했는지 |
| `share_visit` | 공유 링크(`?ref=share`)로 들어왔을 때 | |

닉네임, 동네, 기기 번호는 보내지 않는다. 기기별 프레임 수는 아직 재지 않는다.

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
- [x] 동네 단위 결정: 시/군/구 (`src/meta/districts.ts`). 목록은 손으로 적은 것이라 행정구역 자료와 대조 필요
- [x] 소리 출처 (Kenney, CC0)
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

게임 코드의 라이선스는 아직 정하지 않았다. 가져다 쓴 것의 라이선스는 아래 출처와 게임 안의 "출처와 개인정보" 화면에 있다.

## 출처

- 3D 모형 (식빵, 계란, 베이컨, 치즈, 소스 병, 뒤집개): [Kenney](https://www.kenney.nl) Food Kit, CC0. 표기 의무는 없지만 적어 둔다. 라이선스 전문은 `public/models/kenney/License.txt`.
- 효과음 (`public/sounds/kenney`): [Kenney](https://www.kenney.nl)의 Interface Sounds, Impact Sounds, Music Jingles에서 고른 15개, CC0. M4A로 형식만 바꿨다. 라이선스 전문은 같은 폴더의 `License-*.txt`.
- 레트로 효과음 (`public/sounds/retro`): Kronbits의 [200 Free SFX](https://kronbits.itch.io/freesfx)에서 고른 15개, CC0. M4A로 형식만 바꿨다. 소리 설정에서 기본 묶음과 바꿔 쓸 수 있다.
- 가게 효과음 (`public/sounds/shop/pack.m4a`): Shapeforms Audio의 무료 묶음에서 고른 15개. CC0가 아니고 전용 라이선스다. 게임에 쓰는 것은 되지만 낱개 파일로 다시 배포하면 안 되므로, 다듬어 한 파일로 합쳐 넣었다. 이 파일은 저장소 라이선스에 포함되지 않으며 꺼내 쓰면 안 된다.
- 배경음악 (`public/sounds/music`): OpenGameArt의 CC0 곡 다섯 개. [Catchy Swing](https://opengameart.org/content/catchy-swing)(Doge), [Happy Adventure](https://opengameart.org/content/happy-adventure-loop)(TinyWorlds), [Happy Clappy Loop](https://opengameart.org/content/happy-clappy-loop)(OwlishMedia), [Pixel Sprinter](https://opengameart.org/content/pixel-sprinter)(Zane Little Music), [Funky House](https://opengameart.org/content/funky-house)(Of Far Different Nature). M4A로 형식만 바꿨다.
- 손 모형 (`public/models/hands`): [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles)의 generic-hand, MIT (Copyright 2019 Amazon). 라이선스 전문은 `public/models/hands/LICENSE.md`.
- 소매 모형 (`public/models/hand.glb`): 이 프로젝트를 위해 Blender에서 직접 만들었다.
