-- Paid calls are reserved atomically before contacting DeepSeek.
create table if not exists mathbank_private.ai_daily_usage (
  usage_day date not null,
  scope text not null,
  requests integer not null check (requests > 0),
  primary key (usage_day, scope)
);
alter table mathbank_private.ai_daily_usage enable row level security;
revoke all on mathbank_private.ai_daily_usage from public, anon, authenticated;

create or replace function public.mb_ai_reserve(
  actor uuid, question_id text, user_limit integer, question_limit integer, global_limit integer
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (pg_catalog.now() at time zone 'Asia/Taipei')::date;
  user_scope text := 'user:' || actor::text;
  question_scope text := 'question:' || actor::text || ':' || question_id;
  global_count integer;
  user_count integer;
  question_count integer;
begin
  if actor is null or question_id is null or question_id !~ '^[A-Za-z0-9_-]{1,100}$'
    or user_limit is null or user_limit not between 1 and 100
    or question_limit is null or question_limit not between 1 and 20
    or global_limit is null or global_limit not between 1 and 5000 then
    raise exception 'Invalid AI quota parameters';
  end if;

  -- Serializes only the short quota transaction, never the provider request.
  perform pg_catalog.pg_advisory_xact_lock(620812765);
  select requests into global_count from mathbank_private.ai_daily_usage
    where usage_day = today and scope = 'global';
  if global_count is null then
    delete from mathbank_private.ai_daily_usage where usage_day < today - 7;
  end if;
  select requests into user_count from mathbank_private.ai_daily_usage
    where usage_day = today and scope = user_scope;
  select requests into question_count from mathbank_private.ai_daily_usage
    where usage_day = today and scope = question_scope;
  global_count := coalesce(global_count, 0);
  user_count := coalesce(user_count, 0);
  question_count := coalesce(question_count, 0);
  if user_count >= user_limit or question_count >= question_limit or global_count >= global_limit then
    return pg_catalog.jsonb_build_object(
      'code', case when user_count >= user_limit then 'USER_LIMIT'
                   when question_count >= question_limit then 'QUESTION_LIMIT' else 'SITE_LIMIT' end,
      'remaining', greatest(0, user_limit - user_count),
      'remainingQuestion', greatest(0, question_limit - question_count)
    );
  end if;

  insert into mathbank_private.ai_daily_usage as usage (usage_day, scope, requests)
    values (today, 'global', 1), (today, user_scope, 1), (today, question_scope, 1)
    on conflict (usage_day, scope) do update set requests = usage.requests + 1;
  return pg_catalog.jsonb_build_object('code', 'OK',
    'remaining', user_limit - user_count - 1,
    'remainingQuestion', question_limit - question_count - 1);
end;
$$;
revoke all on function public.mb_ai_reserve(uuid,text,integer,integer,integer) from public, anon, authenticated;
grant execute on function public.mb_ai_reserve(uuid,text,integer,integer,integer) to service_role;
