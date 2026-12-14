-- 일당백 토스트의 테이블과 함수. Supabase 대시보드의 SQL Editor에 통째로 붙여 넣고 실행한다.
-- (Supabase CLI를 쓰지 않아서 마이그레이션 파일이 아니라 이 파일 하나로 둔다.)
-- 여러 번 실행해도 된다. 이미 있는 테이블과 인덱스는 건드리지 않고, 함수는 새 내용으로 바꾼다.
-- 단, 이미 있는 테이블의 컬럼을 바꾸는 일은 하지 않는다. 컬럼이 바뀌면 alter 문을 따로 적는다.
--
-- 접근 방식: 브라우저는 DB에 직접 닿지 않는다. Next.js 서버(Route Handler)만 secret key로 읽고 쓴다.
-- 그래서 모든 테이블에 RLS를 켜고 anon, authenticated에는 정책도 권한도 주지 않는다.

create table if not exists public.players (
  -- 번호는 서버가 무작위 UUID로 만든다. 화면에 노출되는 값이라 짐작할 수 없어야 한다.
  id uuid primary key,
  nickname text not null check (char_length(nickname) between 2 and 8),
  district_code text not null,
  -- 기기 토큰의 SHA-256. 토큰 자체는 저장하지 않는다.
  device_token_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.runs (
  -- 판 번호를 아는 사람만 그 판을 제출하고 자기 것으로 할 수 있다. 짐작할 수 없는 무작위 UUID여야 한다.
  id uuid primary key,
  -- 닉네임을 정하기 전에 한 판은 비어 있다.
  player_id uuid references public.players (id) on delete set null,
  -- 그 주 월요일(한국 시간)의 날짜. 예: 2026-12-14
  season text not null,
  -- 32비트 부호 없는 정수라 integer에 들어가지 않는다.
  seed bigint not null check (seed between 0 and 4294967295),
  difficulty text not null check (difficulty in ('easy', 'normal', 'hard')),
  started_at timestamptz not null,
  submitted_at timestamptz,
  status text not null default 'started' check (status in ('started', 'verified', 'rejected')),
  score integer check (score >= 0),
  served integer check (served >= 0),
  max_combo integer check (max_combo >= 0)
);

-- 외래 키에는 인덱스가 저절로 생기지 않는다.
create index if not exists runs_player_id_idx on public.runs (player_id);

-- 랭킹 조회용. 확인된 판 중 주인이 있는 것만, 시즌과 난이도별로 점수 높은 순.
create index if not exists runs_ranking_idx on public.runs (season, difficulty, score desc)
  where status = 'verified' and player_id is not null;

alter table public.players enable row level security;
alter table public.runs enable row level security;

-- 공개 역할에는 아무 권한도 주지 않는다. 프로젝트 설정에 따라 기본으로 주어졌을 수 있어 거둔다.
revoke all on public.players, public.runs from anon, authenticated;

-- 서버(secret key)는 service_role로 접속한다. RLS는 건너뛰지만 테이블 권한은 있어야 한다. 지우는 권한은 주지 않는다.
grant select, insert, update on public.players, public.runs to service_role;

-- 랭킹. 확인된 판만 센다. 시즌과 난이도별로 따로 매긴다.
-- 개인 순위는 그 시즌 최고 점수로 정한다. 매출은 그 시즌 점수의 합이다.
-- 상위 p_limit명과, p_player가 주어지면 그 사람의 줄도 함께 돌려준다.
-- p_district가 null이면 전국, 아니면 그 동네 안의 순위다.
create or replace function public.rank_players(p_season text, p_difficulty text, p_district text, p_player uuid, p_limit integer)
returns table (rank bigint, player_id uuid, nickname text, district_code text, best_score integer, sales bigint, plays bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with totals as (
    select r.player_id, p.nickname, p.district_code,
           max(r.score) as best_score, sum(r.score)::bigint as sales, count(*) as plays
    from public.runs r
    join public.players p on p.id = r.player_id
    where r.status = 'verified' and r.season = p_season and r.difficulty = p_difficulty
      and (p_district is null or p.district_code = p_district)
    group by r.player_id, p.nickname, p.district_code
  ),
  ranked as (
    select rank() over (order by t.best_score desc) as rank, t.*
    from totals t
  )
  select k.rank, k.player_id, k.nickname, k.district_code, k.best_score, k.sales, k.plays
  from ranked k
  where k.rank <= p_limit or k.player_id = p_player
  order by k.rank, k.sales desc, k.nickname
$$;

-- 동네 순위는 그 동네 사람들의 매출 합으로 정한다. p_district가 주어지면 그 동네의 줄도 함께 돌려준다.
create or replace function public.rank_districts(p_season text, p_difficulty text, p_district text, p_limit integer)
returns table (rank bigint, district_code text, sales bigint, players bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with totals as (
    select p.district_code, sum(r.score)::bigint as sales, count(distinct r.player_id) as players
    from public.runs r
    join public.players p on p.id = r.player_id
    where r.status = 'verified' and r.season = p_season and r.difficulty = p_difficulty
    group by p.district_code
  ),
  ranked as (
    select rank() over (order by t.sales desc) as rank, t.*
    from totals t
  )
  select k.rank, k.district_code, k.sales, k.players
  from ranked k
  where k.rank <= p_limit or k.district_code = p_district
  order by k.rank, k.district_code
$$;

-- 함수는 만들면 누구나 부를 수 있게 된다. 서버만 부르도록 거두고 다시 준다.
revoke execute on function public.rank_players(text, text, text, uuid, integer) from public, anon, authenticated;
revoke execute on function public.rank_districts(text, text, text, integer) from public, anon, authenticated;
grant execute on function public.rank_players(text, text, text, uuid, integer) to service_role;
grant execute on function public.rank_districts(text, text, text, integer) to service_role;

-- 횟수 제한. 같은 곳(IP의 해시)에서 판 시작과 닉네임 만들기를 너무 자주 하면 서버가 거절한다.
-- key는 "종류:보낸 곳:구간 번호"다. IP 자체는 저장하지 않는다.
create table if not exists public.rate_hits (
  key text primary key,
  count integer not null default 1,
  expires_at timestamptz not null
);

create index if not exists rate_hits_expires_at_idx on public.rate_hits (expires_at);

alter table public.rate_hits enable row level security;
revoke all on public.rate_hits from anon, authenticated;
grant select, insert, update, delete on public.rate_hits to service_role;

-- 횟수를 하나 올리고 올린 뒤의 횟수를 돌려준다. 한 문장이라 동시에 불러도 숫자가 어긋나지 않는다.
-- 부를 때마다 지난 구간의 줄을 조금씩 지운다.
create or replace function public.hit_rate_limit(p_key text, p_expires_at timestamptz)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  hits integer;
begin
  delete from public.rate_hits
  where key in (select key from public.rate_hits where expires_at < now() limit 50);

  insert into public.rate_hits as r (key, expires_at)
  values (p_key, p_expires_at)
  on conflict (key) do update set count = r.count + 1
  returning r.count into hits;

  return hits;
end;
$$;

revoke execute on function public.hit_rate_limit(text, timestamptz) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, timestamptz) to service_role;
