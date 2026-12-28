-- CRF 2.8.0 · Exclusão de fotos pela Storage API e purga de dados do jogador
-- O Supabase bloqueia DELETE direto em storage.objects via SQL. O cliente
-- administrativo consulta os caminhos por RPC e apaga os objetos pela Storage API.

create policy "CRF admin removes player avatars"
on storage.objects for delete
to authenticated
using (bucket_id = 'crf-avatars' and (select public.is_superliga_admin()));

create or replace function public.crf_admin_get_player_avatar_paths(p_player_id text)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  avatar_paths text[];
begin
  if auth.uid() is null or not public.is_superliga_admin() then
    raise exception 'Somente a Administração CRF pode consultar as fotos para exclusão.' using errcode = '42501';
  end if;
  if p_player_id is null or p_player_id !~ '^[A-Za-z0-9_-]{1,64}$' then
    raise exception 'Identificador de jogador inválido.' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct p.avatar_path), array[]::text[])
  into avatar_paths
  from public.crf_player_claims c
  join public.crf_profiles p on p.user_id = c.user_id
  where c.player_id = p_player_id and p.avatar_path is not null
    and not exists (
      select 1 from public.crf_player_claims other_claim
      where other_claim.user_id = p.user_id
        and other_claim.player_id <> p_player_id
        and other_claim.status = 'accepted'
    );
  return avatar_paths;
end;
$$;

create or replace function public.crf_admin_purge_player_data(p_player_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed_messages integer := 0;
  removed_claims integer := 0;
  removed_profiles integer := 0;
  target_user_ids uuid[];
begin
  if auth.uid() is null or not public.is_superliga_admin() then
    raise exception 'Somente a Administração CRF pode executar a exclusão permanente.' using errcode = '42501';
  end if;
  if p_player_id is null or p_player_id !~ '^[A-Za-z0-9_-]{1,64}$' then
    raise exception 'Identificador de jogador inválido.' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct c.user_id), array[]::uuid[])
  into target_user_ids
  from public.crf_player_claims c where c.player_id = p_player_id;
  delete from public.crf_player_chat where player_id = p_player_id;
  get diagnostics removed_messages = row_count;
  delete from public.crf_profiles p
  where p.user_id = any(target_user_ids)
    and not exists (
      select 1 from public.crf_player_claims other_claim
      where other_claim.user_id = p.user_id
        and other_claim.player_id <> p_player_id
        and other_claim.status = 'accepted'
    );
  get diagnostics removed_profiles = row_count;
  delete from public.crf_player_claims where player_id = p_player_id;
  get diagnostics removed_claims = row_count;
  return jsonb_build_object('ok', true, 'messages_deleted', removed_messages,
    'identity_claims_deleted', removed_claims, 'profiles_deleted', removed_profiles);
end;
$$;

revoke all on function public.crf_admin_get_player_avatar_paths(text) from public, anon, authenticated;
grant execute on function public.crf_admin_get_player_avatar_paths(text) to authenticated;
revoke all on function public.crf_admin_purge_player_data(text) from public, anon, authenticated;
grant execute on function public.crf_admin_purge_player_data(text) to authenticated;
