-- CRF 2.8.0 · Chat privado de jogadores e limpeza administrativa definitiva
create table if not exists public.crf_player_chat (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id text not null check (player_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  body varchar(500) not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists crf_player_chat_created_at_idx
  on public.crf_player_chat (created_at desc, id desc);

alter table public.crf_player_chat enable row level security;
revoke all on table public.crf_player_chat from public, anon, authenticated;
grant select on table public.crf_player_chat to authenticated;
grant insert (user_id, player_id, body) on table public.crf_player_chat to authenticated;

drop policy if exists "Approved CRF players can read chat" on public.crf_player_chat;
create policy "Approved CRF players can read chat"
on public.crf_player_chat for select
to authenticated
using (
  exists (
    select 1 from public.crf_player_claims c
    where c.user_id = (select auth.uid()) and c.status = 'accepted'
  )
);

drop policy if exists "Players can send as their approved identity" on public.crf_player_chat;
create policy "Players can send as their approved identity"
on public.crf_player_chat for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.crf_player_claims c
    where c.user_id = (select auth.uid())
      and c.player_id = crf_player_chat.player_id
      and c.status = 'accepted'
  )
);

create or replace function public.crf_admin_purge_player_data(p_player_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed_messages integer := 0;
  removed_claims integer := 0;
begin
  if auth.uid() is null or not public.is_superliga_admin() then
    raise exception 'Somente a Administração CRF pode executar a exclusão permanente.' using errcode = '42501';
  end if;
  if p_player_id is null or p_player_id !~ '^[A-Za-z0-9_-]{1,64}$' then
    raise exception 'Identificador de jogador inválido.' using errcode = '22023';
  end if;

  delete from public.crf_player_chat where player_id = p_player_id;
  get diagnostics removed_messages = row_count;
  delete from public.crf_player_claims where player_id = p_player_id;
  get diagnostics removed_claims = row_count;

  return jsonb_build_object('ok', true, 'messages_deleted', removed_messages, 'identity_claims_deleted', removed_claims);
end;
$$;
revoke all on function public.crf_admin_purge_player_data(text) from public, anon, authenticated;
grant execute on function public.crf_admin_purge_player_data(text) to authenticated;
