-- CRF 2.2.0 — perfis pessoais, reivindicação de identidade e feedback privado.
-- EXECUÇÃO MANUAL: revise e execute no SQL Editor do projeto Supabase da CRF.
-- Esta migração NÃO foi aplicada ao banco remoto durante a preparação do pacote.
-- Requer as tabelas/função da configuração CRF existente: public.superliga_admins
-- e public.is_superliga_admin(). Não modifica superliga_state, temporadas ou RLS existentes.

begin;

create table if not exists public.crf_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name varchar(48) not null default '',
  bio varchar(240) not null default '',
  avatar_key uuid not null default gen_random_uuid(),
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crf_profiles_avatar_path_owner check (
    avatar_path is null or avatar_path like ('avatars/' || avatar_key::text || '/avatar.%')
  )
);

alter table public.crf_profiles add column if not exists avatar_key uuid;
update public.crf_profiles set avatar_key = gen_random_uuid() where avatar_key is null;
alter table public.crf_profiles alter column avatar_key set default gen_random_uuid();
alter table public.crf_profiles alter column avatar_key set not null;
alter table public.crf_profiles drop constraint if exists crf_profiles_avatar_path_owner;
alter table public.crf_profiles add constraint crf_profiles_avatar_path_owner check (avatar_path is null or avatar_path like ('avatars/' || avatar_key::text || '/avatar.%'));
create unique index if not exists crf_profiles_avatar_key_uidx on public.crf_profiles (avatar_key);

-- A chave do diretório de fotos é imutável após criar o perfil.
create or replace function public.crf_profiles_keep_avatar_key()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.avatar_key is not null then new.avatar_key := old.avatar_key; end if;
  return new;
end;
$$;
revoke all on function public.crf_profiles_keep_avatar_key() from public, anon, authenticated;
drop trigger if exists crf_profiles_keep_avatar_key_trigger on public.crf_profiles;
create trigger crf_profiles_keep_avatar_key_trigger
before update on public.crf_profiles
for each row execute function public.crf_profiles_keep_avatar_key();

alter table public.crf_profiles enable row level security;
revoke all on table public.crf_profiles from public, anon, authenticated;
grant select, insert, update on table public.crf_profiles to authenticated;

drop policy if exists "CRF perfil: dono ou admin pode consultar" on public.crf_profiles;
create policy "CRF perfil: dono ou admin pode consultar"
on public.crf_profiles for select to authenticated
using (user_id = auth.uid() or public.is_superliga_admin());

drop policy if exists "CRF perfil: dono cria o próprio" on public.crf_profiles;
create policy "CRF perfil: dono cria o próprio"
on public.crf_profiles for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "CRF perfil: dono atualiza o próprio" on public.crf_profiles;
create policy "CRF perfil: dono atualiza o próprio"
on public.crf_profiles for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create or replace function public.crf_profile_touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;
drop trigger if exists crf_profiles_touch_updated_at on public.crf_profiles;
create trigger crf_profiles_touch_updated_at
before update on public.crf_profiles
for each row execute function public.crf_profile_touch_updated_at();

create table if not exists public.crf_player_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  player_id text not null check (player_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  claim_message varchar(300) not null default '',
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

create index if not exists crf_player_claims_user_created_idx
  on public.crf_player_claims (user_id, created_at desc);
create index if not exists crf_player_claims_status_created_idx
  on public.crf_player_claims (status, created_at desc);
create unique index if not exists crf_player_claims_one_live_claim_per_user
  on public.crf_player_claims (user_id) where status in ('pending','accepted');
create unique index if not exists crf_player_claims_one_pending_per_player
  on public.crf_player_claims (player_id) where status = 'pending';
create unique index if not exists crf_player_claims_one_verified_account_per_player
  on public.crf_player_claims (player_id) where status = 'accepted';

alter table public.crf_player_claims enable row level security;
revoke all on table public.crf_player_claims from public, anon, authenticated;
grant select, insert, update on table public.crf_player_claims to authenticated;

drop policy if exists "CRF identidade: dono vê próprio ou admin vê todos" on public.crf_player_claims;
create policy "CRF identidade: dono vê próprio ou admin vê todos"
on public.crf_player_claims for select to authenticated
using (user_id = auth.uid() or public.is_superliga_admin());

drop policy if exists "CRF identidade: conta cria própria solicitação" on public.crf_player_claims;
create policy "CRF identidade: conta cria própria solicitação"
on public.crf_player_claims for insert to authenticated
with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "CRF identidade: somente admin analisa" on public.crf_player_claims;
create policy "CRF identidade: somente admin analisa"
on public.crf_player_claims for update to authenticated
using (public.is_superliga_admin())
with check (public.is_superliga_admin());

create or replace function public.crf_player_claim_guard()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  verified_email text;
  verified_at timestamptz;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is null or new.user_id <> auth.uid() then
      raise exception 'A solicitação deve pertencer à conta conectada.';
    end if;
    select u.email, u.email_confirmed_at
      into verified_email, verified_at
      from auth.users u where u.id = auth.uid();
    if verified_at is null or verified_email is null then
      raise exception 'Confirme o e-mail da conta antes de solicitar o vínculo.';
    end if;
    new.email := verified_email;
    new.status := 'pending';
    new.reviewed_at := null;
    new.reviewed_by := null;
    new.claim_message := left(coalesce(new.claim_message, ''), 300);
    return new;
  end if;

  if not public.is_superliga_admin() then
    raise exception 'Somente a Administração CRF pode analisar solicitações.';
  end if;
  if new.user_id <> old.user_id or new.email <> old.email or new.player_id <> old.player_id
     or new.created_at <> old.created_at then
    raise exception 'Os dados originais da solicitação não podem ser alterados.';
  end if;
  if old.status <> 'pending' or new.status not in ('accepted','rejected') then
    raise exception 'Somente solicitações pendentes podem ser analisadas.';
  end if;
  new.reviewed_at := clock_timestamp();
  new.reviewed_by := auth.uid();
  return new;
end;
$$;
revoke all on function public.crf_player_claim_guard() from public, anon, authenticated;
drop trigger if exists crf_player_claim_guard_trigger on public.crf_player_claims;
create trigger crf_player_claim_guard_trigger
before insert or update on public.crf_player_claims
for each row execute function public.crf_player_claim_guard();

-- Retorna somente campos aprovados para exibição pública. E-mails e UUIDs de conta nunca saem daqui.
create or replace function public.get_crf_public_player_profiles()
returns table (player_id text, display_name varchar(48), bio varchar(240), avatar_path text)
language sql
stable
security definer
set search_path = public
as $$
  select c.player_id, p.display_name, p.bio, p.avatar_path
  from public.crf_player_claims c
  join public.crf_profiles p on p.user_id = c.user_id
  where c.status = 'accepted';
$$;
revoke all on function public.get_crf_public_player_profiles() from public;
grant execute on function public.get_crf_public_player_profiles() to anon, authenticated;

create table if not exists public.crf_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text not null,
  category text not null check (category in ('ideia','problema','visual','outro')),
  message varchar(2000) not null check (char_length(trim(message)) between 10 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists crf_feedback_created_idx on public.crf_feedback (created_at desc);
alter table public.crf_feedback enable row level security;
revoke all on table public.crf_feedback from public, anon, authenticated;
grant insert, select on table public.crf_feedback to authenticated;

drop policy if exists "CRF feedback: usuário envia próprio" on public.crf_feedback;
create policy "CRF feedback: usuário envia próprio"
on public.crf_feedback for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "CRF feedback: somente admin consulta" on public.crf_feedback;
create policy "CRF feedback: somente admin consulta"
on public.crf_feedback for select to authenticated
using (public.is_superliga_admin());

create or replace function public.crf_feedback_guard()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  verified_email text;
  verified_at timestamptz;
  recent_count integer;
begin
  if auth.uid() is null or new.user_id <> auth.uid() then
    raise exception 'O feedback deve pertencer à conta conectada.';
  end if;
  select u.email, u.email_confirmed_at into verified_email, verified_at
    from auth.users u where u.id = auth.uid();
  if verified_at is null or verified_email is null then
    raise exception 'Confirme o e-mail da conta antes de enviar feedback.';
  end if;
  select count(*) into recent_count from public.crf_feedback
    where user_id = auth.uid() and created_at > now() - interval '1 hour';
  if recent_count >= 10 then
    raise exception 'Limite de 10 feedbacks por hora atingido. Tente novamente mais tarde.';
  end if;
  new.user_email := verified_email;
  new.message := trim(new.message);
  return new;
end;
$$;
revoke all on function public.crf_feedback_guard() from public, anon, authenticated;
drop trigger if exists crf_feedback_guard_trigger on public.crf_feedback;
create trigger crf_feedback_guard_trigger
before insert on public.crf_feedback
for each row execute function public.crf_feedback_guard();

-- Foto pública via chave aleatória por perfil; gravação limitada à chave pertencente à conta autenticada.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('crf-avatars', 'crf-avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "CRF avatars: leitura pública" on storage.objects;
create policy "CRF avatars: leitura pública"
on storage.objects for select to public
using (bucket_id = 'crf-avatars');

drop policy if exists "CRF avatars: dono envia" on storage.objects;
create policy "CRF avatars: dono envia"
on storage.objects for insert to authenticated
with check (bucket_id = 'crf-avatars' and (storage.foldername(name))[1] = 'avatars'
  and exists (select 1 from public.crf_profiles p where p.user_id = auth.uid() and p.avatar_key::text = (storage.foldername(name))[2]));

drop policy if exists "CRF avatars: dono substitui" on storage.objects;
create policy "CRF avatars: dono substitui"
on storage.objects for update to authenticated
using (bucket_id = 'crf-avatars' and (storage.foldername(name))[1] = 'avatars'
  and exists (select 1 from public.crf_profiles p where p.user_id = auth.uid() and p.avatar_key::text = (storage.foldername(name))[2]))
with check (bucket_id = 'crf-avatars' and (storage.foldername(name))[1] = 'avatars'
  and exists (select 1 from public.crf_profiles p where p.user_id = auth.uid() and p.avatar_key::text = (storage.foldername(name))[2]));

drop policy if exists "CRF avatars: dono exclui" on storage.objects;
create policy "CRF avatars: dono exclui"
on storage.objects for delete to authenticated
using (bucket_id = 'crf-avatars' and (storage.foldername(name))[1] = 'avatars'
  and exists (select 1 from public.crf_profiles p where p.user_id = auth.uid() and p.avatar_key::text = (storage.foldername(name))[2]));

commit;

-- Pós-verificação manual:
-- select tablename from pg_tables where schemaname='public' and tablename in ('crf_profiles','crf_player_claims','crf_feedback');
-- select id, name, public, file_size_limit from storage.buckets where id='crf-avatars';
